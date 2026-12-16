import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Map as MapIcon, X } from 'lucide-react';
import {
  SAB, SAB_CHIMNEYS, SAB_CORRIDORS, SAB_ROOMS, SAB_STATIONS, sabMove, sabRoomAt, sabStation,
  type SabMe, type SabState, type SabStation, type SabTick,
} from '@loons-santa/shared';
import { getSocket } from '@/services/realtime';
import { useToast } from '@/context/ToastProvider';
import { fonts } from '@/theme/tokens';
import { sfx } from '../quest/fx';
import { SabNet, type SabInput, type SabLocal } from './net';
import { ElfSprite, StatueSprite, WorldMap } from './WorldMap';
import { MiniGame } from './MiniGames';

type Act = (event: string, extra?: object) => Promise<unknown>;
const HUD = { fontFamily: fonts.mono, letterSpacing: '.14em', textTransform: 'uppercase' as const };
const RED = '#FF4D5E';

interface Near {
  use: { kind: 'task' | 'fake' | 'fix' | 'bell'; station: SabStation } | null;
  report: boolean;
  freeze: string | null;
  chimney: boolean;
  room: string;
}
const EMPTY: Near = { use: null, report: false, freeze: null, chimney: false, room: '' };

export function SabPlay({ state, me, meId, act }: { state: SabState; me: SabMe | null; meId: string; act: Act }) {
  const toast = useToast();
  const playing = state.phase === 'play';
  const net = useMemo(() => new SabNet(), []);
  const input = useRef<SabInput>({ keys: new Set(), joy: { x: 0, y: 0 } });
  const local = useRef<SabLocal>({ x: 0, y: 0, left: false, moving: false, ready: false, lastSent: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const actorRefs = useRef(new Map<string, SVGGElement>());
  const statueRefs = useRef(new Map<string, SVGGElement>());
  const view = useRef({ vw: 36, vh: 20, ppu: 30 });
  const [ppu, setPpu] = useState(30);
  const [statues, setStatues] = useState<{ id: string; x: number; y: number }[]>([]);
  const [puffs, setPuffs] = useState<{ x: number; y: number; id: number }[]>([]);
  const [near, setNear] = useState<Near>(EMPTY);
  const [game, setGame] = useState<{ station: SabStation; fake: boolean } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [sabMenu, setSabMenu] = useState(false);
  const [now, setNow] = useState(Date.now());

  const meRef = useRef(me); meRef.current = me;
  const stateRef = useRef(state); stateRef.current = state;
  const gameRef = useRef(game); gameRef.current = game;
  const slotToId = useMemo(() => new Map(Object.entries(state.slots).map(([id, s]) => [s, id])), [state.slots]);
  const playersById = useMemo(() => new Map(state.players.map((p) => [p.id, p])), [state.players]);

  const run = (event: string, extra?: object) => act(event, extra).catch((e: Error) => { toast({ tone: 'error', title: e.message }); throw e; });

  // ——— Server ticks ———
  useEffect(() => {
    const s = getSocket();
    let lastStatues = '';
    const onTick = (t: SabTick) => {
      net.push(t);
      const mySlot = stateRef.current.slots[meId];
      const mine = net.cur?.actors.get(mySlot);
      const L = local.current;
      if (mine) {
        if (!L.ready) { L.x = mine.x; L.y = mine.y; L.ready = true; }
        else if (Math.hypot(mine.x - L.x, mine.y - L.y) > 4) { L.x = mine.x; L.y = mine.y; } // chimney, pounce or a correction
      }
      if (net.statueKey !== lastStatues) {
        lastStatues = net.statueKey;
        const sl = [...(net.cur?.statues ?? new Map())].map(([slot, p]) => ({ id: slotToIdRef.current.get(slot) ?? String(slot), ...p }));
        setStatues(sl);
      }
      if (t.puff) { const id = Date.now(); setPuffs((p) => [...p.slice(-3), { x: t.puff![0] / 10, y: t.puff![1] / 10, id }]); setTimeout(() => setPuffs((p) => p.filter((x) => x.id !== id)), 1200); }
    };
    s.on('sab:tick', onTick);
    return () => { s.off('sab:tick', onTick); };
  }, [net, meId]);
  const slotToIdRef = useRef(slotToId); slotToIdRef.current = slotToId;

  // ——— Size: world units per pixel ———
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      const units = w < 600 ? 30 : 54;
      const p = w / units;
      view.current = { vw: units, vh: h / p, ppu: p };
      setPpu(p);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ——— Keyboard ———
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA';
    const down = (e: KeyboardEvent) => {
      if (typing(e) || gameRef.current) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { e.preventDefault(); input.current.keys.add(k); }
      if (k === 'e') useAction();
      if (k === 'r') reportAction();
      if (k === 'q') freezeAction();
      if (k === 'v') chimneyAction();
      if (k === 'm' || k === 'tab') { e.preventDefault(); setMapOpen((o) => !o); }
    };
    const up = (e: KeyboardEvent) => input.current.keys.delete(e.key.toLowerCase());
    const blur = () => input.current.keys.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  });

  // ——— The frame loop: move, camera, actors, fog culling ———
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const s = getSocket();
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const L = local.current, I = input.current, m = meRef.current, st = stateRef.current;
      const ghost = !!m?.ghost;
      if (L.ready && st.phase === 'play' && !gameRef.current) {
        const k = I.keys;
        let vx = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0) + I.joy.x;
        let vy = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') || k.has('w') ? 1 : 0) + I.joy.y;
        const mag = Math.hypot(vx, vy);
        if (mag > 1) { vx /= mag; vy /= mag; }
        if (mag > 0.08) {
          const sp = ghost ? SAB.ghostSpeed : SAB.speed;
          const nx = L.x + vx * sp * dt, ny = L.y + vy * sp * dt;
          if (ghost) { L.x = Math.max(1, Math.min(SAB.w - 1, nx)); L.y = Math.max(1, Math.min(SAB.h - 1, ny)); }
          else [L.x, L.y] = sabMove(L.x, L.y, nx, ny);
          if (vx < -0.1) L.left = true; else if (vx > 0.1) L.left = false;
          L.moving = true;
        } else L.moving = false;
        if (t - L.lastSent > SAB.tickMs) { s.emit('sab:move', { code: st.code, x: +L.x.toFixed(2), y: +L.y.toFixed(2), l: L.left }); L.lastSent = t; }
      }
      // camera
      const { vw, vh } = view.current;
      const cx = L.ready ? L.x : 60, cy = L.ready ? L.y - 1.2 : 42;
      svgRef.current?.setAttribute('viewBox', `${(cx - vw / 2).toFixed(2)} ${(cy - vh / 2).toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`);
      // actors
      const vision = visionOf(m, st);
      const a = net.alpha(t);
      for (const [id, el] of actorRefs.current) {
        const slot = st.slots[id];
        const snap = id === meId && L.ready ? { x: L.x, y: L.y, left: L.left, moving: L.moving, ghost } : net.actor(slot, a);
        if (!snap) { el.style.display = 'none'; continue; }
        const visible = id === meId || ghost || (!snap.ghost && Math.hypot(snap.x - cx, snap.y - cy - 1.2) <= vision + 0.5);
        el.style.display = visible ? '' : 'none';
        if (!visible) continue;
        const bob = snap.moving ? Math.abs(Math.sin(t / 110)) * 0.28 : 0;
        el.setAttribute('transform', `translate(${snap.x.toFixed(2)} ${(snap.y - bob).toFixed(2)})`);
        const body = el.firstElementChild as SVGGElement | null;
        body?.setAttribute('transform', snap.left ? 'scale(-1 1)' : '');
        const [normal, ghostG] = body ? [body.children[0] as SVGGElement, body.children[1] as SVGGElement] : [];
        if (normal && ghostG) { normal.style.display = snap.ghost ? 'none' : ''; ghostG.style.display = snap.ghost ? '' : 'none'; }
      }
      for (const [, el] of statueRefs.current) {
        const x = Number(el.dataset.x), y = Number(el.dataset.y);
        el.style.display = ghost || Math.hypot(x - cx, y - cy - 1.2) <= vision + 1 ? '' : 'none';
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [net, meId]);

  // ——— What's nearby (drives the action buttons) ———
  useEffect(() => {
    const iv = setInterval(() => {
      setNow(Date.now());
      const L = local.current, m = meRef.current, st = stateRef.current;
      if (!L.ready || !m) return;
      const alive = !m.ghost;
      const d = (x: number, y: number) => Math.hypot(x - L.x, y - L.y);
      let use: Near['use'] = null;
      if (alive && st.sabotage?.kind === 'lights') { const f = sabStation('fuse')!; if (d(f.x, f.y) <= SAB.useRange) use = { kind: 'fix', station: f }; }
      if (alive && st.sabotage?.kind === 'boiler') for (const v of ['valveA', 'valveB']) { const s = sabStation(v)!; if (!st.sabotage.fixed.includes(v) && d(s.x, s.y) <= SAB.useRange) use = { kind: 'fix', station: s }; }
      if (!use) {
        const t = m.tasks.filter((x) => !x.done).map((x) => sabStation(x.station)!).find((s) => d(s.x, s.y) <= SAB.useRange);
        if (t && (m.role === 'elf' || alive)) use = { kind: m.role === 'elf' ? 'task' : 'fake', station: t };
      }
      if (!use && alive) { const b = sabStation('bell')!; if (d(b.x, b.y) <= SAB.useRange) use = { kind: 'bell', station: b }; }
      const report = alive && [...(net.cur?.statues.values() ?? [])].some((s) => d(s.x, s.y) <= SAB.reportRange);
      let freeze: string | null = null;
      if (alive && m.role === 'saboteur') {
        let best: number = SAB.freezeRange;
        for (const [slot, s] of net.cur?.actors ?? []) {
          const id = slotToIdRef.current.get(slot);
          if (!id || id === meId || s.ghost || m.partners.includes(id)) continue;
          const dist = d(s.x, s.y);
          if (dist <= best) { best = dist; freeze = id; }
        }
      }
      const chimney = alive && m.role === 'saboteur' && SAB_CHIMNEYS.some((c) => d(c.x, c.y) <= SAB.chimneyRange);
      const room = sabRoomAt(L.x, L.y)?.name ?? 'Corridor';
      setNear((prev) => {
        const next = { use, report, freeze, chimney, room };
        return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
      });
    }, 150);
    return () => clearInterval(iv);
  }, [net, meId]);

  // ——— Actions ———
  const nearRef = useRef(near); nearRef.current = near;
  function useAction() {
    const u = nearRef.current.use;
    if (!u || stateRef.current.phase !== 'play') return;
    if (u.kind === 'bell') { sfx.bell(0); run('sab:emergency').catch(() => {}); return; }
    if (u.kind === 'fix') { sfx.clunk(); run('sab:fix', { station: u.station.id }).then(() => sfx.match()).catch(() => {}); return; }
    input.current.keys.clear();
    setGame({ station: u.station, fake: u.kind === 'fake' });
  }
  function reportAction() { if (nearRef.current.report) { sfx.alarm(); run('sab:report').catch(() => {}); } }
  function freezeAction() {
    const target = nearRef.current.freeze;
    const m = meRef.current;
    if (!target || !m || Date.now() < m.freezeReadyAt) return;
    sfx.freeze();
    run('sab:freeze', { target }).catch(() => {});
  }
  function chimneyAction() { if (nearRef.current.chimney) { sfx.whoosh(); run('sab:chimney').catch(() => {}); } }

  const m = me;
  const tasksPct = state.tasksTotal ? state.tasksDone / state.tasksTotal : 0;
  const vision = visionOf(m, state);
  const freezeLeft = m ? Math.max(0, Math.ceil((m.freezeReadyAt - now) / 1000)) : 0;
  const sabLeft = m ? Math.max(0, Math.ceil((m.sabotageReadyAt - now) / 1000)) : 0;
  const boilerLeft = state.sabotage?.kind === 'boiler' && state.sabotage.endsAt ? Math.max(0, Math.ceil((state.sabotage.endsAt - now) / 1000)) : 0;
  const others = state.players.filter((p) => state.slots[p.id] != null);

  return (
    <Box ref={wrapRef} sx={{ position: 'relative', width: '100%', aspectRatio: { xs: '3 / 4', sm: '16 / 10', lg: '16 / 9' }, maxHeight: '78vh', borderRadius: { xs: '16px', md: '24px' }, overflow: 'hidden', background: '#050816', border: '2px solid rgba(216,174,97,.35)', userSelect: 'none', touchAction: 'none' }}>
      <svg ref={svgRef} viewBox="40 30 34 20" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <WorldMap />
        {/* my undone jobs glow */}
        {m?.tasks.filter((t) => !t.done).map((t) => {
          const s = sabStation(t.station)!;
          return (
            <g key={t.station} transform={`translate(${s.x} ${s.y})`} pointerEvents="none">
              <motion.circle r={2.2} fill="none" stroke="#FFD27A" strokeWidth={0.25} animate={{ r: [1.8, 2.8, 1.8], opacity: [0.9, 0.3, 0.9] }} transition={{ duration: 1.6, repeat: Infinity }} />
              <motion.text y={-2} textAnchor="middle" fontSize={1.6} fontWeight={900} fill="#FFD27A" animate={{ y: [-2, -2.6, -2] }} transition={{ duration: 1, repeat: Infinity }}>!</motion.text>
            </g>
          );
        })}
        {/* sabotage fix points */}
        {state.sabotage && (state.sabotage.kind === 'lights' ? ['fuse'] : ['valveA', 'valveB'].filter((v) => !state.sabotage!.fixed.includes(v))).map((id) => {
          const s = sabStation(id)!;
          return <motion.circle key={id} cx={s.x} cy={s.y} r={2.4} fill="none" stroke={RED} strokeWidth={0.35} animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 0.7, repeat: Infinity }} />;
        })}
        {/* statues */}
        {statues.map((s) => (
          <g key={s.id} ref={(el) => { if (el) statueRefs.current.set(s.id, el); else statueRefs.current.delete(s.id); }} data-x={s.x} data-y={s.y} transform={`translate(${s.x} ${s.y})`}>
            <StatueSprite color={playersById.get(s.id)?.avatarColor ?? '#3FAE7A'} />
          </g>
        ))}
        {/* actors (positions are set every frame) */}
        {others.map((p) => {
          const partner = m?.partners.includes(p.id);
          return (
            <g key={p.id} ref={(el) => { if (el) actorRefs.current.set(p.id, el); else actorRefs.current.delete(p.id); }} style={{ display: 'none' }}>
              <g>
                <g><ElfSprite color={p.avatarColor || '#3FAE7A'} /></g>
                <g style={{ display: 'none' }}><ElfSprite color={p.avatarColor || '#3FAE7A'} ghost /></g>
              </g>
              <text y={-5} textAnchor="middle" fontSize={0.95} fontWeight={800} fill={partner ? RED : p.id === meId ? '#FFD27A' : '#fff'} stroke="#000" strokeWidth={0.18} paintOrder="stroke" fontFamily="Inter, sans-serif">{p.id === meId ? 'You' : p.name.split(' ')[0]}{partner ? ' 😈' : ''}</text>
            </g>
          );
        })}
        {puffs.map((p) => (
          <motion.circle key={p.id} cx={p.x} cy={p.y - 1} fill="#555" initial={{ r: 0.5, opacity: 0.9 }} animate={{ r: 4, opacity: 0, cy: p.y - 4 }} transition={{ duration: 1.1 }} />
        ))}
      </svg>

      {/* fog of war */}
      {!m?.ghost && (
        <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', transition: 'background .6s',
          background: `radial-gradient(circle at 50% calc(50% + ${1.2 * ppu}px), transparent ${vision * ppu * 0.7}px, rgba(3,5,15,.96) ${vision * ppu}px)` }} />
      )}
      {state.sabotage?.kind === 'lights' && m?.role === 'elf' && <motion.div animate={{ opacity: [0, 0.15, 0, 0.08, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ position: 'absolute', inset: 0, background: '#fff', pointerEvents: 'none' }} />}
      {m?.ghost && <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 120px rgba(191,233,255,.45)' }} />}

      {/* top: task bar + sabotage alert + room */}
      <Box sx={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', width: { xs: '62%', md: 420 }, textAlign: 'center', pointerEvents: 'none' }}>
        <Box sx={{ height: 18, borderRadius: 99, background: 'rgba(5,8,22,.8)', border: '1px solid rgba(255,255,255,.25)', overflow: 'hidden', position: 'relative' }}>
          <motion.div animate={{ width: `${tasksPct * 100}%` }} style={{ height: '100%', background: 'linear-gradient(90deg, #3FD48A, #86EFAC)' }} />
          <Typography sx={{ position: 'absolute', inset: 0, fontSize: 11, fontWeight: 800, lineHeight: '18px', color: '#fff', textShadow: '0 1px 2px #000' }}>WORKSHOP JOBS {state.tasksDone}/{state.tasksTotal}</Typography>
        </Box>
        <AnimatePresence>
          {state.sabotage && (
            <motion.div initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: [1, 0.6, 1] }} exit={{ opacity: 0 }} transition={{ opacity: { duration: 1, repeat: Infinity } }}>
              <Box sx={{ mt: 0.75, px: 1.5, py: 0.6, borderRadius: '10px', background: 'rgba(160,20,40,.88)', border: `1px solid ${RED}`, fontFamily: fonts.ui, fontWeight: 800, fontSize: { xs: 11, md: 13 }, color: '#fff' }}>
                {state.sabotage.kind === 'lights' ? '💡 LIGHTS OUT! Fix the fuse box in Storage' : `❄️ BOILER FREEZING! ${boilerLeft}s · turn both valves (Boiler Room + Kitchen) ${state.sabotage.fixed.length}/2`}
              </Box>
            </motion.div>
          )}
        </AnimatePresence>
        <Typography sx={{ mt: 0.5, ...HUD, fontSize: 10.5, color: 'rgba(255,255,255,.7)', textShadow: '0 1px 3px #000' }}>{near.room}</Typography>
      </Box>

      {/* top-left: role + jobs */}
      {m && <TaskPanel me={m} />}

      {/* top-right: map */}
      <ButtonBase onClick={() => setMapOpen(true)} aria-label="Open map" sx={{ position: 'absolute', top: 10, right: 10, width: 46, height: 46, borderRadius: '14px', background: 'rgba(5,8,22,.8)', border: '1px solid rgba(255,255,255,.25)' }}><MapIcon size={22} /></ButtonBase>

      {/* actions */}
      {playing && m && (
        <Box sx={{ position: 'absolute', right: { xs: 8, md: 16 }, bottom: { xs: 8, md: 16 }, display: 'flex', gap: { xs: 0.75, md: 1.25 }, alignItems: 'flex-end' }}>
          {m.role === 'saboteur' && !m.ghost && (
            <Box sx={{ position: 'relative' }}>
              <ActionBtn icon="💥" label={sabLeft ? `${sabLeft}s` : 'Sabotage'} hot={!sabLeft && !state.sabotage} disabled={!!sabLeft || !!state.sabotage} onClick={() => setSabMenu((o) => !o)} color="#B93643" />
              <AnimatePresence>
                {sabMenu && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ position: 'absolute', bottom: '110%', right: 0, display: 'grid', gap: 6, minWidth: 190 }}>
                    {([['lights', '💡 Lights out'], ['boiler', '❄️ Freeze the boiler']] as const).map(([k, l]) => (
                      <ButtonBase key={k} onClick={() => { setSabMenu(false); sfx.alarm(); run('sab:sabotage', { kind: k }).catch(() => {}); }} sx={{ justifyContent: 'flex-start', px: 1.5, py: 1, borderRadius: '12px', background: 'rgba(60,10,20,.95)', border: `1px solid ${RED}`, fontWeight: 800, color: '#fff' }}>{l}</ButtonBase>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </Box>
          )}
          {m.role === 'saboteur' && !m.ghost && near.chimney && <ActionBtn icon="🧱" label="Chimney (V)" hot onClick={chimneyAction} color="#8A3A2A" />}
          {m.role === 'saboteur' && !m.ghost && <ActionBtn icon="🥶" label={freezeLeft ? `${freezeLeft}s` : 'Freeze (Q)'} hot={!!near.freeze && !freezeLeft} disabled={!near.freeze || !!freezeLeft} onClick={freezeAction} color="#2F6FB8" />}
          {!m.ghost && <ActionBtn icon="📣" label="Report (R)" hot={near.report} disabled={!near.report} onClick={reportAction} color="#B93643" />}
          <ActionBtn icon={near.use?.station.icon ?? '✋'} label={near.use ? (near.use.kind === 'bell' ? `Ring bell${m.emergencyLeft ? '' : ' (used)'}` : near.use.kind === 'fix' ? 'Fix it!' : 'Use (E)') : 'Use (E)'} hot={!!near.use} disabled={!near.use} onClick={useAction} color="#3F8A5A" big />
        </Box>
      )}

      {/* joystick for touch screens */}
      {playing && <Joystick input={input.current} />}

      {/* the role ribbon for ghosts */}
      {m?.ghost && playing && (
        <Box sx={{ position: 'absolute', bottom: { xs: 150, md: 16 }, left: '50%', transform: 'translateX(-50%)', px: 2, py: 0.75, borderRadius: 99, background: 'rgba(191,233,255,.18)', border: '1px solid rgba(191,233,255,.5)', color: '#EAF4FF', fontWeight: 700, fontSize: 13, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
          👻 You’re a snow ghost. {m.role === 'elf' ? 'Keep doing your jobs to help the elves!' : 'Watch the chaos unfold…'}
        </Box>
      )}

      <AnimatePresence>
        {game && (
          <MiniGame key={game.station.id} station={game.station} fake={game.fake} onClose={() => setGame(null)}
            onDone={() => { const st = game.station; setGame(null); if (!game.fake) run('sab:task', { station: st.id }).catch(() => {}); }} />
        )}
      </AnimatePresence>
      <AnimatePresence>{mapOpen && <MiniMap me={m} state={state} local={local.current} onClose={() => setMapOpen(false)} />}</AnimatePresence>
    </Box>
  );
}

function visionOf(m: SabMe | null, st: SabState) {
  if (!m || m.ghost) return 999;
  if (m.role === 'saboteur') return SAB.sabVision;
  return st.sabotage?.kind === 'lights' ? SAB.lightsVision : SAB.vision;
}

function ActionBtn({ icon, label, onClick, disabled, hot, color, big }: { icon: string; label: string; onClick: () => void; disabled?: boolean; hot?: boolean; color: string; big?: boolean }) {
  const size = big ? { xs: 76, md: 96 } : { xs: 62, md: 78 };
  return (
    <ButtonBase onClick={onClick} disabled={disabled} sx={{ flexDirection: 'column', width: size, height: size, borderRadius: '50%', background: disabled ? 'rgba(20,20,30,.7)' : `radial-gradient(circle at 40% 35%, ${color}, #0A0A14)`, border: `3px solid ${hot ? '#FFD27A' : 'rgba(255,255,255,.25)'}`, boxShadow: hot ? `0 0 26px ${color}` : 'none', opacity: disabled ? 0.55 : 1, transition: 'all .15s', '&:active': { transform: 'scale(.92)' } }}>
      <Box sx={{ fontSize: big ? { xs: 28, md: 36 } : { xs: 22, md: 28 }, lineHeight: 1 }}>{icon}</Box>
      <Typography sx={{ mt: 0.25, fontSize: { xs: 9, md: 10.5 }, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '.04em', lineHeight: 1.1, px: 0.5 }}>{label}</Typography>
    </ButtonBase>
  );
}

function TaskPanel({ me }: { me: SabMe }) {
  const [open, setOpen] = useState(true);
  const sab = me.role === 'saboteur';
  return (
    <Box sx={{ position: 'absolute', top: 10, left: 10, maxWidth: { xs: 170, md: 250 }, borderRadius: '14px', background: 'rgba(5,8,22,.82)', border: `1px solid ${sab ? `${RED}88` : 'rgba(134,239,172,.45)'}`, overflow: 'hidden' }}>
      <ButtonBase onClick={() => setOpen((o) => !o)} sx={{ width: '100%', justifyContent: 'flex-start', px: 1.25, py: 0.75, gap: 0.75 }}>
        <Typography sx={{ ...HUD, fontSize: 10, color: sab ? '#FF9AA5' : '#86EFAC' }}>{sab ? '😈 Saboteur · fake jobs' : me.ghost ? '👻 Ghost elf · jobs' : '🧝 Elf · your jobs'}</Typography>
      </ButtonBase>
      {open && (
        <Box sx={{ px: 1.25, pb: 1, display: 'grid', gap: 0.35 }}>
          {sab && <Typography sx={{ fontSize: 11.5, color: '#FF9AA5', mb: 0.25 }}>Freeze elves, sabotage, and blend in. Your jobs don’t count.</Typography>}
          {me.tasks.map((t) => {
            const s = sabStation(t.station)!;
            const room = SAB_ROOMS.find((r) => r.id === s.room)?.name ?? '';
            return (
              <Typography key={t.station} sx={{ fontSize: { xs: 11, md: 12.5 }, color: t.done ? '#86EFAC' : '#fff', textDecoration: t.done ? 'line-through' : 'none', opacity: t.done ? 0.7 : 1, lineHeight: 1.3 }}>
                {t.done ? '✓' : s.icon} {s.label} <span style={{ opacity: 0.55 }}>· {room}</span>
              </Typography>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

function Joystick({ input }: { input: SabInput }) {
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
  const base = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    input.joy = { x, y };
    setKnob({ x, y });
  };
  const stop = () => { input.joy = { x: 0, y: 0 }; setKnob(null); };
  return (
    <Box ref={base} onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => knob && move(e)} onPointerUp={stop} onPointerCancel={stop}
      sx={{ display: { xs: 'block', md: 'none' }, '@media (pointer: coarse)': { display: 'block' }, position: 'absolute', left: 14, bottom: 14, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,.08)', border: '2px solid rgba(255,255,255,.25)', touchAction: 'none' }}>
      <Box sx={{ position: 'absolute', left: '50%', top: '50%', width: 52, height: 52, borderRadius: '50%', background: 'rgba(255,210,122,.6)', border: '2px solid #FFD27A', transform: `translate(calc(-50% + ${(knob?.x ?? 0) * 34}px), calc(-50% + ${(knob?.y ?? 0) * 34}px))` }} />
    </Box>
  );
}

function MiniMap({ me, state, local, onClose }: { me: SabMe | null; state: SabState; local: SabLocal; onClose: () => void }) {
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((x) => x + 1), 200); return () => clearInterval(t); }, []);
  const mine = new Set(me?.tasks.filter((t) => !t.done).map((t) => t.station));
  const fixes = state.sabotage ? (state.sabotage.kind === 'lights' ? ['fuse'] : ['valveA', 'valveB'].filter((v) => !state.sabotage!.fixed.includes(v))) : [];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 25, display: 'grid', placeItems: 'center', background: 'rgba(3,6,18,.8)' }}>
      <Box onClick={(e) => e.stopPropagation()} sx={{ position: 'relative', width: '92%', maxWidth: 900, p: 1.5, borderRadius: '20px', background: '#0E1A3A', border: '2px solid rgba(216,174,97,.5)' }}>
        <ButtonBase onClick={onClose} aria-label="Close map" sx={{ position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: '50%', background: 'rgba(255,255,255,.1)', zIndex: 1 }}><X size={18} /></ButtonBase>
        <svg viewBox="-2 -2 124 84" style={{ width: '100%', display: 'block' }}>
          {SAB_CORRIDORS.map((q, i) => <rect key={i} x={q.x} y={q.y} width={q.w} height={q.h} fill="#5A3428" />)}
          {SAB_ROOMS.map((q) => (
            <g key={q.id}>
              <rect x={q.x} y={q.y} width={q.w} height={q.h} rx={1} fill={q.floor} stroke={q.accent} strokeWidth={0.4} />
              <text x={q.x + q.w / 2} y={q.y + q.h / 2 + 1} textAnchor="middle" fontSize={2.4} fontWeight={800} fill="#fff" opacity={0.85} fontFamily="Inter, sans-serif">{q.name}</text>
            </g>
          ))}
          {SAB_STATIONS.filter((s) => mine.has(s.id)).map((s) => <motion.circle key={s.id} cx={s.x} cy={s.y} r={1.3} fill="#FFD27A" animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 1.2, repeat: Infinity }} />)}
          {fixes.map((id) => { const s = sabStation(id)!; return <motion.circle key={id} cx={s.x} cy={s.y} r={2} fill={RED} animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 0.6, repeat: Infinity }} />; })}
          {me?.role === 'saboteur' && SAB_CHIMNEYS.map((c) => <rect key={c.id} x={c.x - 0.8} y={c.y - 0.8} width={1.6} height={1.6} fill="#8A3A2A" />)}
          <circle cx={local.x} cy={local.y} r={1.5} fill="#5EEAD4" stroke="#fff" strokeWidth={0.4} />
          <text x={local.x} y={local.y - 2.2} textAnchor="middle" fontSize={2} fontWeight={900} fill="#5EEAD4" fontFamily="Inter, sans-serif">YOU</text>
        </svg>
        <Typography sx={{ mt: 0.5, fontSize: 12.5, color: 'rgba(255,255,255,.65)', textAlign: 'center' }}>🟡 your jobs {fixes.length ? '· 🔴 fix the sabotage here!' : ''} {me?.role === 'saboteur' ? '· 🧱 chimneys' : ''} · press M to toggle</Typography>
      </Box>
    </motion.div>
  );
}
