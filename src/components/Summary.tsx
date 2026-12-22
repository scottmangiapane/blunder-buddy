import { StyleSheet, Text, View } from 'react-native';
import type { GameReview } from '../core/classify';
import type { Game, Label } from '../core/types';
import { color, LABELS } from '../theme';

export function Summary({ game, review }: { game: Game; review: GameReview }) {
  const count = (side: 'w' | 'b', label: Label) =>
    review.moves.filter((m, i) => m?.label === label && game.moves[i].color === side).length;
  const accuracy = (side: 'w' | 'b') => review.accuracy?.[side]?.toFixed(1) ?? '–';
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.name} />
        <Text style={styles.side}>White</Text>
        <Text style={styles.side}>Black</Text>
      </View>
      <View style={[styles.row, styles.accuracy]}>
        <Text style={styles.name}>Accuracy</Text>
        <Text style={styles.big}>{accuracy('w')}</Text>
        <Text style={styles.big}>{accuracy('b')}</Text>
      </View>
      {(Object.keys(LABELS) as Label[]).map((label) => (
        <View key={label} style={styles.row}>
          <Text style={styles.name}>
            <Text style={{ color: LABELS[label].color, fontWeight: '800' }}>{LABELS[label].glyph}</Text>
            {'  '}{LABELS[label].name}
          </Text>
          <Text style={styles.count}>{count('w', label)}</Text>
          <Text style={styles.count}>{count('b', label)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  accuracy: { minHeight: 44 },
  name: { flex: 1, color: color.text, fontSize: 15 },
  side: { width: 76, textAlign: 'right', color: color.dim, fontSize: 14 },
  big: { width: 76, textAlign: 'right', color: color.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  count: { width: 76, textAlign: 'right', color: color.text, fontSize: 15, fontVariant: ['tabular-nums'] },
});
