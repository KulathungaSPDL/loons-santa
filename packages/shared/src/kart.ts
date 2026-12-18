/**
 * Elf Kart Rally: a real-time 3D kart race. The track, surfaces, obstacles and driving physics live
 * here so the browser (instant local driving) and the server (referee) agree exactly.
 */

export const KART = {
  /** Drivable half-width of the track; beyond it is slow deep snow. */
  halfWidth: 7,
  /** Barrier distance from the centre line. Nobody gets past it. */
  fence: 9.5,
  radius: 1.1,
  maxSpeed: 28,
  reverseSpeed: 9,
  accel: 17,
  brake: 34,
  steer: 2.3,
  grip: 7,
  boostFactor: 1.35,
  boostMs: 1_600,
  /** A rival this close lights up the HIT button. */
  hitRange: 6,
  hitCooldownMs: 3_000,
  hitImpulse: 13,
  spinMs: 1_300,
  giftRange: 2.4,
  giftRespawnMs: 9_000,
  tickMs: 50,
  countdownMs: 4_000,
  /** After the winner crosses the line, everyone else has this long to finish. */
  finishGraceMs: 30_000,
  samples: 720,
  /** Gates per lap, including the start/finish line. Must be passed in order. */
  checkpoints: 6,
} as const;

/** Laps the host can pick. */
export const KART_LAPS = [1, 2, 3] as const;

export type KartSurface = 'road' | 'snow' | 'mud' | 'sand' | 'rock' | 'offroad';

/** How each surface drives: grip (sideways), top speed and acceleration, as fractions of the road. */
export const KART_SURFACES: Record<KartSurface, { grip: number; max: number; accel: number; label: string }> = {
  road: { grip: 1, max: 1, accel: 1, label: 'Road' },
  snow: { grip: 0.42, max: 0.86, accel: 0.8, label: 'Snow' },
  mud: { grip: 0.75, max: 0.58, accel: 0.55, label: 'Mud' },
  sand: { grip: 0.65, max: 0.68, accel: 0.62, label: 'Sand' },
  rock: { grip: 0.85, max: 0.76, accel: 0.8, label: 'Rocks' },
  offroad: { grip: 0.6, max: 0.42, accel: 0.5, label: 'Deep snow' },
};

// ——— Track ———

/** A closed loop (x, z) through the valley: start straight, snowfield, chicane, mud, sand, rocks, ice bend. */
const CONTROL: readonly [number, number][] = [
  [0, 62], [48, 64], [88, 50], [108, 14], [96, -24], [66, -40], [42, -22], [18, -14],
  [-4, -38], [-34, -60], [-76, -56], [-104, -24], [-100, 18], [-74, 46], [-36, 60],
];

/** Where each surface starts and ends, as a fraction of a lap. */
export const KART_ZONES: readonly { from: number; to: number; surface: Exclude<KartSurface, 'offroad'> }[] = [
  { from: 0, to: 0.16, surface: 'road' },
  { from: 0.16, to: 0.3, surface: 'snow' },
  { from: 0.3, to: 0.38, surface: 'road' },
  { from: 0.38, to: 0.5, surface: 'mud' },
  { from: 0.5, to: 0.62, surface: 'sand' },
  { from: 0.62, to: 0.75, surface: 'rock' },
  { from: 0.75, to: 0.86, surface: 'snow' },
  { from: 0.86, to: 1, surface: 'road' },
];

function buildTrack() {
  const n = CONTROL.length;
  const dense: [number, number][] = [];
  // Closed Catmull-Rom spline through the control points.
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i], p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < 40; s++) {
      const t = s / 40, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  // Resample at equal spacing, so sample indices measure distance.
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[dense.length];
  const N = KART.samples;
  const x: number[] = [], z: number[] = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const d = (i / N) * length;
    while (cum[j + 1] < d) j++;
    const a = dense[j], b = dense[(j + 1) % dense.length];
    const t = (d - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    x.push(a[0] + (b[0] - a[0]) * t);
    z.push(a[1] + (b[1] - a[1]) * t);
  }
  // Unit tangent (direction of travel) and normal (to the driver's left).
  const tx: number[] = [], tz: number[] = [], nx: number[] = [], nz: number[] = [];
  for (let i = 0; i < N; i++) {
    const dx = x[(i + 1) % N] - x[(i - 1 + N) % N], dz = z[(i + 1) % N] - z[(i - 1 + N) % N];
    const l = Math.hypot(dx, dz) || 1;
    tx.push(dx / l); tz.push(dz / l);
    nx.push(dz / l); nz.push(-dx / l);
  }
  const surface: Exclude<KartSurface, 'offroad'>[] = [];
  for (let i = 0; i < N; i++) {
    const f = i / N;
    surface.push(KART_ZONES.find((zn) => f >= zn.from && f < zn.to)?.surface ?? 'road');
  }
  return { x, z, tx, tz, nx, nz, surface, length, spacing: length / N };
}

export const KART_TRACK = buildTrack();

/** A point on the track: sample index, signed distance from the centre (+ = left) and offset along it. */
export interface TrackPos { i: number; lat: number; along: number; d2: number }

/** Finds the nearest centre-line sample. Searches near `hint` (last known index) when given. */
export function kartLocate(x: number, z: number, hint = -1): TrackPos {
  const T = KART_TRACK, N = KART.samples;
  let best = 0, bd = Infinity;
  const scan = (from: number, to: number) => {
    for (let j = from; j <= to; j++) {
      const k = ((j % N) + N) % N;
      const d = (x - T.x[k]) ** 2 + (z - T.z[k]) ** 2;
      if (d < bd) { bd = d; best = k; }
    }
  };
  if (hint >= 0) scan(hint - 40, hint + 40);
  if (hint < 0 || bd > (KART.fence + 6) ** 2) scan(0, N - 1);
  const dx = x - T.x[best], dz = z - T.z[best];
  return { i: best, lat: dx * T.nx[best] + dz * T.nz[best], along: dx * T.tx[best] + dz * T.tz[best], d2: bd };
}

export function kartSurfaceAt(i: number, lat: number): KartSurface {
  return Math.abs(lat) > KART.halfWidth ? 'offroad' : KART_TRACK.surface[i];
}

/** A point at a fraction of the lap, shifted sideways by `lat` (+ = left). */
export function kartPoint(frac: number, lat = 0) {
  const T = KART_TRACK, N = KART.samples;
  const i = ((Math.round(frac * N) % N) + N) % N;
  return { i, x: T.x[i] + T.nx[i] * lat, z: T.z[i] + T.nz[i] * lat, a: Math.atan2(T.tx[i], T.tz[i]) };
}

/** Sample index of each gate. Gate 0 is the start/finish line. */
export const KART_GATES: readonly number[] = Array.from({ length: KART.checkpoints }, (_, k) => Math.round((k * KART.samples) / KART.checkpoints));

// ——— Things on the track ———

export type KartObstacleKind = 'snowman' | 'rock' | 'log' | 'crate' | 'cone';
export interface KartObstacle { x: number; z: number; r: number; kind: KartObstacleKind; a: number }

const OBSTACLES: [number, number, KartObstacleKind, number][] = [
  // snowfield
  [0.19, -3, 'snowman', 1.3], [0.22, 3.6, 'snowman', 1.3], [0.255, -0.8, 'snowman', 1.3], [0.28, 4.2, 'snowman', 1.3],
  // chicane cones
  [0.33, -1.2, 'cone', 0.6], [0.33, 1.2, 'cone', 0.6], [0.355, -4.5, 'cone', 0.6],
  // mud logs
  [0.41, 3, 'log', 1.4], [0.445, -3.2, 'log', 1.4], [0.475, 1.8, 'log', 1.4],
  // sand crates
  [0.53, -2.6, 'crate', 1.2], [0.565, 3.2, 'crate', 1.2], [0.595, -0.4, 'crate', 1.2],
  // rock garden
  [0.645, 3.6, 'rock', 1.5], [0.665, -3, 'rock', 1.4], [0.69, 0.6, 'rock', 1.6], [0.71, -4.2, 'rock', 1.3], [0.73, 3.2, 'rock', 1.5],
  // ice bend
  [0.775, 2, 'snowman', 1.3], [0.8, -3.6, 'snowman', 1.3], [0.83, 1.4, 'snowman', 1.3],
  [0.905, 4.6, 'cone', 0.6],
];

export const KART_OBSTACLES: readonly KartObstacle[] = OBSTACLES.map(([f, lat, kind, r]) => {
  const p = kartPoint(f, lat);
  return { x: p.x, z: p.z, r, kind, a: p.a };
});

/** For each sample, the sideways ranges an obstacle blocks (with room for a kart). */
const BLOCKED: [number, number][][] = (() => {
  const N = KART.samples;
  const out: [number, number][][] = Array.from({ length: N }, () => []);
  for (const o of KART_OBSTACLES) {
    const p = kartLocate(o.x, o.z);
    const reach = Math.ceil((o.r + KART.radius + 2.5) / KART_TRACK.spacing);
    for (let d = -reach; d <= reach; d++) out[(p.i + d + N) % N].push([p.lat - o.r - KART.radius - 0.7, p.lat + o.r + KART.radius + 0.7]);
  }
  return out;
})();

/** The sideways position nearest `preferred` that is clear of obstacles at sample `i` (used by bots). */
export function kartClearLat(i: number, preferred: number): number {
  const N = KART.samples;
  const ranges = BLOCKED[((i % N) + N) % N];
  const limit = KART.halfWidth - KART.radius;
  const free = (lat: number) => Math.abs(lat) <= limit && !ranges.some(([a, b]) => lat > a && lat < b);
  if (free(preferred)) return preferred;
  for (let step = 0.5; step <= 2 * limit; step += 0.5) {
    if (free(preferred + step)) return preferred + step;
    if (free(preferred - step)) return preferred - step;
  }
  return 0;
}

export interface KartPad { x: number; z: number; r: number; a: number }
/** Boost pads (on road sections). */
export const KART_PADS: readonly KartPad[] = [[0.06, -3], [0.12, 3], [0.345, 3.6], [0.92, -3], [0.965, 2]].map(([f, lat]) => {
  const p = kartPoint(f, lat);
  return { x: p.x, z: p.z, r: 2, a: p.a };
});

/** Gift spots. Grab one for points; it comes back a few seconds later. */
export const KART_GIFTS: readonly { x: number; z: number }[] = [
  [0.09, -4], [0.2, 0], [0.24, -4.5], [0.31, 4], [0.4, -1], [0.455, 4.5], [0.52, 2],
  [0.575, -4], [0.63, -0.5], [0.7, 4.6], [0.76, -2], [0.815, 4], [0.88, -4], [0.94, 0],
].map(([f, lat]) => { const p = kartPoint(f, lat); return { x: p.x, z: p.z }; });

// ——— Driving ———

export interface KartBody {
  x: number; z: number;
  /** Heading: forward is (sin a, cos a). */
  a: number;
  vx: number; vz: number;
  /** Last known track sample (speeds up kartLocate). */
  hint: number;
  spinUntil: number;
  boostUntil: number;
}

export interface KartControls {
  /** -1 (brake / reverse) … 1 (full gas). */
  throttle: number;
  /** -1 (left) … 1 (right). */
  steer: number;
  /** Top-speed multiplier (practice bots drive a bit slower). */
  power?: number;
}

export interface KartStep { surface: KartSurface; /** Impact speed against an obstacle or the barrier. */ bonk: number; boosted: boolean }

/** Pushes a kart out of obstacles and keeps it inside the barrier. Returns the impact speed. */
export function kartCollide(k: Pick<KartBody, 'x' | 'z' | 'vx' | 'vz' | 'hint'>): number {
  let bonk = 0;
  for (const o of KART_OBSTACLES) {
    const dx = k.x - o.x, dz = k.z - o.z;
    const min = o.r + KART.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 1e-3;
    const nx = dx / d, nz = dz / d;
    k.x = o.x + nx * min; k.z = o.z + nz * min;
    const vn = k.vx * nx + k.vz * nz;
    if (vn < 0) {
      k.vx -= 1.35 * vn * nx; k.vz -= 1.35 * vn * nz;
      k.vx *= 0.75; k.vz *= 0.75;
      bonk = Math.max(bonk, -vn);
    }
  }
  const pos = kartLocate(k.x, k.z, k.hint);
  k.hint = pos.i;
  const limit = KART.fence - KART.radius;
  if (Math.abs(pos.lat) > limit) {
    const T = KART_TRACK, side = Math.sign(pos.lat);
    const nx = T.nx[pos.i] * side, nz = T.nz[pos.i] * side; // pointing out of the track
    const over = Math.abs(pos.lat) - limit;
    k.x -= nx * over; k.z -= nz * over;
    const vn = k.vx * nx + k.vz * nz;
    if (vn > 0) {
      k.vx -= 1.3 * vn * nx; k.vz -= 1.3 * vn * nz;
      k.vx *= 0.92; k.vz *= 0.92;
      bonk = Math.max(bonk, vn);
    }
  }
  return bonk;
}

/** One physics step. The browser runs it for its own kart every frame; the server runs it for bots. */
export function kartStep(k: KartBody, c: KartControls, dt: number, now: number): KartStep {
  const pos = kartLocate(k.x, k.z, k.hint);
  k.hint = pos.i;
  const surface = kartSurfaceAt(pos.i, pos.lat);
  const S = KART_SURFACES[surface];
  const spinning = k.spinUntil > now;
  const boosted = k.boostUntil > now;

  if (spinning) {
    // Knocked into a spin: the kart whirls while it slides to a stop.
    k.a += 9 * dt;
    const damp = Math.max(0, 1 - 1.6 * dt);
    k.vx *= damp; k.vz *= damp;
  } else {
    const fx = Math.sin(k.a), fz = Math.cos(k.a);
    let fwd = k.vx * fx + k.vz * fz;
    let side = k.vx * fz - k.vz * fx;
    const max = KART.maxSpeed * S.max * (boosted ? KART.boostFactor : 1) * (c.power ?? 1);
    if (c.throttle > 0 && fwd < max) fwd = Math.min(max, fwd + c.throttle * KART.accel * S.accel * (boosted ? 1.6 : 1) * dt);
    else if (c.throttle > 0) { /* at top speed: hold it */ }
    else if (c.throttle < 0) fwd += c.throttle * (fwd > 0.5 ? KART.brake : KART.accel * 0.6) * dt;
    else fwd -= fwd * Math.min(1, 0.9 * dt);
    if (fwd > max) fwd -= (fwd - max) * Math.min(1, 2.5 * dt); // ease back to this surface's top speed
    if (fwd < -KART.reverseSpeed) fwd = -KART.reverseSpeed;
    side -= side * Math.min(1, KART.grip * S.grip * dt); // low grip (snow) lets the kart slide
    // Steering works better with speed and flips when reversing. Right means a smaller heading.
    k.a -= c.steer * KART.steer * Math.max(-1, Math.min(1, fwd / 7)) * dt;
    const nfx = Math.sin(k.a), nfz = Math.cos(k.a);
    k.vx = nfx * fwd + nfz * side;
    k.vz = nfz * fwd - nfx * side;
  }

  k.x += k.vx * dt;
  k.z += k.vz * dt;
  const bonk = kartCollide(k);
  for (const p of KART_PADS) if ((k.x - p.x) ** 2 + (k.z - p.z) ** 2 <= p.r * p.r) k.boostUntil = now + KART.boostMs;
  return { surface, bonk, boosted };
}

/** Points: gates 10, gifts 15, landed hits 20; finishing adds 100 / 70 / 50, then 30. */
export const KART_SCORE = { gate: 10, gift: 15, hit: 20, place: [100, 70, 50], finish: 30 } as const;

// ——— Network messages ———

/** Player flag bits in a tick. */
export const KF = { spin: 1, boost: 2, finished: 4 } as const;

export type KartEvent =
  | { k: 'hit'; a: number; b: number; dx: number; dz: number }
  | { k: 'gate'; a: number }
  | { k: 'lap'; a: number; lap: number }
  | { k: 'gift'; a: number; id: number }
  | { k: 'finish'; a: number; place: number; ms: number };

/**
 * 20× a second while racing. Numbers are ×100 to keep packets small.
 * p: [slot, x, z, angle, flags, progress]… (progress in laps ×1000). g: indices of gifts on the track.
 */
export interface KartTick { p: number[]; g: number[]; e: KartEvent[] }

export interface KartStats { gates: number; gifts: number; hits: number; spun: number }
export interface KartResult { id: string; place: number; finishMs: number | null; laps: number }
