import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { ReviewScreen } from '../components/ReviewScreen';
import { currentGame } from '../state/currentGame';
import { useInBrowser } from '../state/useInBrowser';
import { Title } from '../components/Title';
import { color } from '../theme';

export default function Review() {
  const ready = useInBrowser();
  const current = useMemo(() => (ready ? currentGame() : null), [ready]);

  useEffect(() => {
    if (ready && !current) router.replace('/');
  }, [ready, current]);

  return (
    <>
      <Title title="Game review | Blunder Buddy" />
      {current ? (
        <ReviewScreen game={current.game} saved={current.evals} startFlipped={current.flipped} />
      ) : (
        <View style={{ flex: 1, backgroundColor: color.bg }} />
      )}
    </>
  );
}
