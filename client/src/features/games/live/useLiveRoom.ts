import { useCallback, useEffect, useRef, useState } from 'react';
import type { ImposterSecret, LiveState, QuestBoard, SabMe, TriviaResult, TugTick } from '@loons-santa/shared';
import { getSocket, request } from '@/services/realtime';

export interface FloatingReaction { id: number; emoji: string; name: string; team: number | null; x: number }

/** Joins a live room and keeps its state, rope ticks, private results and reactions in sync. */
export function useLiveRoom(code: string) {
  const connected = useLiveConnected();
  const [state, setState] = useState<LiveState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [tick, setTick] = useState<TugTick | null>(null);
  const [result, setResult] = useState<TriviaResult | null>(null);
  const [board, setBoard] = useState<QuestBoard | null>(null);
  const [secret, setSecret] = useState<ImposterSecret | null>(null);
  const [sabMe, setSabMe] = useState<SabMe | null>(null);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    const s = getSocket();
    let alive = true;
    const join = () => request<{ state: LiveState }>('live:join', { code }).then((r) => alive && (setState(r.state), setError(null))).catch((e) => alive && setError(e.message));
    const onState = (st: LiveState) => { if (st.code === code) { setState(st); if (st.game === 'trivia' && st.phase === 'question') setResult(null); } };
    const onTick = (t: TugTick) => setTick(t);
    const onResult = (r: TriviaResult) => setResult(r);
    const onBoard = (b: QuestBoard) => setBoard(b);
    const onSecret = (x: ImposterSecret) => setSecret(x);
    const onSabMe = (x: SabMe) => setSabMe(x);
    const onClosed = (p: { reason: string }) => setClosed(p.reason);
    const onReact = (r: Omit<FloatingReaction, 'id' | 'x'>) => {
      const id = nextId.current++;
      setReactions((xs) => [...xs.slice(-24), { ...r, id, x: 6 + Math.random() * 88 }]);
      setTimeout(() => setReactions((xs) => xs.filter((x) => x.id !== id)), 3200);
    };
    s.on('live:state', onState);
    s.on('tug:tick', onTick);
    s.on('trivia:result', onResult);
    s.on('quest:board', onBoard);
    s.on('imposter:secret', onSecret);
    s.on('sab:me', onSabMe);
    s.on('live:closed', onClosed);
    s.on('live:react', onReact);
    s.on('connect', join); // re-join after a dropped connection
    if (s.connected) join();
    return () => {
      alive = false;
      s.off('live:state', onState); s.off('tug:tick', onTick); s.off('trivia:result', onResult); s.off('quest:board', onBoard); s.off('imposter:secret', onSecret); s.off('sab:me', onSabMe);
      s.off('live:closed', onClosed); s.off('live:react', onReact); s.off('connect', join);
    };
  }, [code]);

  const act = useCallback((event: string, extra?: object) => request(event, { code, ...extra }), [code]);
  const pull = useCallback((n: number) => getSocket().emit('tug:pull', { code, n }), [code]);
  const react = useCallback((emoji: string) => getSocket().emit('live:react', { code, emoji }), [code]);

  return { connected, state, error, closed, tick, result, board, secret, sabMe, reactions, act, pull, react };
}

/** Whether the live-games server is connected. A sleeping free server takes up to a minute to wake. */
export function useLiveConnected() {
  const [connected, setConnected] = useState(() => getSocket().connected);
  useEffect(() => {
    const s = getSocket();
    const on = () => setConnected(true);
    const off = () => setConnected(false);
    s.on('connect', on);
    s.on('disconnect', off);
    setConnected(s.connected);
    return () => { s.off('connect', on); s.off('disconnect', off); };
  }, []);
  return connected;
}

/** Milliseconds until `at`, refreshed several times a second. */
export function useTimeLeft(at: number | undefined) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!at) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [at]);
  return at ? Math.max(0, at - now) : 0;
}
