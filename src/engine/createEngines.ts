import { host } from '../host/host';
import type { Engine } from './types';

let lastId = 0;

/** Engines that run in the app's hidden web view, with `createEngines.web.ts`. */
export function createEngines(max = 4): Engine[] {
  return Array.from({ length: max }, () => {
    const id = ++lastId;
    let disposed = false;
    return {
      analyze: async (position, limits, onUpdate) => {
        if (disposed) throw new Error('Engine stopped.');
        return host.call('analyze', [id, position, limits], onUpdate);
      },
      stop: () => host.tell('stopEngine', [id]),
      dispose: () => {
        disposed = true;
        host.tell('disposeEngine', [id]);
      },
    };
  });
}
