import type { Corners } from './geometry';

export interface Photo {
  /** For showing it. */
  uri: string;
  /** The size that corners are measured in, which isn't the photo's own. */
  width: number;
  height: number;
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
