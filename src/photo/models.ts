import type { Input, ModelName } from './types';
import { publicUrl } from '../publicUrl';

const FOLDER = 'photo-reader/';
const WORKER = `${FOLDER}worker.js`;
const PARTS = ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'find.onnx', 'read.onnx'];
export const MODEL_FILES = [WORKER, ...PARTS.map((name) => FOLDER + name)];

let worker: Worker | null = null;
let lastId = 0;
const waiting = new Map<number, { resolve: (output: Float32Array) => void; reject: (error: Error) => void }>();

function fail() {
  waiting.forEach(({ reject }) => reject(new Error('The photo reader couldn’t start in this browser.')));
  waiting.clear();
  closeModels();
}

function start(): Worker {
  const addresses = Object.fromEntries(PARTS.map((name) => [name, publicUrl(FOLDER + name)]));
  const w = new Worker(`${publicUrl(WORKER)}#${encodeURIComponent(JSON.stringify(addresses))}`);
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
