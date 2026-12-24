import { useSyncExternalStore } from 'react';

// Read as the module loads, before the router can rewrite the URL.
const initial = globalThis.location?.hash ?? '';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/** The fragment of the page's address. Null while prerendering. */
export const useSharedHash = () => useSyncExternalStore(subscribe, () => window.location.hash || initial, () => null);
