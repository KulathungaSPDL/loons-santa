import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { IMPOSTER_ROUNDS, KART_LAPS, LIVE_GAME_NAMES, LIVE_REACTIONS, QUEST_DURATIONS, SAB_DISCUSS, SAB_TASKS, SNOW_DURATIONS, type LiveGame, type LiveMode, type LiveRoomSummary } from '@loons-santa/shared';
import { env } from '../config/env.js';
import { prisma } from '../db.js';
import { verifyAccessToken } from '../modules/auth/tokens.js';
import { HttpError } from '../middleware/error.js';
import { awardPoints } from '../lib/points.js';
import { notify } from '../lib/util.js';
import type { LiveUser, Room } from './room.js';
import { TriviaRoom } from './trivia.js';
import { TugRoom } from './tug.js';
import { SnowRoom } from './snow.js';
import { QuestRoom } from './quest.js';
import { ImposterRoom } from './imposter.js';
import { SaboteurRoom } from './saboteur.js';
import { KartRoom } from './kart.js';

const rooms = new Map<string, Room>();
const GAME_NAMES = LIVE_GAME_NAMES;

function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    const code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    if (!rooms.has(code)) return code;
  }
}

/** Points are written once per finished game, with idempotency keys. */
async function award(room: TriviaRoom | TugRoom | SnowRoom | QuestRoom | ImposterRoom | SaboteurRoom | KartRoom) {
  if (room.awarded) return;
  room.awarded = true;
  const run = randomUUID();
  const reason = `${GAME_NAMES[room.game]} (live)`;
  for (const [userId, pts] of room.rewards()) await awardPoints(userId, pts, reason, `live:${room.code}:${run}:${userId}`);
}

type Ack = (res: { ok: true; [k: string]: unknown } | { ok: false; error: string; message: string }) => void;

/** Wraps a handler: errors become friendly acks instead of crashing the socket. */
function handle<T>(fn: (payload: T) => unknown | Promise<unknown>) {
  return async (payload: T, ack?: Ack) => {
    try {
      const out = await fn(payload);
      ack?.({ ok: true, ...(typeof out === 'object' && out ? out : {}) });
    } catch (err) {
      const e = err instanceof HttpError ? err : new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong.');
      if (!(err instanceof HttpError)) console.error(err);
      ack?.({ ok: false, error: e.code, message: e.message });
    }
  };
}

export function attachRealtime(server: HttpServer) {
  const io = new Server(server, { cors: { origin: env.CLIENT_ORIGIN, credentials: true }, pingInterval: 20_000 });

  // Same login as the REST API: the access token travels in the handshake.
  io.use(async (socket, next) => {
    const claims = await verifyAccessToken(String(socket.handshake.auth?.token ?? ''));
    if (!claims) return next(new Error('UNAUTHENTICATED'));
    const u = await prisma.user.findFirst({ where: { id: claims.userId, isActive: true }, select: { id: true, name: true, avatarColor: true } });
    if (!u) return next(new Error('UNAUTHENTICATED'));
    socket.data.user = u satisfies LiveUser;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as LiveUser;
    const joined = new Set<string>();
    let lastReact = 0;

    const roomOf = (code: unknown) => {
      const room = rooms.get(String(code ?? '').toUpperCase());
      if (!room) throw new HttpError(404, 'NO_ROOM', 'That room code doesn’t exist (or the game has finished).');
      return room;
    };
    const hostOnly = (room: Room) => { if (room.hostId !== user.id) throw new HttpError(403, 'HOST_ONLY', 'Only the host can do that.'); };
    const enter = (room: Room) => {
      room.join(user, socket.id);
      socket.join(room.code);
      joined.add(room.code);
      room.broadcast();
    };

    socket.on('live:rooms', handle(() => {
      const list: LiveRoomSummary[] = [...rooms.values()]
        .filter((r) => r.phase !== 'final' && r.connectedCount > 0)
        .map((r) => ({ code: r.code, game: r.game, mode: r.mode, hostName: r.players.get(r.hostId)?.name ?? 'Someone', players: r.connectedCount, phase: r.phase }));
      return { rooms: list };
    }));

    socket.on('live:create', handle((p: { game: LiveGame; mode?: LiveMode; teamCount?: number; questionCount?: number; durationSec?: number; minutes?: number; rounds?: number; imposters?: number; saboteurs?: number; discussSec?: number; tasks?: number; laps?: number }) => {
      const code = newCode();
      let room: Room;
      if (p?.game === 'kart') {
        const laps = (KART_LAPS as readonly number[]).includes(Number(p.laps)) ? Number(p.laps) : 3;
        room = new KartRoom(io, code, user.id, laps, award);
      }
      else if (p?.game === 'saboteur') {
        room = new SaboteurRoom(io, code, user.id, {
          saboteurs: Number(p.saboteurs) === 2 ? 2 : 1,
          discussSec: (SAB_DISCUSS as readonly number[]).includes(Number(p.discussSec)) ? Number(p.discussSec) : 45,
          tasks: (SAB_TASKS as readonly number[]).includes(Number(p.tasks)) ? Number(p.tasks) : 5,
        }, award);
      }
      else if (p?.game === 'imposter') {
        const rounds = (IMPOSTER_ROUNDS as readonly number[]).includes(Number(p.rounds)) ? Number(p.rounds) : 5;
        room = new ImposterRoom(io, code, user.id, rounds, Number(p.imposters) === 2 ? 2 : 1, award);
      }
      else if (p?.game === 'quest') {
        const min = (QUEST_DURATIONS as readonly number[]).includes(Number(p.minutes)) ? Number(p.minutes) : 20;
        room = new QuestRoom(io, code, Math.min(4, Math.max(1, Number(p.teamCount) || 2)), user.id, min * 60_000, award);
      }
      else if (p?.game === 'tug') room = new TugRoom(io, code, user.id, award);
      else if (p?.game === 'snow') {
        const sec = (SNOW_DURATIONS as readonly number[]).includes(Number(p.durationSec)) ? Number(p.durationSec) : 120;
        room = new SnowRoom(io, code, user.id, sec * 1000, award);
      }
      else if (p?.game === 'trivia') {
        const mode: LiveMode = p.mode === 'teams' ? 'teams' : 'solo';
        const teams = mode === 'teams' ? Math.min(4, Math.max(2, Number(p.teamCount) || 2)) : 0;
        room = new TriviaRoom(io, code, mode, teams, user.id, Math.min(20, Math.max(5, Number(p.questionCount) || 10)), award);
      } else throw new HttpError(400, 'BAD_GAME', 'Choose a game.');
      rooms.set(code, room);
      enter(room);
      return { code };
    }));

    socket.on('live:join', handle((p: { code: string }) => {
      const room = roomOf(p?.code);
      enter(room);
      return { code: room.code, state: room.state() };
    }));

    socket.on('live:leave', handle((p: { code: string }) => {
      const room = roomOf(p?.code);
      room.leave(user.id);
      socket.leave(room.code);
      joined.delete(room.code);
      room.broadcast();
    }));

    socket.on('live:team', handle((p: { code: string; team: number }) => { const r = roomOf(p?.code); r.setTeam(user.id, Number(p.team)); r.broadcast(); }));
    socket.on('live:bots', handle((p: { code: string; count: number }) => { const r = roomOf(p?.code); hostOnly(r); r.addBots(Math.max(1, Math.min(20, Number(p.count) || 1))); r.broadcast(); }));
    socket.on('live:removeBots', handle((p: { code: string }) => { const r = roomOf(p?.code); hostOnly(r); r.removeBots(); r.broadcast(); }));
    socket.on('live:shuffle', handle((p: { code: string }) => { const r = roomOf(p?.code); hostOnly(r); r.shuffle(); r.broadcast(); }));
    socket.on('live:start', handle((p: { code: string }) => { const r = roomOf(p?.code); hostOnly(r); r.start(); }));
    socket.on('live:skip', handle((p: { code: string }) => { const r = roomOf(p?.code); hostOnly(r); (r as TriviaRoom | TugRoom | SnowRoom | QuestRoom | ImposterRoom | SaboteurRoom | KartRoom).skip(); }));
    socket.on('live:again', handle((p: { code: string }) => { const r = roomOf(p?.code); hostOnly(r); r.reset(); }));
    socket.on('live:end', handle((p: { code: string }) => {
      const r = roomOf(p?.code);
      hostOnly(r);
      r.dispose();
      rooms.delete(r.code);
      io.to(r.code).emit('live:closed', { reason: 'The host closed the room.' });
    }));

    // Invite the whole company (once per room).
    socket.on('live:invite', handle(async (p: { code: string }) => {
      const r = roomOf(p?.code);
      hostOnly(r);
      if (r.invited) throw new HttpError(409, 'ALREADY_INVITED', 'Everyone has already been invited.');
      r.invited = true;
      const users = await prisma.user.findMany({ where: { isActive: true, id: { notIn: [...r.players.keys()] } }, select: { id: true } });
      await Promise.all(users.map((u) => notify(u.id, `🎮 ${user.name} is hosting ${GAME_NAMES[r.game]}!`, `Join now with code ${r.code}. The more, the merrier!`, `/village/games/live/${r.code}`)));
      r.broadcast();
      return { invited: users.length };
    }));

    socket.on('quest:act', handle((p: { code: string; type: string }) => {
      const r = roomOf(p?.code);
      if (!(r instanceof QuestRoom)) throw new HttpError(400, 'BAD_GAME', 'Not a quest room.');
      r.act(user.id, p);
    }));

    // ——— Workshop Saboteur ———
    socket.on('sab:move', (p: { code: string; x: number; y: number; l: boolean }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (r instanceof SaboteurRoom) r.move(user.id, Number(p.x), Number(p.y), !!p.l);
    });
    const sab = (fn: (r: SaboteurRoom, p: Record<string, unknown>) => unknown) => handle((p: Record<string, unknown> & { code: string }) => {
      const r = roomOf(p?.code);
      if (!(r instanceof SaboteurRoom)) throw new HttpError(400, 'BAD_GAME', 'Not a Workshop Saboteur room.');
      return fn(r, p ?? {});
    });
    socket.on('sab:task', sab((r, p) => r.task(user.id, String(p.station))));
    socket.on('sab:freeze', sab((r, p) => r.freeze(user.id, String(p.target))));
    socket.on('sab:report', sab((r) => r.report(user.id)));
    socket.on('sab:emergency', sab((r) => r.emergency(user.id)));
    socket.on('sab:sabotage', sab((r, p) => r.sabotageStart(user.id, p.kind === 'boiler' ? 'boiler' : 'lights')));
    socket.on('sab:fix', sab((r, p) => r.fix(user.id, String(p.station))));
    socket.on('sab:chimney', sab((r) => r.chimney(user.id)));
    socket.on('sab:chat', sab((r, p) => r.chat(user.id, p.text)));
    socket.on('sab:vote', sab((r, p) => r.vote(user.id, String(p.target))));

    socket.on('imposter:clue', handle((p: { code: string; text: string }) => {
      const r = roomOf(p?.code);
      if (!(r instanceof ImposterRoom)) throw new HttpError(400, 'BAD_GAME', 'Not an Imposter Elf room.');
      r.clue(user.id, p.text);
    }));
    socket.on('imposter:vote', handle((p: { code: string; target: string }) => {
      const r = roomOf(p?.code);
      if (!(r instanceof ImposterRoom)) throw new HttpError(400, 'BAD_GAME', 'Not an Imposter Elf room.');
      r.vote(user.id, p.target);
    }));
    socket.on('imposter:guess', handle((p: { code: string; text: string }) => {
      const r = roomOf(p?.code);
      if (!(r instanceof ImposterRoom)) throw new HttpError(400, 'BAD_GAME', 'Not an Imposter Elf room.');
      r.guess(user.id, p.text);
    }));

    socket.on('trivia:answer', handle((p: { code: string; index: number }) => {
      const r = roomOf(p?.code);
      if (!(r instanceof TriviaRoom)) throw new HttpError(400, 'BAD_GAME', 'Not a trivia room.');
      r.answer(user.id, Number(p.index));
    }));

    // Fire-and-forget for speed; the room enforces rate limits.
    socket.on('tug:pull', (p: { code: string; n: number }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (r instanceof TugRoom) r.pull(user.id, Number(p.n) || 0);
    });

    socket.on('snow:move', (p: { code: string; x: number; z: number; a: number }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (r instanceof SnowRoom) r.move(user.id, Number(p.x), Number(p.z), Number(p.a));
    });
    socket.on('snow:throw', (p: { code: string; x: number; z: number }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (r instanceof SnowRoom) r.throwBall(user.id, Number(p.x), Number(p.z));
    });

    // ——— Elf Kart Rally ———
    socket.on('kart:move', (p: { code: string; x: number; z: number; a: number }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (r instanceof KartRoom) r.move(user.id, socket.id, Number(p.x), Number(p.z), Number(p.a));
    });
    socket.on('kart:hit', (p: { code: string }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (r instanceof KartRoom) r.hit(user.id, socket.id);
    });

    socket.on('live:react', (p: { code: string; emoji: string }) => {
      const r = rooms.get(String(p?.code ?? ''));
      if (!r || !r.players.has(user.id) || !(LIVE_REACTIONS as readonly string[]).includes(p.emoji)) return;
      const now = Date.now();
      if (now - lastReact < 250) return; // max 4 per second
      lastReact = now;
      io.to(r.code).emit('live:react', { emoji: p.emoji, userId: user.id, name: user.name, team: r.players.get(user.id)?.team ?? null });
    });

    socket.on('disconnect', () => {
      for (const code of joined) {
        const r = rooms.get(code);
        if (!r) continue;
        r.disconnect(user.id, socket.id);
        r.broadcast();
      }
    });
  });

  // Tidy up empty or long-finished rooms.
  setInterval(() => {
    const now = Date.now();
    for (const [code, r] of rooms) {
      const idle = now - r.lastActivity;
      if ((r.connectedCount === 0 && idle > 2 * 60_000) || (r.phase === 'final' && idle > 15 * 60_000)) {
        r.dispose();
        rooms.delete(code);
      }
    }
  }, 30_000).unref();

  return io;
}
