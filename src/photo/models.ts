import type { Input, ModelName } from './types';

/** Native ONNX Runtime will plug in here. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function runModel(model: ModelName, inputs: Input[]): Promise<Float32Array> {
  throw new Error('Reading photos isn’t available in the mobile app yet.');
}

export function preloadModels() {}

export function closeModels() {}
