import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

/** The position in this page's link, as raw text. Null until the page has loaded in the browser. */
export function usePositionLink(): string | null {
  const { '#': hash = '' } = useLocalSearchParams<{ '#'?: string }>();
  const [ready, setReady] = useState(false);
  // The prerendered HTML can't know the fragment, so the first render has to match it.
  useEffect(() => setReady(true), []);
  return ready ? hash : null;
}
