import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pvToSan } from '../core/pgn';
import type { Evaluation, GameMove, MoveReview } from '../core/types';
import { formatScore } from '../core/winrate';
import { color, LABELS } from '../theme';

interface Props {
  move?: GameMove;
  review?: MoveReview;
  before?: Evaluation;
  opening?: string;
}

/** What the engine thought of the move on the board, and what it would have played. */
export function MoveCard({ move, review, before, opening }: Props) {
  const top = before?.lines[0];
  const line = useMemo(() => (move && top ? pvToSan(move.before, top.pv) : []), [move, top]);
  if (!move) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Starting position</Text>
        <Text style={styles.detail}>{opening ?? 'Step through the game to see each move reviewed.'}</Text>
      </View>
    );
  }
  const info = review && LABELS[review.label];
  const played = top?.pv[0] === move.uci;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {move.san} <Text style={{ color: info?.color ?? color.dim }}>{info?.phrase ?? 'is being analyzed…'}</Text>
      </Text>
      {review && top && (
        <Text style={styles.detail} numberOfLines={2}>
          {played ? 'Expected line' : 'Best was'} <Text style={styles.strong}>{line[0]}</Text> {line.slice(1).join(' ')}
          {'  '}({formatScore(top)})
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 72, gap: 3, justifyContent: 'center' },
  title: { color: color.text, fontSize: 18, fontWeight: '700' },
  detail: { color: color.dim, fontSize: 15, lineHeight: 21 },
  strong: { color: color.text, fontWeight: '700' },
});
