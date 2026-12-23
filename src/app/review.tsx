import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ReviewScreen } from '../components/ReviewScreen';
import { currentGame } from '../state/currentGame';
import { Title } from '../components/Title';
import { color } from '../theme';

export default function Review() {
  const [current, setCurrent] = useState<ReturnType<typeof currentGame>>(null);

  // Storage only exists on the client, so load after the prerendered page hydrates.
  useEffect(() => {
    const found = currentGame();
    if (found) setCurrent(found);
    else router.replace('/');
  }, []);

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
