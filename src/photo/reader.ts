import { host } from '../host/host';
import type { Corners } from './geometry';

// The photo reader in the app's hidden web view. See `reader.web.ts`.
export const openPhoto = (source: string) => host.call('openPhoto', [source]);
export const findBoard = () => host.call('findBoard', []);
export const tidyCorners = (placed: Corners) => host.call('tidyCorners', [placed]);
export const readPieces = (corners: Corners) => host.call('readPieces', [corners]);
export const preloadReader = () => host.tell('preloadReader', []);
export const closeReader = () => host.tell('closeReader', []);
