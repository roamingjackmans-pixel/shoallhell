// FlashGames (josephjackman.com/games/flashgames/): every day two speedruns of the owner's games, each with a few
// crazy modifiers: a 15-minute run ("long") and a 5-minute run ("short"), always different games. Same accounts and
// friends as Shoallhell.
//
// The days are planned on the owner's PC (a Claude task every Monday writes the next week) and uploaded with the
// admin key (FG_ADMIN_TOKEN); this server never invents a plan, except an "encore" of an earlier day when nothing
// was uploaded for today. It keeps:
//   fg/plans/<date>.json          the day's plan: its runs (events), each a game, modifiers, seed and title
//   fg/boards/<date>.json         each account's best score in the day's 15-minute run
//   fg/boards/<date>.short.json   ... and in its 5-minute run
//   fg/runs/<date>.json           every run started that day (so a run's clock is the server's, not the browser's)
//   fg/users/<id>.json            a year of days (each run's best, the day's points and place), and medals forever
//   fg/meta.json                  which days have plans and boards, and which boards are settled (medals given out)
//
// Days roll over at midnight US Central. Each run's places are among you and your friends who played it, and its top
// three score points: 10, 7 and 3 in the 15-minute run, 5, 2 and 1 in the 5-minute run. The day's places go by points;
// equal points go to the better place in the 15-minute run (then the 5-minute run). The day's top three get medals,
// so playing alone (none of your friends played) is 1st and a gold.
import crypto from 'node:crypto';
import { randomId } from './security.js';
import { load, put, save } from './store.js';

export const TZ = 'America/Chicago';
/** the day's runs, in the order they are shown: how long each is and what its top three places score */
export const EVENTS = {
  long: { limit: 900, points: [10, 7, 3] },
  short: { limit: 300, points: [5, 2, 1] },
};
const EVENT_IDS = Object.keys(EVENTS);
export const LIMIT_S = EVENTS.long.limit;
const GRACE_MS = 60_000; // scores may arrive this long after the clock ends (slow connections)
const GO_WITHIN_MS = 5 * 60_000; // a run must start its clock this soon after it was made
const SETTLE_AFTER_MS = 30 * 60_000; // a day's medals are given out this long after midnight
const KEEP_DAYS = 366;
const MAX_RUNS_PER_DAY = 300;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// ------------------------------------------------------------------ clock and calendar (US Central)

let clockOffset = 0;
export const now = () => Date.now() + clockOffset;

const partsFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function central(ms) {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}
export const dayOf = (ms) => central(ms).date;
function shift(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
export const nextDay = (date) => shift(date, 1);
export const prevDay = (date) => shift(date, -1);
/** the moment `date` begins in Central time */
export function dayStart(date) {
  const [y, m, d] = date.split('-').map(Number);
  for (const h of [5, 6, 4, 7]) {
    const t = Date.UTC(y, m - 1, d, h);
    const c = central(t);
    if (c.date === date && c.hour === 0 && c.minute === 0) return t;
  }
  return Date.UTC(y, m - 1, d, 6);
}
export const dayEnd = (date) => dayStart(nextDay(date));
const today = () => dayOf(now());

// ------------------------------------------------------------------ documents

const planDoc = (date) => `fg/plans/${date}.json`;
const boardDoc = (date, ev) => (ev === 'long' ? `fg/boards/${date}.json` : `fg/boards/${date}.${ev}.json`);
const runsDoc = (date) => `fg/runs/${date}.json`;
const userDoc = (id) => `fg/users/${id}.json`;
const META = 'fg/meta.json';

const meta = () => load(META, { plans: [], boards: [], settled: [] });

/** plans from before two runs a day were one game: that is the day's 15-minute run */
function normPlan(p) {
  if (!p || !p.date) return null;
  if (Array.isArray(p.events)) return p;
  const { title, blurb, game, mods, params, seed, ...rest } = p;
  return { ...rest, events: [{ id: 'long', limit: EVENTS.long.limit, title, blurb, game, mods, ...(params ? { params } : {}), seed }] };
}
const getPlan = (date) => normPlan(load(planDoc(date), null));
const eventOf = (plan, ev) => plan?.events.find((e) => e.id === ev) ?? null;

const board = (date, ev) => load(boardDoc(date, ev), {});
const runs = (date) => load(runsDoc(date), {});
/** everyone who played any of the day's runs */
const playerIds = (date) => [...new Set(EVENT_IDS.flatMap((ev) => Object.keys(board(date, ev))))];

/** a day from before two runs a day ({ score, detail, game, ... }) as a day with a 15-minute run */
function normDay(d) {
  if (!d || d.long || d.short || !('score' in d)) return d;
  const { score, detail, game, name, title, place, of, medal, ...rest } = d;
  return {
    ...rest,
    long: { score, detail, game, name, title, ...(place != null ? { place, points: EVENTS.long.points[place - 1] ?? 0 } : {}) },
    ...(place != null ? { points: EVENTS.long.points[place - 1] ?? 0, place, of, medal: medal ?? null } : {}),
  };
}
const userRec = (id) => {
  const u = load(userDoc(id), null);
  if (u && u.days) {
    if (u.v !== 2) {
      for (const [d, day] of Object.entries(u.days)) u.days[d] = normDay(day);
      u.v = 2;
      save(userDoc(id));
    }
    return u;
  }
  const fresh = { v: 2, medals: { gold: 0, silver: 0, bronze: 0 }, played: 0, days: {} };
  put(userDoc(id), fresh);
  return fresh;
};

function addTo(list, date) {
  const m = meta();
  if (!m[list].includes(date)) {
    m[list].push(date);
    m[list].sort();
    save(META);
  }
}

// ------------------------------------------------------------------ plans

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** check one of a plan's runs; returns { event } or { error } */
function cleanEvent(raw, id) {
  const g = raw.game || {};
  const gid = String(g.id || '');
  if (!/^[A-Za-z0-9_-]{2,40}$/.test(gid)) return { error: 'Bad game id.' };
  const path = String(g.path || `/games/${gid}/`);
  if (!/^\/games\/[A-Za-z0-9_\-/]+\/$/.test(path)) return { error: 'Bad game path.' };
  const mods = Array.isArray(raw.mods) ? raw.mods : [];
  if (mods.length < 1 || mods.length > 6) return { error: 'A run needs 1 to 6 modifiers.' };
  const cleanMods = [];
  for (const m of mods) {
    const mid = String(m?.id || '');
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(mid)) return { error: `Bad modifier id "${mid}".` };
    if (cleanMods.some((x) => x.id === mid)) return { error: `Modifier "${mid}" twice.` };
    cleanMods.push({ id: mid, name: str(m.name, 48) || mid, text: str(m.text, 240) });
  }
  let params;
  if (raw.params != null) {
    if (typeof raw.params !== 'object' || JSON.stringify(raw.params).length > 2000) return { error: 'Bad params.' };
    params = raw.params;
  }
  const maxScore = Math.floor(Number(g.maxScore));
  const seed = raw.seed == null ? crypto.randomBytes(4).readUInt32BE(0) : Number(raw.seed) >>> 0;
  return {
    event: {
      id,
      limit: EVENTS[id].limit,
      title: str(raw.title, 80) || `${str(g.name, 40) || gid} Day`,
      blurb: str(raw.blurb, 400),
      game: {
        id: gid,
        name: str(g.name, 40) || gid,
        tagline: str(g.tagline, 120),
        goal: str(g.goal, 240),
        scoring: str(g.scoring, 480),
        path,
        maxScore: Number.isFinite(maxScore) && maxScore > 0 ? Math.min(maxScore, 1e12) : 1e9,
      },
      mods: cleanMods,
      ...(params ? { params } : {}),
      seed,
    },
  };
}

/**
 * check an uploaded plan; returns { plan } or { error }. A plan is { date, events: [{ id: 'long' | 'short', game,
 * mods, title, blurb, params?, seed? }] }; a plan in the old one-game shape ({ date, game, mods, ... }) is a day with
 * only a 15-minute run.
 */
export function cleanPlan(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'Not a plan.' };
  const date = String(raw.date || '');
  if (!DAY.test(date)) return { error: 'Bad date.' };
  const list = Array.isArray(raw.events) ? raw.events : [{ ...raw, id: 'long' }];
  if (list.length < 1 || list.length > EVENT_IDS.length) return { error: `A day has 1 to ${EVENT_IDS.length} runs.` };
  const events = [];
  for (const e of list) {
    const id = String(e?.id || '');
    if (!EVENTS[id]) return { error: `Bad run "${id}" (${EVENT_IDS.join(' or ')}).` };
    if (events.some((x) => x.id === id)) return { error: `The ${id} run twice.` };
    const r = cleanEvent(e, id);
    if (r.error) return { error: `${id} run: ${r.error}` };
    events.push(r.event);
  }
  // the day's runs are always different games (owner, 2026-12-02)
  const games = events.map((e) => e.game.id.toLowerCase());
  if (new Set(games).size !== games.length) return { error: 'The day’s runs must be different games.' };
  events.sort((a, z) => EVENT_IDS.indexOf(a.id) - EVENT_IDS.indexOf(z.id));
  return { plan: { date, events } };
}

/** today's plan; when nothing was uploaded for today, an encore of an earlier day (same games and modifiers, new seeds) */
function planFor(date) {
  const p = getPlan(date);
  if (p) return p;
  if (date !== today()) return null;
  const earlier = meta().plans.filter((d) => d < date && !getPlan(d)?.encore);
  if (!earlier.length) return null;
  const h = crypto.createHash('sha256').update(date).digest().readUInt32BE(0);
  const from = getPlan(earlier[h % earlier.length]);
  if (!from) return null;
  const encore = {
    date,
    events: from.events.map((e) => ({ ...e, title: `Encore: ${e.title}`, seed: crypto.randomBytes(4).readUInt32BE(0) })),
    encore: from.date,
    madeAt: now(),
  };
  put(planDoc(date), encore);
  addTo('plans', date);
  return encore;
}

const publicGame = (g) => ({ id: g.id, name: g.name, tagline: g.tagline, goal: g.goal, scoring: g.scoring, path: g.path });
const publicEvent = (e) => ({ id: e.id, limit: e.limit, points: EVENTS[e.id].points, title: e.title, blurb: e.blurb, game: publicGame(e.game), mods: e.mods });
const publicPlan = (p) => {
  if (!p) return null;
  const first = p.events[0];
  return {
    date: p.date,
    events: p.events.map(publicEvent),
    encore: p.encore || null,
    // pages from before two runs a day read the day's one game here (an open tab until it reloads)
    title: first.title,
    blurb: first.blurb,
    game: publicGame(first.game),
    mods: first.mods,
  };
};

// ------------------------------------------------------------------ boards, points, places and medals

/** rows for `ids` on one run's board, best first, with places (equal scores share a place) */
function ranked(date, ev, ids) {
  const b = board(date, ev);
  const rows = [...new Set(ids)].filter((id) => b[id]).map((id) => ({ userId: id, ...b[id] }));
  rows.sort((a, z) => z.score - a.score || a.at - z.at);
  for (const r of rows) r.place = 1 + rows.filter((x) => x.score > r.score).length;
  return rows;
}

/**
 * the day for `ids`: each player's place and points in each run, and their place for the day (most points; equal
 * points go to the better place in the 15-minute run, then the 5-minute run; still equal shares a place)
 */
function standings(date, ids) {
  const people = new Map();
  for (const ev of EVENT_IDS) {
    for (const r of ranked(date, ev, ids)) {
      const p = people.get(r.userId) ?? { userId: r.userId, name: r.name, points: 0, runs: {} };
      const points = EVENTS[ev].points[r.place - 1] ?? 0;
      p.runs[ev] = { score: r.score, detail: r.detail, runs: r.runs, place: r.place, points };
      p.points += points;
      people.set(r.userId, p);
    }
  }
  const placeIn = (p, ev) => p.runs[ev]?.place ?? Infinity;
  /** > 0 when a is ahead of z */
  const ahead = (a, z) => a.points - z.points || placeIn(z, 'long') - placeIn(a, 'long') || placeIn(z, 'short') - placeIn(a, 'short') || 0;
  const rows = [...people.values()].sort((a, z) => ahead(z, a));
  for (const r of rows) r.place = 1 + rows.filter((x) => ahead(x, r) > 0).length;
  return rows;
}

const medalFor = (place) => (place >= 1 && place <= 3 ? ['gold', 'silver', 'bronze'][place - 1] : null);
const MEDAL_RULE = 2; // 1: 1st and 2nd needed two players, 3rd three (2026-11-23 to 11-25); 2: the top three, alone or not

/** days settled under an older medal rule get their medals again under today's (once) */
function remedal() {
  const m = meta();
  if ((m.medalRule ?? 1) >= MEDAL_RULE) return;
  for (const date of m.settled) {
    for (const id of playerIds(date)) {
      const u = userRec(id);
      const day = u.days[date];
      if (!day || day.place == null) continue;
      const want = medalFor(day.place);
      if ((day.medal ?? null) === want) continue;
      if (day.medal) u.medals[day.medal] = Math.max(0, u.medals[day.medal] - 1);
      if (want) u.medals[want]++;
      day.medal = want;
      save(userDoc(id));
    }
  }
  m.medalRule = MEDAL_RULE;
  save(META);
}

/** give out the medals for every day that has closed and isn't settled yet */
export function settleDue(friendIds) {
  remedal();
  const m = meta();
  const t = now();
  for (const date of m.boards) {
    if (m.settled.includes(date) || t < dayEnd(date) + SETTLE_AFTER_MS) continue;
    for (const id of playerIds(date)) {
      const rows = standings(date, [id, ...friendIds(id)]);
      const me = rows.find((r) => r.userId === id);
      if (!me) continue;
      const medal = medalFor(me.place);
      const u = userRec(id);
      const day = u.days[date];
      if (day) {
        day.points = me.points;
        day.place = me.place;
        day.of = rows.length;
        day.medal = medal;
        for (const ev of EVENT_IDS) {
          if (day[ev] && me.runs[ev]) {
            day[ev].place = me.runs[ev].place;
            day[ev].points = me.runs[ev].points;
          }
        }
      }
      if (medal) u.medals[medal]++;
      save(userDoc(id));
    }
    m.settled.push(date);
    save(META);
    // a day's runs only matter while scores can still arrive
    put(runsDoc(date), {});
  }
}

function streakOf(u) {
  let d = u.days[today()] ? today() : prevDay(today());
  let n = 0;
  while (u.days[d]) {
    n++;
    d = prevDay(d);
  }
  return n;
}

const statsOf = (u) => ({ medals: u.medals, played: u.played, streak: streakOf(u) });

// ------------------------------------------------------------------ routes

const adminHash = () => (process.env.FG_ADMIN_TOKEN ? crypto.createHash('sha256').update(process.env.FG_ADMIN_TOKEN).digest() : null);
function requireAdmin(req, res, next) {
  const want = adminHash();
  if (!want) return res.status(503).json({ error: 'No admin key is set on this server.' });
  const got = crypto.createHash('sha256').update(String(req.get('x-flash-admin') || '')).digest();
  if (!crypto.timingSafeEqual(want, got)) return res.status(401).json({ error: 'Wrong admin key.' });
  next();
}

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

/**
 * Mount FlashGames under /fg on Shoallhell's api router.
 * deps: { requireUser, userForToken, friendIds, getUser }
 */
export function mountFlashGames(api, { requireUser, userForToken, friendIds, getUser }) {
  const settle = () => settleDue(friendIds);
  const optionalUser = (req) => {
    const h = req.get('authorization') || '';
    return h.startsWith('Bearer ') ? userForToken(h.slice(7)) : null;
  };
  const circle = (user) => [user.id, ...friendIds(user.id)];
  const nameOf = (id, fallback) => getUser(id)?.name || fallback;

  /** `user` and their friends for a day: places and points for the day and in each run; `medals` once it is over */
  const standingsFor = (date, user, medals) =>
    standings(date, circle(user)).map((r) => ({
      userId: r.userId,
      name: nameOf(r.userId, r.name),
      points: r.points,
      place: r.place,
      me: r.userId === user.id,
      long: r.runs.long ?? null,
      short: r.runs.short ?? null,
      ...(medals ? { medal: medalFor(r.place) } : {}),
    }));
  /** a day that is over: its plan, and you and your friends on it */
  const pastDay = (date, user) => {
    const p = getPlan(date);
    if (!p) return null;
    const rows = standingsFor(date, user, true);
    // `board`: what pages from before two runs a day show (an open tab until it reloads)
    return { date, plan: publicPlan(p), players: playerIds(date).length, standings: rows, board: rows.map((r) => ({ ...r, score: r.points, detail: '' })) };
  };

  /** today's runs, and (signed in) you and your friends today and yesterday, and your medals */
  api.get('/fg/today', (req, res) => {
    settle();
    const date = today();
    const plan = planFor(date);
    const user = optionalUser(req);
    const out = { date, serverNow: now(), endsAt: dayEnd(date), limit: LIMIT_S, plan: publicPlan(plan), players: playerIds(date).length };
    if (user) {
      out.standings = standingsFor(date, user, false);
      const mine = Object.fromEntries(
        EVENT_IDS.map((ev) => {
          const b = board(date, ev)[user.id];
          return [ev, { best: b?.score ?? null, detail: b?.detail ?? '', runs: b?.runs ?? 0 }];
        }),
      );
      // best, detail, runs: the 15-minute run's, for pages from before two runs a day
      out.me = { id: user.id, name: user.name, events: mine, best: mine.long.best, detail: mine.long.detail, runs: mine.long.runs };
      // `board`: the 15-minute run's board, for pages from before two runs a day
      out.board = ranked(date, 'long', circle(user)).map((r) => ({ userId: r.userId, name: nameOf(r.userId, r.name), score: r.score, detail: r.detail, runs: r.runs, place: r.place, me: r.userId === user.id }));
      const y = pastDay(prevDay(date), user);
      if (y) out.yesterday = y;
      out.stats = statsOf(userRec(user.id));
    }
    res.json(out);
  });

  /** any day that is over (never today or later: plans are secret until their day) */
  api.get('/fg/day', requireUser, (req, res) => {
    settle();
    const date = String(req.query.date || '');
    if (!DAY.test(date) || date >= today()) return res.status(400).json({ error: 'Pick a day that is over.' });
    const d = pastDay(date, req.user);
    if (!d) return res.status(404).json({ error: 'There was no run that day.' });
    res.json(d);
  });

  /** start a run of one of today's runs (`ev`: long or short); the answer has the ?flash= code for the game */
  api.post('/fg/runs', requireUser, (req, res) => {
    settle();
    const date = today();
    if (req.body?.date && req.body.date !== date) return res.status(409).json({ error: 'That day is over. Here is today’s run.', date });
    const plan = planFor(date);
    if (!plan) return res.status(404).json({ error: 'There is no run today.' });
    const ev = req.body?.ev == null ? 'long' : String(req.body.ev);
    const e = eventOf(plan, ev);
    if (!e) return res.status(404).json({ error: 'There is no such run today.' });
    const r = runs(date);
    const mine = Object.values(r).filter((x) => x.userId === req.user.id).length;
    if (mine >= MAX_RUNS_PER_DAY) return res.status(429).json({ error: 'That’s a lot of runs for one day. Come back tomorrow.' });
    const id = randomId('r_');
    r[id] = { userId: req.user.id, ev, limit: e.limit, created: now(), startedAt: 0, score: 0, detail: '', final: false };
    save(runsDoc(date));
    const flash = { v: 1, date, seed: e.seed, mods: e.mods.map((m) => m.id), limit: e.limit, run: id, ...(e.params ? { params: e.params } : {}) };
    res.json({ run: id, date, ev, limit: e.limit, path: e.game.path, flash: b64url(flash) });
  });

  const findRun = (req, res) => {
    const id = String(req.params.id || '');
    for (const date of [today(), prevDay(today())]) {
      const r = runs(date)[id];
      if (r) {
        if (r.userId !== req.user.id) break;
        return { date, run: r, ev: r.ev ?? 'long', limitMs: (r.limit ?? LIMIT_S) * 1000 };
      }
    }
    res.status(404).json({ error: 'That run is over.' });
    return null;
  };

  /** the game is loaded and the countdown finished: the run's clock starts now */
  api.post('/fg/runs/:id/go', requireUser, (req, res) => {
    const f = findRun(req, res);
    if (!f) return;
    if (!f.run.startedAt) {
      if (now() - f.run.created > GO_WITHIN_MS) return res.status(410).json({ error: 'That run took too long to start. Start a new one.' });
      f.run.startedAt = now();
      save(runsDoc(f.date));
    }
    res.json({ ok: true, startedAt: f.run.startedAt, endsAt: f.run.startedAt + f.limitMs });
  });

  /** a run's score so far (sent every few seconds while playing, and once at the end with final: true) */
  api.post('/fg/runs/:id/score', requireUser, (req, res) => {
    const f = findRun(req, res);
    if (!f) return;
    const { date, run, ev, limitMs } = f;
    const e = eventOf(getPlan(date), ev);
    const b = board(date, ev);
    if (!run.startedAt) return res.status(409).json({ error: 'That run hasn’t started.' });
    if (now() > run.startedAt + limitMs + GRACE_MS) return res.status(410).json({ error: 'Time was up for that run.', best: b[req.user.id]?.score ?? 0 });
    if (run.final) return res.json({ ok: true, best: b[req.user.id]?.score ?? 0 });
    const score = Math.floor(Number(req.body?.score));
    if (!Number.isFinite(score) || score < 0 || score > (e?.game.maxScore ?? 1e9)) return res.status(400).json({ error: 'Bad score.' });
    const detail = str(req.body?.detail, 120);
    if (score >= run.score) {
      run.score = score;
      run.detail = detail;
    }
    if (req.body?.final) run.final = true;
    save(runsDoc(date));
    const prev = b[req.user.id];
    const runCount = Object.values(runs(date)).filter((x) => x.userId === req.user.id && (x.ev ?? 'long') === ev && x.startedAt).length;
    if (!prev || run.score > prev.score) {
      b[req.user.id] = { name: req.user.name, score: run.score, detail: run.detail, runs: runCount, at: now() };
      addTo('boards', date);
      const u = userRec(req.user.id);
      if (!u.days[date]) {
        u.days[date] = {};
        u.played++;
      }
      u.days[date][ev] = { score: run.score, detail: run.detail, game: e?.game.id, name: e?.game.name, title: e?.title };
      const cutoff = shift(today(), -KEEP_DAYS);
      for (const d of Object.keys(u.days)) if (d < cutoff) delete u.days[d];
      save(userDoc(req.user.id));
    } else if (prev.runs !== runCount) prev.runs = runCount;
    save(boardDoc(date, ev));
    res.json({ ok: true, best: b[req.user.id].score });
  });

  /** a year of someone's days and their medals (yourself or a friend) */
  api.get('/fg/profile', requireUser, (req, res) => {
    settle();
    const id = String(req.query.user || req.user.id);
    if (id !== req.user.id && !friendIds(req.user.id).includes(id)) return res.status(403).json({ error: 'You can only see your friends.' });
    const who = getUser(id);
    if (!who) return res.status(404).json({ error: 'No such player.' });
    const u = userRec(id);
    const days = Object.entries(u.days)
      .map(([date, d]) => ({ date, ...d }))
      .sort((a, z) => (a.date < z.date ? 1 : -1));
    res.json({ user: { id, name: who.name }, stats: statsOf(u), days, today: today() });
  });

  // ---- the owner's PC (the Monday planning task) uploads plans with the admin key

  /** what is planned from two weeks ago on, with how many played each run */
  api.get('/fg/admin/plans', requireAdmin, (_req, res) => {
    settle();
    const from = shift(today(), -14);
    const plans = meta()
      .plans.filter((d) => d >= from)
      .map((d) => {
        const p = getPlan(d);
        const dayRuns = Object.values(runs(d)).filter((x) => x.startedAt);
        return {
          date: d,
          encore: p?.encore || null,
          players: playerIds(d).length,
          events: (p?.events ?? []).map((e) => {
            const scores = Object.values(board(d, e.id)).map((x) => x.score);
            return { id: e.id, title: e.title, game: e.game.id, mods: e.mods.map((m) => m.id), players: scores.length, runs: dayRuns.filter((x) => (x.ev ?? 'long') === e.id).length, top: scores.length ? Math.max(...scores) : null };
          }),
        };
      });
    res.json({ today: today(), plans });
  });

  /**
   * add or replace plans for today and later days. Today's plan can still change, except a run people have already
   * started today: that one must stay the same game and modifiers (it keeps its seed), so a 5-minute run can be added
   * to a day whose 15-minute run is under way.
   */
  api.put('/fg/admin/plans', requireAdmin, (req, res) => {
    const list = Array.isArray(req.body?.plans) ? req.body.plans : [];
    if (!list.length || list.length > 60) return res.status(400).json({ error: 'Send 1 to 60 plans.' });
    const stored = [];
    const refused = [];
    const t = today();
    for (const raw of list) {
      const r = cleanPlan(raw);
      if (r.error) {
        refused.push({ date: raw?.date, error: r.error });
        continue;
      }
      const d = r.plan.date;
      if (d < t) {
        refused.push({ date: d, error: 'That day is over.' });
        continue;
      }
      if (d === t) {
        const started = new Set(Object.values(runs(d)).map((x) => x.ev ?? 'long'));
        const old = getPlan(d);
        let error = '';
        for (const ev of started) {
          const was = eventOf(old, ev);
          const idx = r.plan.events.findIndex((e) => e.id === ev);
          const same = was && idx >= 0 && was.game.id === r.plan.events[idx].game.id && was.mods.map((m) => m.id).join() === r.plan.events[idx].mods.map((m) => m.id).join();
          if (!same) {
            error = `People have already played today’s ${ev} run, so it can’t change.`;
            break;
          }
          r.plan.events[idx] = was;
        }
        if (error) {
          refused.push({ date: d, error });
          continue;
        }
      }
      put(planDoc(d), { ...r.plan, uploadedAt: now() });
      addTo('plans', d);
      stored.push(d);
    }
    res.json({ stored, refused });
  });

  if (process.env.FG_TEST_CLOCK === '1') {
    /** tests only: move this server's clock */
    api.post('/fg/admin/clock', requireAdmin, (req, res) => {
      clockOffset = Number(req.body?.now) - Date.now();
      res.json({ now: now(), today: today() });
    });
  }
}
