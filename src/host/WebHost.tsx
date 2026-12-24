'use dom';
// Runs in a hidden web view in the mobile app, where this whole file and what it imports is the web version.
// Stockfish and the photo reader need WebAssembly and a canvas, which React Native doesn't have.
import { type DOMImperativeFactory, type DOMProps, useDOMImperativeHandle } from 'expo/dom';
import { type Ref, useEffect } from 'react';
import { messageOf } from '../core/errors';
import { createEngines, ENGINE_FILES } from '../engine/createEngines.web';
import type { Engine } from '../engine/types';
import { MODEL_FILES } from '../photo/models';
import * as reader from '../photo/reader.web';
import { loadFiles } from '../publicUrl';
import type { HostCalls, HostEvents, Request } from './calls';

const engines = new Map<number, Engine>();
const engine = (id: number) => {
  if (!engines.has(id)) engines.set(id, createEngines(1)[0]);
  return engines.get(id)!;
};

type Calls = { [Name in keyof HostCalls]: (onUpdate: ((update: unknown) => void) | undefined, ...args: Parameters<HostCalls[Name]>) => unknown };

const calls: Calls = {
  analyze: (onUpdate, id, position, limits) => engine(id).analyze(position, limits, onUpdate),
  stopEngine: (_, id) => engines.get(id)?.stop(),
  disposeEngine: (_, id) => {
    engines.get(id)?.dispose();
    engines.delete(id);
  },
  openPhoto: async (_, uri) => {
    await loadFiles(MODEL_FILES);
    const { width, height } = await reader.openPhoto(uri);
    return { width, height };
  },
  findBoard: () => reader.findBoard(),
  tidyCorners: (_, placed) => reader.tidyCorners(placed),
  readPieces: (_, corners) => reader.readPieces(corners),
  preloadReader: async () => {
    await loadFiles(MODEL_FILES);
    reader.preloadReader();
  },
  closeReader: async () => {
    await loadFiles(MODEL_FILES); // so that it can't overtake `preloadReader`
    reader.closeReader();
  },
};

export interface HostRef extends DOMImperativeFactory {
  /** Takes a `Request` as JSON. */
  call: DOMImperativeFactory[string];
}

interface Props extends HostEvents {
  ref: Ref<HostRef>;
  dom?: DOMProps;
}

export default function WebHost({ ref, onReady, onUpdate, onResult, onFailure }: Props) {
  useDOMImperativeHandle(ref, () => ({
    call: (request) => {
      const { id, name, args, updates } = JSON.parse(request as string) as Request;
      const run = calls[name] as (...all: unknown[]) => unknown;
      Promise.resolve()
        .then(() => run(updates ? (update: unknown) => void onUpdate(id, update) : undefined, ...args))
        .then(
          (result) => onResult(id, result ?? null),
          (error) => onFailure(id, messageOf(error, 'Something went wrong.')),
        );
    },
  }), [onUpdate, onResult, onFailure]);

  useEffect(() => {
    // If this fails, starting the engine will say so.
    loadFiles(ENGINE_FILES).catch(() => {}).then(onReady);
    // Once per page: the native side takes a second one to mean that the web view restarted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
