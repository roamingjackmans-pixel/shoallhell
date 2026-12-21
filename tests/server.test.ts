// Starts the real server on a spare port with a throwaway data folder, then checks accounts, saves and the co-op relay.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://localhost:${PORT}/games/shoallhell`;
let proc: ChildProcess;
let dir: string;

async function post(p: string, body: unknown, token?: string, method = 'POST'): Promise<{ status: number; data: Record<string, any> }> {
  const r = await fetch(`${BASE}/api${p}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, data: await r.json() };
}

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shoallhell-test-'));
  proc = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), DATA_DIR: dir }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`${BASE}/api/ping`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
}, 15000);

afterAll(() => {
  proc?.kill();
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* temp */
  }
});

function connect(token: string, game?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(`http://localhost:${PORT}`, { path: '/games/shoallhell/socket.io', auth: { token, game }, transports: ['websocket'] });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

describe('server', () => {
  let tokA = '';
  let tokB = '';

  it('signs up and signs in with email and password', async () => {
    const a = await post('/signup', { email: 'Host@Example.test', password: 'hostpass123', name: 'Host' });
    expect(a.status).toBe(200);
    tokA = a.data.token;
    expect(a.data.user.email).toBe('host@example.test');
    const dup = await post('/signup', { email: 'host@example.test', password: 'whatever123' });
    expect(dup.status).toBe(409);
    const short = await post('/signup', { email: 'x@example.test', password: 'short' });
    expect(short.status).toBe(400);
    const bad = await post('/login', { email: 'host@example.test', password: 'wrongpass' });
    expect(bad.status).toBe(401);
    const ok = await post('/login', { email: 'HOST@example.test', password: 'hostpass123' });
    expect(ok.status).toBe(200);
    const b = await post('/signup', { email: 'guest@example.test', password: 'guestpass123', name: 'Guest' });
    tokB = b.data.token;
  });

  it('saves the profile with a revision check', async () => {
    const r1 = await post('/profile', { profile: { v: 1, name: 'Host', characters: [] }, rev: 0 }, tokA, 'PUT');
    expect(r1.status).toBe(200);
    expect(r1.data.rev).toBe(1);
    const stale = await post('/profile', { profile: { v: 1, name: 'Old' }, rev: 0 }, tokA, 'PUT');
    expect(stale.status).toBe(409);
    const me = await fetch(`${BASE}/api/me`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(me.profile.name).toBe('Host');
    const anon = await fetch(`${BASE}/api/me`);
    expect(anon.status).toBe(401);
  });

  it('relays co-op messages between a host and a guest', async () => {
    const host = await connect(tokA);
    const guest = await connect(tokB);
    const room = await new Promise<{ code: string }>((res) => host.emit('host:create', { chars: [{ charId: 'c1', name: 'Ser Colin', cls: 'knight', level: 1 }] }, (r: { room: { code: string } }) => res(r.room)));
    expect(room.code).toMatch(/^\d{4}$/);
    const joined = await new Promise<{ ok?: boolean; room?: { players: unknown[] } }>((res) => guest.emit('room:join', { code: room.code, chars: [] }, res));
    expect(joined.ok).toBe(true);
    expect(joined.room?.players.length).toBe(2);
    const toHost = new Promise<{ msg: { type: string } }>((res) => host.once('guest:msg', res));
    guest.emit('guest:msg', { type: 'intent', intent: { t: 'skip', uid: 'h1' } });
    expect((await toHost).msg.type).toBe('intent');
    const toGuest = new Promise<{ type: string }>((res) => guest.once('host:msg', res));
    host.emit('host:msg', { type: 'state', state: { round: 1 } });
    expect((await toGuest).type).toBe('state');
    // the host refreshes: the room is held, the guest is told, and the host takes it back
    const away = new Promise((res) => guest.once('host:away', res));
    host.disconnect();
    await away;
    const host2 = await connect(tokA);
    const back = new Promise((res) => guest.once('host:back', res));
    const re = await new Promise<{ ok?: boolean }>((res) => host2.emit('host:reclaim', { code: room.code }, res));
    expect(re.ok).toBe(true);
    await back;
    // the guest refreshes: their seat (and heroes) are kept and they get back in with the same code
    guest.disconnect();
    const guest2 = await connect(tokB);
    const rejoined = await new Promise<{ ok?: boolean; back?: boolean }>((res) => guest2.emit('room:join', { code: room.code, chars: [] }, res));
    expect(rejoined.ok).toBe(true);
    expect(rejoined.back).toBe(true);
    // leaving on purpose closes the room for everyone
    const closed = new Promise((res) => guest2.once('room:closed', res));
    host2.emit('room:leave');
    await closed;
    host2.disconnect();
    guest2.disconnect();
  });

  it('friends: codes, requests, presence and invites without a room code', async () => {
    const get = (tok: string) => fetch(`${BASE}/api/friends`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    const a = await get(tokA);
    const b = await get(tokB);
    expect(a.code).toMatch(/^\d{4}$/);
    expect(a.code).not.toBe(b.code);
    expect((await post('/friends/add', { code: a.code }, tokA)).status).toBe(400); // own code
    expect((await post('/friends/add', { code: '0000' }, tokA)).status).toBe(404);
    // A asks B; B sees a request; B adding A back makes them friends
    expect((await post('/friends/add', { code: b.code }, tokA)).data.friends).toBe(false);
    expect((await get(tokB)).incoming.map((x: { name: string }) => x.name)).toEqual(['Host']);
    expect((await post('/friends/add', { code: a.code }, tokB)).data.friends).toBe(true);
    expect((await get(tokA)).friends.map((x: { name: string }) => x.name)).toEqual(['Guest']);
    // presence: B comes online and opens a lobby; A sees it and can join it, or B invites A
    const sb = await connect(tokB);
    const sa = await connect(tokA);
    const lobby = await new Promise<{ code: string }>((res) => sb.emit('host:create', { chars: [] }, (r: { room: { code: string } }) => res(r.room)));
    const seen = (await get(tokA)).friends[0];
    expect(seen.online).toBe(true);
    expect(seen.lobby).toBe(lobby.code);
    const viaList = await new Promise<{ code?: string }>((res) => sa.emit('friend:lobby', { userId: seen.id }, res));
    expect(viaList.code).toBe(lobby.code);
    const invite = new Promise<{ code: string; fromName: string }>((res) => sa.once('friend:invite', res));
    const aId = (await get(tokB)).friends[0].id;
    const sent = await new Promise<{ ok?: boolean }>((res) => sb.emit('friend:invite', { userId: aId }, res));
    expect(sent.ok).toBe(true);
    expect((await invite).code).toBe(lobby.code);
    // unfriending removes both sides
    await post('/friends/remove', { id: seen.id }, tokA);
    expect((await get(tokB)).friends).toEqual([]);
    sa.disconnect();
    sb.disconnect();
  });

  it('Scaredy Loafs: its own save with a revision check and savedAt', async () => {
    const email = `sl${Date.now()}@test.dev`;
    const up = await post('/signup', { email, password: 'password123', name: 'Loaf' });
    const tok = up.data.token as string;
    const empty = await fetch(`${BASE}/api/sl/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(empty.profile).toBeNull();
    expect(empty.rev).toBe(0);
    const saved = await post('/sl/profile', { profile: { z: 'abc' }, rev: 0 }, tok, 'PUT');
    expect(saved.status).toBe(200);
    expect(saved.data.rev).toBe(1);
    expect(saved.data.savedAt).toBeGreaterThan(0);
    const stale = await post('/sl/profile', { profile: { z: 'old' }, rev: 0 }, tok, 'PUT');
    expect(stale.status).toBe(409);
    expect(stale.data.profile).toEqual({ z: 'abc' });
    expect(stale.data.savedAt).toBe(saved.data.savedAt);
    const back = await fetch(`${BASE}/api/sl/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(back.profile).toEqual({ z: 'abc' });
    // other games' saves stay separate
    const sak = await fetch(`${BASE}/api/sak/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(sak.profile).toBeNull();
  });

  it('Increment That Soul: its own save with a revision check and savedAt', async () => {
    const up = await post('/signup', { email: `its${Date.now()}@test.dev`, password: 'password123', name: 'Soul' });
    const tok = up.data.token as string;
    expect((await fetch(`${BASE}/api/its/me`)).status).toBe(401);
    const empty = await fetch(`${BASE}/api/its/me`, { headers: { Authorization: `Bearer ${tok}` } });
    expect(empty.status).toBe(200);
    const e = await empty.json();
    expect(e.profile).toBeNull();
    expect(e.rev).toBe(0);
    const saved = await post('/its/profile', { profile: { z: 'abc' }, rev: 0 }, tok, 'PUT');
    expect(saved.status).toBe(200);
    expect(saved.data.rev).toBe(1);
    expect(saved.data.savedAt).toBeGreaterThan(0);
    const stale = await post('/its/profile', { profile: { z: 'old' }, rev: 0 }, tok, 'PUT');
    expect(stale.status).toBe(409);
    expect(stale.data.profile).toEqual({ z: 'abc' });
    const back = await fetch(`${BASE}/api/its/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(back.profile).toEqual({ z: 'abc' });
    const sl = await fetch(`${BASE}/api/sl/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(sl.profile).toBeNull();
  });

  it('Clicker Battle: its own save with a revision check, and 1v1 rooms that seat only two', async () => {
    const up = await post('/signup', { email: `cb${Date.now()}@test.dev`, password: 'password123', name: 'Platy' });
    const tok = up.data.token as string;
    expect((await fetch(`${BASE}/api/cb/me`)).status).toBe(401);
    const empty = await fetch(`${BASE}/api/cb/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(empty.profile).toBeNull();
    expect(empty.rev).toBe(0);
    const saved = await post('/cb/profile', { profile: { wins: 1 }, rev: 0 }, tok, 'PUT');
    expect(saved.status).toBe(200);
    expect(saved.data.rev).toBe(1);
    expect(saved.data.savedAt).toBeGreaterThan(0);
    const stale = await post('/cb/profile', { profile: { wins: 0 }, rev: 0 }, tok, 'PUT');
    expect(stale.status).toBe(409);
    expect(stale.data.profile).toEqual({ wins: 1 });
    const sl = await fetch(`${BASE}/api/sl/me`, { headers: { Authorization: `Bearer ${tok}` } }).then((r) => r.json());
    expect(sl.profile).toBeNull();
    // a race room takes the host and one rival; a third player is turned away
    const host = await connect(tokA, 'cb');
    const room = await new Promise<{ code: string; game: string }>((res) => host.emit('host:create', { chars: [] }, (r: { room: { code: string; game: string } }) => res(r.room)));
    expect(room.game).toBe('cb');
    const rival = await connect(tokB, 'cb');
    const joined = await new Promise<{ ok?: boolean }>((res) => rival.emit('room:join', { code: room.code, chars: [] }, res));
    expect(joined.ok).toBe(true);
    const third = await connect(tok, 'cb');
    const full = await new Promise<{ error?: string }>((res) => third.emit('room:join', { code: room.code, chars: [] }, res));
    expect(full.error).toBe('That game is full (two players).');
    host.emit('room:leave');
    host.disconnect();
    rival.disconnect();
    third.disconnect();
  });

  it('Smash Your Bros: separate save, game-tagged lobbies, input relay and WebRTC signalling', async () => {
    // its own save, same account
    const empty = await fetch(`${BASE}/api/syb/me`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(empty.profile).toBe(null);
    const saved = await post('/syb/profile', { profile: { v: 1, unlocked: ['kit'] }, rev: 0 }, tokA, 'PUT');
    expect(saved.data.rev).toBe(1);
    const back = await fetch(`${BASE}/api/syb/me`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(back.profile.unlocked).toEqual(['kit']);
    const shoal = await fetch(`${BASE}/api/me`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(shoal.profile?.unlocked).toBeUndefined();
    // a Smash Your Bros lobby can't be joined from Shoallhell, and vice versa
    const host = await connect(tokA, 'syb');
    const shoalGuest = await connect(tokB);
    const room = await new Promise<{ code: string; game: string }>((res) => host.emit('host:create', { chars: [] }, (r: { room: { code: string; game: string } }) => res(r.room)));
    expect(room.game).toBe('syb');
    const wrong = await new Promise<{ error?: string }>((res) => shoalGuest.emit('room:join', { code: room.code, chars: [] }, res));
    expect(wrong.error).toMatch(/Smash Your Bros/);
    const guest = await connect(tokB, 'syb');
    const joined = await new Promise<{ ok?: boolean }>((res) => guest.emit('room:join', { code: room.code, chars: [] }, res));
    expect(joined.ok).toBe(true);
    // inputs go to everyone else in the room
    const got = new Promise<{ from: string; d: { f: number } }>((res) => guest.once('syb:in', res));
    host.emit('syb:in', { f: 42, i: [1, 2, 3] });
    const msg = await got;
    expect(msg.d.f).toBe(42);
    // WebRTC signals reach one named player
    const bId = (await fetch(`${BASE}/api/me`, { headers: { Authorization: `Bearer ${tokB}` } }).then((r) => r.json())).user.id;
    const sig = new Promise<{ data: { sdp: string } }>((res) => guest.once('rtc:signal', res));
    host.emit('rtc:signal', { to: bId, data: { sdp: 'offer' } });
    expect((await sig).data.sdp).toBe('offer');
    host.emit('room:leave');
    host.disconnect();
    guest.disconnect();
    shoalGuest.disconnect();
  });

  it("She's A Keeper: separate save, a Daily Catch board for you and your friends, sak-tagged co-op lobbies", async () => {
    const empty = await fetch(`${BASE}/api/sak/me`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(empty.profile).toBe(null);
    const saved = await post('/sak/profile', { profile: { v: 1, owned: ['bamboo', 'carbon'] }, rev: 0 }, tokA, 'PUT');
    expect(saved.data.rev).toBe(1);
    const stale = await post('/sak/profile', { profile: { v: 1, owned: [] }, rev: 0 }, tokA, 'PUT');
    expect(stale.status).toBe(409);
    expect(stale.data.profile.owned).toEqual(['bamboo', 'carbon']);
    const shoal = await fetch(`${BASE}/api/me`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(shoal.profile?.owned).toBeUndefined();
    // the daily: only a better score replaces yours; bad dates and absurd scores are refused
    expect((await post('/sak/daily', { date: '2026-11-25', score: 4200, best: '48 cm Largemouth Bass', fish: 21 }, tokA)).data.best).toBe(4200);
    expect((await post('/sak/daily', { date: '2026-11-25', score: 3000, best: 'x', fish: 5 }, tokA)).data.best).toBe(4200);
    expect((await post('/sak/daily', { date: 'yesterday', score: 10 }, tokA)).status).toBe(400);
    expect((await post('/sak/daily', { date: '2026-11-25', score: 9e9 }, tokA)).status).toBe(400);
    const board = await fetch(`${BASE}/api/sak/daily?date=2026-11-25`, { headers: { Authorization: `Bearer ${tokA}` } }).then((r) => r.json());
    expect(board.rows[0]).toMatchObject({ score: 4200, best: '48 cm Largemouth Bass', fish: 21, me: true });
    // a fishing lobby relays host and guest messages, and only She's A Keeper can join it
    const host = await connect(tokA, 'sak');
    const room = await new Promise<{ code: string; game: string }>((res) => host.emit('host:create', { chars: [] }, (r: { room: { code: string; game: string } }) => res(r.room)));
    expect(room.game).toBe('sak');
    const bd = await connect(tokB, 'bd');
    const wrong = await new Promise<{ error?: string }>((res) => bd.emit('room:join', { code: room.code, chars: [] }, res));
    expect(wrong.error).toMatch(/She's A Keeper/);
    const guest = await connect(tokB, 'sak');
    const joined = await new Promise<{ ok?: boolean }>((res) => guest.emit('room:join', { code: room.code, chars: [] }, res));
    expect(joined.ok).toBe(true);
    const toHost = new Promise<{ msg: { t: string } }>((res) => host.once('guest:msg', res));
    guest.emit('guest:msg', { t: 'claim', id: 3 });
    expect((await toHost).msg.t).toBe('claim');
    const toGuest = new Promise<{ t: string }>((res) => guest.once('host:msg', res));
    host.emit('host:msg', { t: 'world', s: { t: 12 } });
    expect((await toGuest).t).toBe('world');
    host.emit('room:leave');
    host.disconnect();
    guest.disconnect();
    bd.disconnect();
  });

  it('refuses sockets without a session', async () => {
    await expect(connect('nope')).rejects.toBeTruthy();
  });
});
