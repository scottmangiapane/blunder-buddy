import type { Engine } from './types';
import { UciEngine } from './uci';

// Files in public/ don't get the base path added for them. It's empty in development.
const ENGINE_URL = `${process.env.EXPO_BASE_URL ?? ''}/engine/stockfish-19-lite-single.js`;

/**
 * Several single-threaded engines rather than one multi-threaded one: positions are independent,
 * and this needs no SharedArrayBuffer, so the site works on any static host.
 */
export function createEngines(max = 4): Engine[] {
  const cores = navigator.hardwareConcurrency || 2;
  const count = Math.max(1, Math.min(max, cores - 1));
  return Array.from({ length: count }, () =>
    new UciEngine((onLine, onError) => {
      const worker = new Worker(ENGINE_URL);
      worker.onmessage = (e) => typeof e.data === 'string' && onLine(e.data.trim());
      worker.onerror = (e) => {
        e.preventDefault();
        onError(new Error('The chess engine couldn’t start in this browser.'));
      };
      return { send: (c) => worker.postMessage(c), close: () => worker.terminate() };
    }),
  );
}
