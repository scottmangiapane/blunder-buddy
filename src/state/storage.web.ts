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
    set: (key: string, raw: string) => {
      try {
        open().setItem(key, raw);
        memory.delete(key);
      } catch {
        memory.set(key, raw);
      }
    },
  };
}

const everywhere = store(() => localStorage);
const thisTab = store(() => sessionStorage);

const parse = <T>(raw: string | null) => (raw ? (JSON.parse(raw) as T) : null);

export const read = <T>(key: string) => parse<T>(everywhere.get(key));
export const write = (key: string, value: unknown) => everywhere.set(key, JSON.stringify(value));

/** What this tab last wrote, even if another tab has written since. A new tab gets the newest. */
export const readForTab = <T>(key: string) => parse<T>(thisTab.get(key) ?? everywhere.get(key));

export function writeForTab(key: string, value: unknown) {
  write(key, value);
  thisTab.set(key, JSON.stringify(value));
}
