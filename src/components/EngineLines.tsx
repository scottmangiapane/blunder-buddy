import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pvToSan } from '../core/pgn';
import type { Evaluation, Line } from '../core/types';
import { formatScore } from '../core/winrate';
import { color } from '../theme';

const Row = memo(function Row({ fen, line, onPlay }: { fen: string; line: Line; onPlay: (uci: string) => void }) {
  const [first, ...rest] = useMemo(() => pvToSan(fen, line.pv, 10), [fen, line]);
  const ahead = line.win >= 0.5;
  return (
    <Pressable
      role="button"
      aria-label={`Play ${first}, ${formatScore(line)}`}
      onPress={() => onPlay(line.pv[0])}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.score, ahead ? styles.white : styles.black]}>{formatScore(line)}</Text>
      <Text style={styles.moves} numberOfLines={1}>
        <Text style={styles.first}>{first}</Text> {rest.join(' ')}
      </Text>
    </Pressable>
  );
});

interface Props {
  fen: string;
  evaluation?: Evaluation;
  /** How many lines to leave room for, so nothing jumps when they arrive. */
  count: number;
  searching: boolean;
  onPlay: (uci: string) => void;
}

/** The engine's best moves here. Pressing one plays it. */
export function EngineLines({ fen, evaluation, count, searching, onPlay }: Props) {
  return (
    <View style={styles.list}>
      <Text style={styles.depth}>
        {evaluation ? `Best moves, depth ${evaluation.depth}${searching ? '…' : ''}` : 'Finding the best moves…'}
      </Text>
      {Array.from({ length: count }, (_, i) => {
        const line = evaluation?.lines[i];
        return line ? <Row key={i} fen={fen} line={line} onPlay={onPlay} /> : <View key={i} style={styles.row} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  depth: { color: color.dim, fontSize: 14, marginBottom: 2, fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 8,
    borderRadius: 6, backgroundColor: color.surface,
  },
  score: {
    minWidth: 52, paddingVertical: 4, borderRadius: 4, overflow: 'hidden', textAlign: 'center',
    fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'],
  },
  white: { backgroundColor: '#f1f3f4', color: '#22282e' },
  black: { backgroundColor: '#3a434d', color: '#f1f3f4' },
  moves: { flex: 1, color: color.dim, fontSize: 15 },
  first: { color: color.text, fontWeight: '700' },
});
