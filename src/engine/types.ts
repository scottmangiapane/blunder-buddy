import type { Evaluation } from '../core/types';

export interface Position {
  startFen: string;
  /** UCI moves from startFen. Sent in full so the engine can see repetitions. */
  moves: string[];
  turn: 'w' | 'b';
}

export interface Limits {
  nodes: number;
  multiPv: number;
}

/** The seam between the app and whatever runs Stockfish: WASM, native, or later a server. */
export interface Engine {
  /** One call at a time per engine. */
  analyze(position: Position, limits: Limits): Promise<Evaluation>;
  dispose(): void;
}
