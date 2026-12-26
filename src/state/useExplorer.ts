import { useEffect, useMemo, useState } from 'react';
import type { Game, GameMove, Line } from '../core/types';
import { branch, jump, legalMoves, lineMoves, makeMove, type Nav, play, START, step, walk } from '../core/variation';

/** How long each move of an engine line stays on the board. */
const PACE = 1000;

interface Preview {
  title: string;
  line: Line;
  /** Where the user was, to go back to. */
  home: Nav;
  /** How far into the moves on the board the line begins. */
  start: number;
  paused: boolean;
}

export type Explorer = ReturnType<typeof useExplorer>;

/**
 * Everything about moving around a game: stepping through it, trying other moves, and watching the
 * engine's lines play out. A game with no moves is one position, where every move is being tried.
 */
export function useExplorer(game: Game, startPly = 0) {
  const [board, setBoard] = useState<Nav>({ ...START, ply: startPly });
  const [preview, setPreview] = useState<Preview | null>(null);
  const { ply, at, line } = board;
  const last = game.moves.length;

  const ended = at === line.length;
  const playing = !!preview && !preview.paused && !ended;
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setBoard((b) => walk(b, b.at + 1)), PACE);
    return () => clearTimeout(timer);
  }, [playing, at]);

  const moveTo = (n: Nav): GameMove | undefined => (n.at ? n.line[n.at - 1] : game.moves[n.ply - 1]);
  const move = moveTo(board);
  const fen = move ? move.after : game.startFen;
  const legal = useMemo(() => legalMoves(fen), [fen]);

  /** Moves from where the user was, ending any preview. */
  const go = (next: (from: Nav) => Nav) => {
    setPreview(null);
    setBoard((b) => next(preview?.home ?? b));
  };
  /** Moves within the line on the board. During a preview, that pauses it. */
  const seek = (target: number) => {
    setPreview((p) => p && { ...p, paused: true });
    setBoard((b) => walk(b, Math.max(preview?.start ?? 0, target)));
  };
  const inLine = !!preview || !last;

  return {
    /** Where the user is, which a preview doesn't change. */
    nav: preview?.home ?? board,
    /** What's on the board. */
    move,
    fen,
    legal,
    slide: board.slide,
    /** For the buttons and keys, which move through a line while it's being watched. */
    controls: {
      atStart: inLine ? at === (preview?.start ?? 0) : !ply && !at,
      atEnd: inLine || at ? ended : ply === last,
      back: () => (inLine ? seek(at - 1) : go((n) => step(n, game, -1))),
      forward: () => (inLine ? seek(at + 1) : go((n) => step(n, game, 1))),
      first: () => (inLine ? seek(0) : go((n) => jump(n, game, 0))),
      last: () => (inLine ? seek(line.length) : go((n) => jump(n, game, last))),
    },
    goTo: (target: number) => go((n) => (last ? jump(n, game, target) : walk(n, target))),
    /** Tries a move from the position on the board, even partway through a preview. */
    play: (from: string, to: string, promotion?: string, animate = true) => {
      const made = makeMove(fen, ply + at + 1, from, to, promotion);
      if (!made) return;
      setPreview(null);
      setBoard((b) => play(b, game, made, animate));
    },
    /** Plays an engine line from where the user is, or `instead` of the move that led there. It can replace another preview. */
    watch: (title: string, engineLine: Line, instead = false) => {
      const home = preview?.home ?? board;
      const last = moveTo(home);
      const replaces = (instead && last) || null;
      const start = replaces ? replaces.before : last ? last.after : game.startFen;
      const moves = lineMoves(start, home.ply + home.at + (replaces ? 0 : 1), engineLine);
      const next = branch(home, moves, replaces);
      setPreview({ title, line: engineLine, home, start: next.at, paused: false });
      setBoard(next);
    },
    preview: preview && {
      title: preview.title,
      line: preview.line,
      moves: line.slice(preview.start),
      at: at - preview.start,
      playing,
      ended,
      backTitle: preview.home.at ? 'Back to your move' : last ? 'Back to game' : 'Back to position',
      close: () => go((n) => ({ ...n, slide: null })),
      toggle: () => {
        if (ended) setBoard((b) => walk(b, preview.start));
        setPreview({ ...preview, paused: playing });
      },
    },
  };
}
