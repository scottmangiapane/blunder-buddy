import { useWindowDimensions } from 'react-native';
import { useInBrowser } from './useInBrowser';

export const WIDE = 900;

/** Whether there's room for links in the top bar, as on a computer. False while prerendering. */
export function useWide() {
  const { width } = useWindowDimensions();
  return useInBrowser() && width >= WIDE;
}
