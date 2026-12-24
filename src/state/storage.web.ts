// Browsers. Private browsing and prerendering may have no storage, so there is also a copy in memory.
const memory = new Map<string, string>();
const local = () => (typeof localStorage === 'undefined' ? null : localStorage);

const session = () => (typeof sessionStorage === 'undefined' ? null : sessionStorage);

export function read<T>(key: string): T | null {
  try {
    const raw = local()?.getItem(key) ?? memory.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function write(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    local()?.setItem(key, raw);
  } catch {
    // Private browsing or a full disk: the in-memory copy still covers this visit.
  }
}

/** What this tab last wrote, even if another tab has written since. A new tab gets the newest. */
export function readForTab<T>(key: string): T | null {
  try {
    const raw = session()?.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // Storage is blocked.
  }
  return read<T>(key);
}

export function writeForTab(key: string, value: unknown) {
  write(key, value);
  try {
    session()?.setItem(key, JSON.stringify(value));
  } catch {
    // As above.
  }
}
