import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { ReviewScreen } from '../screens/ReviewScreen';
import { currentGame } from '../state/games';
import { pageMetadata } from '../metadata';
import { useInBrowser } from '../state/useInBrowser';
import { Title } from '../components/Title';
import { color } from '../theme';

const TITLE = 'Game review | No Takebacks';
export const generateMetadata = () => pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

/** /review, or /review?move=<n> to start after that many moves. */
export default function Review() {
  const { move } = useLocalSearchParams<{ move?: string }>();
  const ready = useInBrowser();
  const current = useMemo(() => (ready ? currentGame() : null), [ready]);

  useEffect(() => {
    if (ready && !current) router.replace('/');
  }, [ready, current]);

  return (
    <>
      <Title title={TITLE} />
      {current ? (
        <ReviewScreen game={current.game} saved={current.evals} startFlipped={current.flipped} startPly={Number(move) || 0} />
      ) : (
        <View style={{ flex: 1, backgroundColor: color.bg }} />
      )}
    </>
  );
}
