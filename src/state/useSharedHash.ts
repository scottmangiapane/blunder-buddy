import { useLocalSearchParams } from 'expo-router';

/** What was shared with the app, as `+native-intent.ts` put it. */
export function useSharedHash(): string | null {
  const { '#': hash = '' } = useLocalSearchParams<{ '#'?: string }>();
  return hash;
}
