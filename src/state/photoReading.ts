import type { Reading } from '../photo/decode';

export interface PhotoReading extends Reading {
  /** The photo, to compare with. */
  uri: string;
  /** The size that squares are measured in, which isn't the photo's own. */
  width: number;
  height: number;
}

/** Too big for a link, so it's handed to the position editor here. Lost on reload, which is fine. */
let latest: { link: string; reading: PhotoReading } | null = null;

export function handOver(link: string, reading: PhotoReading) {
  latest = { link, reading };
}

/** The reading behind the position editor's link, if it came from a photo. `hash` may lack its "#". */
export const readingFor = (hash: string) => (hash && latest?.link.endsWith(hash) ? latest.reading : null);
