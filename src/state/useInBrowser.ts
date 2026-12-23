import { useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * False for the first render of a prerendered page, which has to match its HTML, then true. For anything
 * the HTML can't know: the link's fragment, storage, or what kind of device this is.
 */
export const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);
