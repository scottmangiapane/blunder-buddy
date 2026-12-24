// Runs the two models that read a photo of a board, off the main thread. Everything stays on the device.
// The address of each file it needs, by name.
const files = JSON.parse(decodeURIComponent(self.location.hash.slice(1)));
importScripts(files['ort.wasm.min.js']);
// One thread needs no special headers, so this works on any static host.
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { mjs: files['ort-wasm-simd-threaded.mjs'], wasm: files['ort-wasm-simd-threaded.wasm'] };

const sessions = {};
const load = (name) => (sessions[name] ??= ort.InferenceSession.create(files[`${name}.onnx`], { executionProviders: ['wasm'] }));

self.onmessage = async ({ data: { id, model, inputs, preload } }) => {
  if (preload) {
    for (const name of ['find', 'read']) {
      // Failing here is fine. It's tried again when the model is needed.
      await load(name).catch(() => delete sessions[name]);
    }
    return;
  }
  try {
    const session = await load(model);
    const tensors = inputs.map(({ data, dims }) => new ort.Tensor('float32', data, dims));
    const feeds = Object.fromEntries(session.inputNames.map((name, i) => [name, tensors[i]]));
    const output = (await session.run(feeds))[session.outputNames[0]];
    self.postMessage({ id, output: output.data });
  } catch (error) {
    delete sessions[model]; // so that trying again starts over
    self.postMessage({ id, error: String(error) });
  }
};
