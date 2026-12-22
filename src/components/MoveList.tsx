import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { GameMove, MoveReview } from '../core/types';
import { color, LABELS } from '../theme';

export const MOVE_ROW_HEIGHT = 36;

interface Props {
  moves: GameMove[];
  reviews: (MoveReview | undefined)[];
  ply: number;
  onSelect: (ply: number) => void;
}

export function MoveList({ moves, reviews, ply, onSelect }: Props) {
  // A game set up with Black to move starts with an empty White cell.
  const cells: (GameMove | null)[] = moves[0].color === 'b' ? [null, ...moves] : moves;
  const firstNumber = Number(moves[0].before.split(' ')[5]);
  return (
    <View>
      {Array.from({ length: Math.ceil(cells.length / 2) }, (_, row) => (
        <View key={row} style={styles.row}>
          <Text style={styles.number}>{firstNumber + row}.</Text>
          {[cells[row * 2], cells[row * 2 + 1]].map((move, i) => {
            if (!move) return <Text key={i} style={styles.move}>{move === null ? '…' : ''}</Text>;
            const label = reviews[move.ply - 1]?.label;
            const info = label && LABELS[label];
            return (
              <Pressable
                key={i}
                role="button"
                aria-label={`${move.san}${info ? `, ${info.name}` : ''}`}
                aria-current={move.ply === ply ? 'step' : undefined}
                onPress={() => onSelect(move.ply)}
                style={[styles.move, move.ply === ply && { backgroundColor: color.raised }]}
              >
                <Text style={styles.san}>{move.san}</Text>
                {info && <Text style={[styles.glyph, { color: info.color }]}>{info.glyph}</Text>}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: MOVE_ROW_HEIGHT },
  number: { width: 38, color: color.dim, fontSize: 14, fontVariant: ['tabular-nums'] },
  move: {
    flex: 1, height: MOVE_ROW_HEIGHT - 2, paddingHorizontal: 10, borderRadius: 5, color: color.dim,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer',
  },
  san: { color: color.text, fontSize: 15, fontWeight: '500' },
  glyph: { fontSize: 15, fontWeight: '800' },
});
