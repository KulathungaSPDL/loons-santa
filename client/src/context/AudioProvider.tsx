import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { audioEngine } from '@/services/audioEngine';

interface AudioState {
  soundOn: boolean;
  musicOn: boolean;
  toggleSound: () => void;
  toggleMusic: () => void;
  play: (kind: 'hover' | 'click' | 'enter' | 'magic') => void;
}

const AudioCtx = createContext<AudioState | null>(null);

export function AudioProvider({ children }: { children: ReactNode }) {
  const [soundOn, setSoundOn] = useState(false);
  const [musicOn, setMusicOn] = useState(false);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      void audioEngine.setSfx(next).then(() => next && audioEngine.play('click'));
      return next;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicOn((prev) => {
      void audioEngine.setMusic(!prev);
      return !prev;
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
