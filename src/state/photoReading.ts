import type { Reading } from '../photo/decode';

export interface PhotoReading extends Reading {
  /** The photo, to compare with. */
  uri: string;
  /** Width over height. */
  shape: number;
}

/** Too big for a link, so it's handed to the position editor here. Lost on reload, which is fine. */
let latest: { hash: string; reading: PhotoReading } | null = null;

export function handOver(hash: string, reading: PhotoReading) {
  latest = { hash, reading };
}

export const readingFor = (hash: string) => (latest && hash.endsWith(latest.hash.slice(1)) ? latest.reading : null);
