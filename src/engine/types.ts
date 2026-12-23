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
  /** Forget earlier searches first, so that the same position always gets the same result. */
  fresh?: boolean;
}

/** The seam between the app and whatever runs Stockfish: WASM, native, or later a server. */
export interface Engine {
  /** One call at a time per engine. `onUpdate` gets each deeper result while the search runs. */
  analyze(position: Position, limits: Limits, onUpdate?: (evaluation: Evaluation) => void): Promise<Evaluation>;
  /** Ends the search early. Its promise resolves with the best result so far. */
  stop(): void;
  dispose(): void;
}
