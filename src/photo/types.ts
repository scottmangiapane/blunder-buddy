import type { Corners } from './geometry';

/** The size that corners are measured in, which isn't the photo's own. */
export interface Size {
  width: number;
  height: number;
}

export interface Photo extends Size {
  /** For showing it. */
  uri: string;
}

/** A picture that was chosen but not opened yet. */
export interface Picked {
  /** For showing it. */
  uri: string;
  /** For the photo reader, which can't always open the same address. */
  source: string;
}

/** `sure` is false when the corners probably need adjusting. */
export interface FoundBoard {
  corners: Corners;
  sure: boolean;
}

export type ModelName = 'find' | 'read';

export interface Input {
  data: Float32Array;
  dims: number[];
}
