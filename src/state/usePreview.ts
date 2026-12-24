import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';
import type { Evaluation, GameMove } from '../core/types';
import { branch, type Nav, walk } from '../core/variation';

/** Long enough to take in each move. */
const PACE = 1000;

interface Preview {
  title: string;
  /** Where the board was, to go back to. */
  home: Nav;
  /** How far into the line it begins, when it carries on from moves being tried. */
  start: number;
  evaluation?: Evaluation;
  paused: boolean;
}

/** Plays one of the engine's lines out on the board. Any other way of moving should `clear` it. */
export function usePreview(nav: Nav, setNav: Dispatch<SetStateAction<Nav>>) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const ended = nav.at >= nav.line.length;
  const playing = !!preview && !preview.paused && !ended;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setNav((n) => walk(n, n.at + 1)), PACE);
    return () => clearTimeout(timer);
  }, [playing, nav.at, setNav]);

  const pause = (paused: boolean) => setPreview((p) => p && { ...p, paused });
  /** Moves within the line, and stays there. */
  const seek = (at: number) => {
    if (!preview) return;
    pause(true);
    setNav((n) => walk(n, Math.max(preview.start, at)));
  };
  return {
    preview: preview && { ...preview, playing, ended },
    /** Shows `moves` from the board's position, or from before its last move if they replace that. */
    show: (title: string, moves: GameMove[], replaces: GameMove | null, evaluation?: Evaluation) => {
      const next = branch(nav, moves, replaces);
      setPreview({ title, home: nav, start: next.at, evaluation, paused: false });
      setNav(next);
    },
    toggle: () => {
      if (ended && preview) setNav((n) => walk(n, preview.start));
      pause(playing);
    },
    seek,
    clear: () => setPreview(null),
    close: () => {
      if (preview) setNav({ ...preview.home, slide: null });
      setPreview(null);
    },
  };
}
