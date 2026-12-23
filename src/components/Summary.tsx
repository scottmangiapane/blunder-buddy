import { StyleSheet, Text, View } from 'react-native';
import type { GameReview } from '../core/classify';
import type { Game, Label } from '../core/types';
import { color, LABELS } from '../theme';
import { LabelIcon } from './icons';

const ALL = Object.keys(LABELS) as Label[];
const HALVES = [ALL.slice(0, 5), ALL.slice(5)];

/** `compact` puts the labels in two columns, short enough to stay beside the board. */
export function Summary({ game, review, compact }: { game: Game; review: GameReview; compact?: boolean }) {
  const count = (side: 'w' | 'b', label: Label) =>
    review.moves.filter((m, i) => m?.label === label && game.moves[i].color === side).length;
  const accuracy = (side: 'w' | 'b') => review.accuracy?.[side]?.toFixed(1) ?? '–';
  const table = (labels: Label[]) =>
    labels.map((label) => (
      <View key={label} style={[styles.row, compact && styles.short]}>
        <LabelIcon label={label} size={compact ? 18 : 20} />
        <Text style={[styles.name, { marginLeft: compact ? 8 : 10 }]}>{LABELS[label].name}</Text>
        <Text style={[styles.count, compact && styles.narrow]}>{count('w', label)}</Text>
        <Text style={[styles.count, compact && styles.narrow]}>{count('b', label)}</Text>
      </View>
    ));
  return (
    <View>
      <View style={[styles.row, compact && styles.short]}>
        <Text style={styles.name} />
        <Text style={styles.side}>White</Text>
        <Text style={styles.side}>Black</Text>
      </View>
      <View style={[styles.row, compact ? styles.shortAccuracy : styles.accuracy]}>
        <Text style={styles.name}>Accuracy</Text>
        <Text style={styles.big}>{accuracy('w')}</Text>
        <Text style={styles.big}>{accuracy('b')}</Text>
      </View>
      {compact ? (
        <View style={styles.columns}>
          {HALVES.map((labels) => (
            <View key={labels[0]} style={{ flex: 1 }}>
              <View style={[styles.row, styles.short]}>
                <Text style={styles.name} />
                <View style={styles.narrow}><View style={[styles.swatch, { backgroundColor: '#f1f3f4' }]} /></View>
                <View style={styles.narrow}><View style={[styles.swatch, { backgroundColor: '#3a434d' }]} /></View>
              </View>
              {table(labels)}
            </View>
          ))}
        </View>
      ) : (
        table(ALL)
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  short: { minHeight: 24 },
  accuracy: { minHeight: 44 },
  shortAccuracy: { minHeight: 30 },
  columns: { flexDirection: 'row', gap: 28 },
  narrow: { width: 28, alignItems: 'flex-end' },
  swatch: { width: 11, height: 11, borderRadius: 3, borderWidth: 1, borderColor: '#7b8793' },
  name: { flex: 1, color: color.text, fontSize: 15 },
  side: { width: 76, textAlign: 'right', color: color.dim, fontSize: 14 },
  big: { width: 76, textAlign: 'right', color: color.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  count: { width: 76, textAlign: 'right', color: color.text, fontSize: 15, fontVariant: ['tabular-nums'] },
});
