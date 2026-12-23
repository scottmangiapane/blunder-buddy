import type { Input, ModelName } from './types';
import { publicUrl } from '../publicUrl';

const WORKER_URL = publicUrl('photo-reader/worker.js');

let worker: Worker | null = null;
let lastId = 0;
const waiting = new Map<number, { resolve: (output: Float32Array) => void; reject: (error: Error) => void }>();

function fail() {
  waiting.forEach(({ reject }) => reject(new Error('The photo reader couldn’t start in this browser.')));
  waiting.clear();
  closeModels();
}

function start(): Worker {
  const w = new Worker(WORKER_URL);
  w.onmessage = ({ data: { id, output, error } }) => {
    const job = waiting.get(id);
    waiting.delete(id);
    if (error) job?.reject(new Error('The photo reader couldn’t load. Check your connection and try again.'));
    else job?.resolve(output);
  };
  w.onerror = (e) => {
    e.preventDefault();
    fail();
  };
  return w;
}

export function runModel(model: ModelName, inputs: Input[]): Promise<Float32Array> {
  worker ??= start();
  const id = ++lastId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker!.postMessage({ id, model, inputs }, inputs.map(({ data }) => data.buffer as ArrayBuffer));
  });
}

/** Starts downloading the models before they're needed. */
export function preloadModels() {
  worker ??= start();
  worker.postMessage({ preload: true });
}

/** Frees the memory. The next run starts it again. */
export function closeModels() {
  worker?.terminate();
  worker = null;
}
