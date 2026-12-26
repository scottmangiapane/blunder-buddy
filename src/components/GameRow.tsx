import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ListedPlayer } from '../core/lookup';
import type { Color } from '../core/types';
import { color } from '../theme';
import { Button } from './Button';
import { Swatch } from './Swatch';

interface Props {
  white: ListedPlayer;
  black: ListedPlayer;
  /** As in a PGN. */
  result?: string;
  accuracy?: Record<Color, number | undefined>;
  detail: string;
  onPress: () => void;
  onRemove?: () => void;
}

/** A game in a list: a line for each player, and one about the game. */
export function GameRow({ white, black, result = '*', accuracy, detail, onPress, onRemove }: Props) {
  const [forWhite, forBlack] = result.replaceAll('1/2', '½').split('-');
  const line = (side: Color, { name, rating }: ListedPlayer, score?: string) => (
    <View style={styles.line}>
      <Swatch side={side} />
      <Text style={styles.name} numberOfLines={1}>
        {name}{rating ? <Text style={styles.rating}> ({rating})</Text> : null}
      </Text>
      {accuracy?.[side] !== undefined && <Text style={styles.accuracy}>{accuracy[side].toFixed(1)}%</Text>}
      {!!forBlack && <Text style={styles.score}>{score}</Text>}
    </View>
  );
  const title = `${white.name} vs ${black.name}`;
  return (
    <View style={styles.row}>
      <Pressable
        role="button"
        aria-label={`Review ${title}${detail && `, ${detail}`}`}
        onPress={onPress}
        style={({ pressed }) => [styles.game, pressed && { opacity: 0.7 }]}
      >
        {line('w', white, forWhite)}
        {line('b', black, forBlack)}
        {!!detail && <Text style={styles.detail}>{detail}</Text>}
      </Pressable>
      {onRemove && <Button icon="remove" title={`Remove ${title}`} onPress={onRemove} style={styles.remove} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderRadius: 8, backgroundColor: color.surface, overflow: 'hidden' },
  game: { flex: 1, gap: 4, paddingVertical: 10, paddingHorizontal: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, color: color.text, fontSize: 15, fontWeight: '600' },
  rating: { color: color.dim, fontWeight: '400' },
  accuracy: { color: color.dim, fontSize: 14, fontVariant: ['tabular-nums'] },
  score: { width: 16, textAlign: 'right', color: color.text, fontSize: 15, fontWeight: '700' },
  detail: { color: color.dim, fontSize: 14 },
  remove: { width: 44, paddingHorizontal: 0, borderRadius: 0, backgroundColor: 'transparent' },
});
