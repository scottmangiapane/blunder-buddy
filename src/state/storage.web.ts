/** One of the browser's stores. It can be blocked, when even looking at it throws, or full. */
function store(open: () => Storage) {
  /** What the browser wouldn't keep, which lasts until the page is closed. */
  const memory = new Map<string, string>();
  return {
    get: (key: string) => {
      const kept = memory.get(key);
      if (kept) return kept;
      try {
        return open().getItem(key);
      } catch {
        return null;
      }
    },
    /** Whether the browser kept it. If not, it's kept in memory. */
    set: (key: string, raw: string) => {
      try {
        open().setItem(key, raw);
        memory.delete(key);
        return true;
      } catch {
        memory.set(key, raw);
        return false;
      }
    },
    remove: (key: string) => {
      memory.delete(key);
      try {
        open().removeItem(key);
      } catch {
        // Then it was only ever in memory.
      }
    },
  };
}

const everywhere = store(() => localStorage);
const thisTab = store(() => sessionStorage);

const parse = <T>(raw: string | null) => (raw ? (JSON.parse(raw) as T) : null);

export const read = <T>(key: string) => parse<T>(everywhere.get(key));
export const write = (key: string, value: unknown) => everywhere.set(key, JSON.stringify(value));
export const remove = (key: string) => everywhere.remove(key);

/** What this tab last wrote, even if another tab has written since. A new tab gets the newest. */
export const readForTab = <T>(key: string) => parse<T>(thisTab.get(key) ?? everywhere.get(key));

export function writeForTab(key: string, value: unknown) {
  write(key, value);
  thisTab.set(key, JSON.stringify(value));
}

/** Calls this when another tab writes something. */
export function onOtherTab(key: string, listener: () => void) {
  globalThis.window?.addEventListener('storage', (e) => e.key === key && listener());
}
