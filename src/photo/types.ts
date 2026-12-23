import type { Pixels } from './geometry';

export interface Photo {
  /** For showing it. */
  uri: string;
  /** Shrunk to what the recognizer needs. */
  pixels: Pixels;
}

export type ModelName = 'find' | 'read';

export interface Input {
  data: Float32Array;
  dims: number[];
}
