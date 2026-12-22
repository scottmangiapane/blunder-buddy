export type Color = 'w' | 'b';

/** Always from White's point of view. `mate: 0` means the game is over by checkmate. */
export type Score = { type: 'cp'; value: number } | { type: 'mate'; value: number };

export interface Line {
  score: Score;
  /** White's expected score, 0..1. */
  win: number;
  /** UCI moves. */
  pv: string[];
}

export interface Evaluation {
  score: Score;
  win: number;
  depth: number;
  /** Best first. Empty when the game is over. */
  lines: Line[];
}

export interface GameMove {
  ply: number;
  color: Color;
  san: string;
  uci: string;
  from: string;
  to: string;
  captured?: string;
  before: string;
  after: string;
  clock?: string;
}

export interface Game {
  pgn: string;
  headers: Record<string, string>;
  startFen: string;
  moves: GameMove[];
  /** Set when the final position is over on the board, so it needs no engine. */
  end?: 'checkmate' | 'draw';
}

export type Label =
  | 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book'
  | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';

export interface MoveReview {
  label: Label;
  /** Expected score given away by the move, 0..1. */
  loss: number;
  accuracy: number;
}
