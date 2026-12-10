import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Flag, RotateCcw, Star } from 'lucide-react';
import type { RacingResult, RacingState } from '@loons-santa/shared';
import { FeaturePage, HeaderStat } from '@/components/common/FeaturePage';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

// World units: metres. The server rejects runs faster than 32 m/s, so we cap at 26.
// Tuned so a jump always clears an obstacle: ~0.8 s airtime while the reindeer passes an obstacle in ≤0.4 s.
const PPM = 18; // pixels per metre on screen
const START_SPEED = 11;
const MAX_SPEED = 26;
const GRAVITY = 2400; // px/s²
const JUMP_V = 950; // px/s
const AIRTIME = (2 * JUMP_V) / GRAVITY; // seconds
const JUMP_BUFFER = 0.14; // a press this long before landing still jumps
const HIT = { back: 22, front: 26, top: 44 }; // runner hitbox around runnerX / ground

type Obstacle = { x: number; kind: 'present' | 'snowman'; w: number; h: number; color: string };
type Pickup = { x: number; y: number; taken: boolean };
type Phase = 'ready' | 'running' | 'over';

export default function RacingGame() {
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const { data: stats } = useQuery({ queryKey: ['racing'], queryFn: async () => (await api.get<RacingState>('/games/racing')).data });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [hud, setHud] = useState({ distance: 0, stars: 0 });
  const [result, setResult] = useState<RacingResult | null>(null);
  const game = useRef({
    session: '', distance: 0, stars: 0, speed: START_SPEED, y: 0, vy: 0, t: 0,
    obstacles: [] as Obstacle[], pickups: [] as Pickup[], nextObstacle: 30, nextPickup: 18, running: false, jumpQueued: -1,
  });

  const jump = useCallback(() => {
    const g = game.current;
    if (!g.running) return;
    if (g.y === 0) g.vy = JUMP_V;
    else g.jumpQueued = g.t; // remember it: jump the moment we land
  }, []);

  async function start() {
    try {
      const { data } = await api.post<{ sessionId: string }>('/games/racing/start');
      Object.assign(game.current, { session: data.sessionId, distance: 0, stars: 0, speed: START_SPEED, y: 0, vy: 0, t: 0, obstacles: [], pickups: [], nextObstacle: 30, nextPickup: 18, running: true, jumpQueued: -1 });
      setResult(null);
      setHud({ distance: 0, stars: 0 });
      setPhase('running');
    } catch (err) { showError(err); }
  }

  async function end() {
    const g = game.current;
    g.running = false;
    setPhase('over');
    try {
      const { data } = await api.post<RacingResult>(`/games/racing/${g.session}/complete`, { distance: Math.floor(g.distance), stars: g.stars });
      setResult(data);
      celebrate(data.points, 'Reindeer Racing');
      queryClient.invalidateQueries({ queryKey: ['racing'] });
    } catch (err) { showError(err); }
  }

  // Keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
        e.preventDefault();
        if (phase === 'running') jump();
        else if (e.code === 'Space') start();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Game loop + rendering
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ground = H * 0.8;
      const runnerX = Math.min(140, W * 0.2);
      const g = game.current;
      g.t += dt;

      if (g.running) {
        g.speed = Math.min(MAX_SPEED, START_SPEED + g.distance / 120);
        const dx = g.speed * dt;
        g.distance += dx;
        // jump physics
        g.vy -= GRAVITY * dt;
        g.y = Math.max(0, g.y + g.vy * dt);
        if (g.y === 0) {
          g.vy = 0;
          if (g.jumpQueued >= 0 && g.t - g.jumpQueued <= JUMP_BUFFER) g.vy = JUMP_V;
          g.jumpQueued = -1;
        }
        // spawn
        if (g.distance >= g.nextObstacle) {
          const kind = Math.random() < 0.55 ? 'present' : 'snowman';
          g.obstacles.push({ x: g.distance + W / PPM, kind, w: kind === 'present' ? 34 : 36, h: kind === 'present' ? 30 + Math.random() * 12 : 56, color: ['#B93643', '#2E6B5E', '#3B5BA5', '#D8AE61'][Math.floor(Math.random() * 4)] });
          // Never closer than a full jump plus room to land and take off again.
          const minGap = g.speed * AIRTIME * 1.7 + 4;
          g.nextObstacle = g.distance + Math.max(18, minGap) + Math.random() * 24;
        }
        if (g.distance >= g.nextPickup) {
          g.pickups.push({ x: g.distance + W / PPM, y: Math.random() < 0.5 ? 34 : 120, taken: false });
          g.nextPickup = g.distance + 28 + Math.random() * 30;
        }
        // collisions (in screen space)
        const rx0 = runnerX - HIT.back, rx1 = runnerX + HIT.front, ry1 = ground - g.y, ry0 = ry1 - HIT.top;
        for (const o of g.obstacles) {
          const ox = runnerX + (o.x - g.distance) * PPM;
          if (ox + o.w - 6 > rx0 && ox + 6 < rx1 && ground - o.h + 6 < ry1 && ground > ry0) { end(); break; }
        }
        for (const p of g.pickups) {
          if (p.taken) continue;
          const px = runnerX + (p.x - g.distance) * PPM, py = ground - p.y;
          if (Math.abs(px - runnerX) < 34 && Math.abs(py - (ry0 + 26)) < 44) { p.taken = true; g.stars++; }
        }
        g.obstacles = g.obstacles.filter((o) => o.x > g.distance - 10);
        g.pickups = g.pickups.filter((p) => p.x > g.distance - 10);
        hudTimer += dt;
        if (hudTimer > 0.1) { hudTimer = 0; setHud({ distance: Math.floor(g.distance), stars: g.stars }); }
      }

      draw(ctx, W, H, ground, runnerX, g);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FeaturePage overline="Game Arcade · Reindeer Stadium" title="Reindeer Racing" description="Press Space, ↑ or tap to jump. Dodge presents and snowmen, grab the stars, go the distance." tint="#C46A2F" back={{ to: '/village/games', label: 'Arcade' }} maxWidth={1100}
      aside={<Box sx={{ display: 'flex', gap: 1.5 }}><HeaderStat label="Your best" value={`${(stats?.best ?? 0).toLocaleString()} m`} /><HeaderStat label="Rewarded runs" value={stats?.rewardedRunsLeft ?? '–'} /></Box>}>
      {result?.newBest && <Confetti key={game.current.session} />}
      <Box
        onPointerDown={(e) => { if (phase === 'running') { e.preventDefault(); jump(); } }}
        sx={{ position: 'relative', borderRadius: '24px', overflow: 'hidden', border: '1px solid rgba(216,174,97,.2)', boxShadow: '0 30px 70px -30px rgba(0,0,0,.9)', touchAction: 'manipulation', userSelect: 'none' }}
      >
        <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: 'clamp(260px, 46vw, 440px)' }} aria-label="Reindeer racing game" />
        {/* HUD */}
        <Box sx={{ position: 'absolute', top: 14, left: 16, right: 16, display: 'flex', justifyContent: 'space-between', pointerEvents: 'none' }}>
          <Box sx={hudPill}><Flag size={15} /> {hud.distance.toLocaleString()} m</Box>
          <Box sx={hudPill}><Star size={15} fill={colors.gold} color={colors.gold} /> {hud.stars}</Box>
        </Box>
        <AnimatePresence>
          {phase !== 'running' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(6,12,30,.55)', backdropFilter: 'blur(3px)' }}>
              <Box sx={{ textAlign: 'center', px: 3 }}>
                {phase === 'over' ? (
                  <>
                    <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>{result?.newBest ? 'NEW PERSONAL BEST!' : 'OOPS, A SNOWY TUMBLE'}</Typography>
                    <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 44, md: 64 }, lineHeight: 1, color: colors.white }}>{hud.distance.toLocaleString()} m</Typography>
                    <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.8)' }}>{hud.stars} stars{result ? ` · +${result.points} Santa points` : ''}</Typography>
                  </>
                ) : (
                  <>
                    <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 48 }, color: colors.white }}>Ready, Rudolph?</Typography>
                    <Typography sx={{ color: 'rgba(245,235,214,.8)' }}>Space, ↑ or tap to jump.</Typography>
                  </>
                )}
                <Button variant="gold" size="large" onClick={start} startIcon={phase === 'over' ? <RotateCcw size={18} /> : <Flag size={18} />} sx={{ mt: 3, minHeight: 52, px: 4 }}>
                  {phase === 'over' ? 'Race again' : 'Start racing'}
                </Button>
              </Box>
            </motion.div>
          )}
        </AnimatePresence>
      </Box>
    </FeaturePage>
  );
}

const hudPill = { display: 'flex', alignItems: 'center', gap: 0.75, px: 1.5, py: 0.6, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: colors.white, background: 'rgba(16,27,53,.7)', border: '1px solid rgba(216,174,97,.3)', fontVariantNumeric: 'tabular-nums' } as const;

// ——— Drawing ———

const SKY_STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.5) % 1, y: ((i * 61.8) % 1) * 0.5, r: (i % 3) * 0.5 + 0.6 }));

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, ground: number, runnerX: number, g: { distance: number; y: number; t: number; obstacles: Obstacle[]; pickups: Pickup[]; running: boolean }) {
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#070D20'); sky.addColorStop(0.6, '#15244A'); sky.addColorStop(1, '#3A3C5E');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  for (const s of SKY_STARS) { ctx.globalAlpha = 0.4 + 0.4 * Math.sin(g.t * 2 + s.x * 20); ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // moon
  const mg = ctx.createRadialGradient(W * 0.82, H * 0.18, 0, W * 0.82, H * 0.18, 90);
  mg.addColorStop(0, 'rgba(255,244,214,.5)'); mg.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = mg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FFF8E6'; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.18, 26, 0, Math.PI * 2); ctx.fill();

  // parallax hills
  const hills = (offset: number, base: number, amp: number, color: string) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, ground);
    for (let x = 0; x <= W + 20; x += 20) ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin((x + offset) / 140)) - amp * 0.4 * Math.sin((x + offset) / 53));
    ctx.lineTo(W, ground); ctx.closePath(); ctx.fill();
  };
  hills(g.distance * PPM * 0.15, ground - 40, 70, '#22325A');
  hills(g.distance * PPM * 0.35 + 300, ground - 10, 40, '#8D9CBD');
  // pines on near hills
  ctx.fillStyle = '#16303B';
  const pineOff = (g.distance * PPM * 0.35) % 160;
  for (let x = -pineOff; x < W + 160; x += 160) {
    const px = x + 40, py = ground - 14;
    ctx.beginPath(); ctx.moveTo(px, py - 46); ctx.lineTo(px + 16, py); ctx.lineTo(px - 16, py); ctx.closePath(); ctx.fill();
  }

  // ground
  const gg = ctx.createLinearGradient(0, ground, 0, H);
  gg.addColorStop(0, '#EEF3FA'); gg.addColorStop(1, '#A9B8D2');
  ctx.fillStyle = gg; ctx.fillRect(0, ground, W, H - ground);
  ctx.strokeStyle = 'rgba(120,140,180,.35)'; ctx.lineWidth = 2;
  const off = (g.distance * PPM) % 60;
  for (let x = -off; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, ground + 18); ctx.lineTo(x + 24, ground + 18); ctx.stroke(); }

  // pickups (stars)
  for (const p of g.pickups) {
    if (p.taken) continue;
    const x = runnerX + (p.x - g.distance) * PPM, y = ground - p.y;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
    glow.addColorStop(0, 'rgba(255,215,120,.7)'); glow.addColorStop(1, 'rgba(255,215,120,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    star(ctx, x, y, 12, g.t * 2, '#F3D58C');
  }

  // obstacles
  for (const o of g.obstacles) {
    const x = runnerX + (o.x - g.distance) * PPM;
    if (o.kind === 'present') {
      ctx.fillStyle = o.color; roundRect(ctx, x, ground - o.h, o.w, o.h, 4); ctx.fill();
      ctx.fillStyle = '#F3D58C'; ctx.fillRect(x + o.w / 2 - 3, ground - o.h, 6, o.h); ctx.fillRect(x, ground - o.h * 0.6, o.w, 5);
      ctx.strokeStyle = '#F3D58C'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x + o.w / 2 - 6, ground - o.h - 5, 6, 4, -0.4, 0, Math.PI * 2); ctx.ellipse(x + o.w / 2 + 6, ground - o.h - 5, 6, 4, 0.4, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#F4F7FC';
      ctx.beginPath(); ctx.arc(x + 18, ground - 16, 17, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 18, ground - 41, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1C2338'; ctx.fillRect(x + 8, ground - 56, 20, 4); ctx.fillRect(x + 11, ground - 68, 14, 13);
      ctx.fillStyle = '#E07A2F'; ctx.beginPath(); ctx.moveTo(x + 18, ground - 41); ctx.lineTo(x + 29, ground - 39); ctx.lineTo(x + 18, ground - 37); ctx.fill();
      ctx.fillStyle = '#B93643'; ctx.fillRect(x + 7, ground - 31, 22, 4);
    }
  }

  // reindeer
  const bob = g.running && g.y === 0 ? Math.sin(g.t * 22) * 2 : 0;
  const bx = runnerX, by = ground - g.y - 30 + bob;
  const leg = g.running && g.y === 0 ? Math.sin(g.t * 22) * 0.6 : 0.35;
  ctx.strokeStyle = '#5A3A26'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const [lx, ph] of [[-16, 0], [-8, Math.PI], [12, Math.PI], [20, 0]] as const) {
    const a = Math.sin(ph) === 0 ? leg : -leg;
    ctx.beginPath(); ctx.moveTo(bx + lx, by + 8); ctx.lineTo(bx + lx + Math.sin(a) * 12, by + 28); ctx.stroke();
  }
  ctx.fillStyle = '#8B5A3C'; ctx.beginPath(); ctx.ellipse(bx, by, 28, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#E9D6BC'; ctx.beginPath(); ctx.ellipse(bx + 2, by + 6, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8B5A3C'; ctx.beginPath(); ctx.ellipse(bx + 26, by - 14, 6, 13, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(bx + 36, by - 24, 11, 9, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#D9C29B'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(bx + 32, by - 31); ctx.lineTo(bx + 26, by - 48); ctx.moveTo(bx + 28, by - 41); ctx.lineTo(bx + 19, by - 46); ctx.moveTo(bx + 38, by - 32); ctx.lineTo(bx + 42, by - 49); ctx.moveTo(bx + 41, by - 43); ctx.lineTo(bx + 49, by - 47); ctx.stroke();
  ctx.fillStyle = '#1C1410'; ctx.beginPath(); ctx.arc(bx + 39, by - 26, 2, 0, Math.PI * 2); ctx.fill();
  const nose = ctx.createRadialGradient(bx + 47, by - 21, 0, bx + 47, by - 21, 14);
  nose.addColorStop(0, 'rgba(255,80,90,.9)'); nose.addColorStop(1, 'rgba(255,80,90,0)');
  ctx.fillStyle = nose; ctx.beginPath(); ctx.arc(bx + 47, by - 21, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FF4D5A'; ctx.beginPath(); ctx.arc(bx + 47, by - 21, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#B93643'; ctx.fillRect(bx + 18, by - 12, 12, 5); // collar
  ctx.fillStyle = '#F3D58C'; ctx.beginPath(); ctx.arc(bx + 24, by - 5, 3.5, 0, Math.PI * 2); ctx.fill(); // bell
  // shadow
  ctx.fillStyle = 'rgba(40,50,80,.25)'; ctx.beginPath(); ctx.ellipse(bx, ground + 4, Math.max(10, 30 - g.y / 8), 5, 0, 0, Math.PI * 2); ctx.fill();
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const a = (i * Math.PI) / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
