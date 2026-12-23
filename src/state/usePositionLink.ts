import { useLocalSearchParams } from 'expo-router';
import { useInBrowser } from './useInBrowser';

/** The position in this page's link, as raw text. Null until the page has loaded in the browser. */
export function usePositionLink(): string | null {
  const { '#': hash = '' } = useLocalSearchParams<{ '#'?: string }>();
  return useInBrowser() ? hash : null;
}
