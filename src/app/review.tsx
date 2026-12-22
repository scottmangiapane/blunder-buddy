import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ReviewScreen } from '../components/ReviewScreen';
import { currentGame } from '../state/currentGame';
import { color } from '../theme';

export default function Review() {
  const [current, setCurrent] = useState<ReturnType<typeof currentGame>>(null);

  // Storage only exists on the client, so load after the prerendered page hydrates.
  useEffect(() => {
    const found = currentGame();
    if (found) setCurrent(found);
    else router.replace('/');
  }, []);

  if (!current) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  return <ReviewScreen game={current.game} saved={current.evals} />;
}
