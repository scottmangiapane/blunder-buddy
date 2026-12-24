import type { Evaluation } from '../core/types';
import type { Limits, Position } from '../engine/types';
import type { Reading } from '../photo/decode';
import type { Corners } from '../photo/geometry';
import type { FoundBoard, Photo } from '../photo/types';

/** What the app can ask of the web view. Everything has to survive being turned into JSON. */
export interface HostCalls {
  analyze: (engine: number, position: Position, limits: Limits) => Evaluation;
  stopEngine: (engine: number) => void;
  disposeEngine: (engine: number) => void;
  openPhoto: (uri: string) => Omit<Photo, 'uri'>;
  findBoard: () => FoundBoard;
  snapCorners: (rough: Corners) => FoundBoard;
  readPieces: (corners: Corners) => Reading;
  preloadReader: () => void;
  closeReader: () => void;
}

export interface Request {
  id: number;
  name: keyof HostCalls;
  args: unknown[];
  /** Whether to send progress. Sending it when nobody is listening slows a review down by a fifth. */
  updates: boolean;
}

/** What the web view tells the app. */
export interface HostEvents {
  onReady: () => Promise<void>;
  onUpdate: (id: number, update: unknown) => Promise<void>;
  onResult: (id: number, result: unknown) => Promise<void>;
  onFailure: (id: number, message: string) => Promise<void>;
}
