import type { Engine } from './types';

/** Native Stockfish will plug in here through UciEngine, as one multi-threaded engine. */
export function createEngines(max?: number): Engine[] {
  throw new Error('Analysis isn’t available in the mobile app yet.');
}
