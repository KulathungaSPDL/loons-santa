import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { audioEngine } from '@/services/audioEngine';

interface AudioState {
  soundOn: boolean;
  musicOn: boolean;
  toggleSound: () => void;
  toggleMusic: () => void;
  play: (kind: 'hover' | 'click' | 'enter' | 'magic') => void;
}

const AudioCtx = createContext<AudioState | null>(null);
const MUSIC_KEY = 'ls-music';
const GESTURES = ['pointerdown', 'keydown', 'touchstart'] as const;

const storedMusic = () => {
  try { return localStorage.getItem(MUSIC_KEY) !== 'off'; } catch { return true; }
};

export function AudioProvider({ children }: { children: ReactNode }) {
  const [soundOn, setSoundOn] = useState(false);
  // Christmas music is on by default; a visitor who pauses it stays paused on later visits.
  const [musicOn, setMusicOn] = useState(storedMusic);
  const musicRef = useRef(musicOn);
  musicRef.current = musicOn;

  // Browsers only allow sound after the first click/tap/key press, so start the music then.
  useEffect(() => {
    if (!musicRef.current) return;
    const stop = () => GESTURES.forEach((g) => window.removeEventListener(g, start, true));
    function start() {
      stop();
      if (musicRef.current) void audioEngine.setMusic(true);
    }
    GESTURES.forEach((g) => window.addEventListener(g, start, true));
    return stop;
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      void audioEngine.setSfx(next).then(() => next && audioEngine.play('click'));
      return next;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicOn((prev) => {
      const next = !prev;
      try { localStorage.setItem(MUSIC_KEY, next ? 'on' : 'off'); } catch { /* private mode */ }
      void audioEngine.setMusic(next);
      return next;
    });
  }, []);

  const play = useCallback((kind: 'hover' | 'click' | 'enter' | 'magic') => audioEngine.play(kind), []);

  const value = useMemo(() => ({ soundOn, musicOn, toggleSound, toggleMusic, play }), [soundOn, musicOn, toggleSound, toggleMusic, play]);
  return <AudioCtx.Provider value={value}>{children}</AudioCtx.Provider>;
}

export function useAudio() {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error('useAudio must be used inside <AudioProvider>');
  return ctx;
}
