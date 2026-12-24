import { host } from '../host/host';
import type { Corners } from './geometry';
import type { Photo } from './types';

// The photo reader in the app's hidden web view. See `reader.web.ts`.
export const openPhoto = async (uri: string): Promise<Photo> => ({ uri, ...(await host.call('openPhoto', [uri])) });
export const findBoard = () => host.call('findBoard', []);
export const snapCorners = (rough: Corners) => host.call('snapCorners', [rough]);
export const readPieces = (corners: Corners) => host.call('readPieces', [corners]);
export const preloadReader = () => host.tell('preloadReader', []);
export const closeReader = () => host.tell('closeReader', []);
