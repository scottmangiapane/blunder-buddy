/** Files that `loadFiles` has read, as addresses in memory. */
const loaded = new Map<string, string>();
const loading = new Map<string, Promise<void>>();

/** The full address of a file in `public/`. The dev server ignores the base URL that the live site needs. */
export function publicUrl(path: string): string {
  const base = __DEV__ ? '' : (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
  return loaded.get(path) ?? new URL(`${base}/${path}`, location.href).href;
}

const TYPES: Record<string, string> = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' };

/**
 * In the mobile app these are files on the device, which a web view lets a page read but not its workers.
 * So the page reads them first, and `publicUrl` then gives addresses that work anywhere. Elsewhere, does nothing.
 */
export async function loadFiles(paths: string[]) {
  if (location.protocol !== 'file:') return;
  await Promise.all(paths.map((path) => {
    if (!loading.has(path)) loading.set(path, load(path));
    return loading.get(path);
  }));
}

const load = (path: string) =>
  new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest(); // fetch refuses files
    request.open('GET', publicUrl(path));
    request.responseType = 'arraybuffer';
    request.onload = () => {
      const type = TYPES[path.split('.').pop()!];
      loaded.set(path, URL.createObjectURL(new Blob([request.response], { type })));
      resolve();
    };
    request.onerror = () => reject(new Error('Part of the app is missing. Try installing it again.'));
    request.send();
  });
