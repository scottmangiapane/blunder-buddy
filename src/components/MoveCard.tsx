import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pvToSan } from '../core/pgn';
import { betterMove } from '../core/variation';
import type { Evaluation, GameMove, Line, MoveReview } from '../core/types';
import { formatScore } from '../core/winrate';
import { color, LABELS } from '../theme';
import { Button } from './Button';

function EngineLine({ lead, fen, line }: { lead: string; fen: string; line: Line }) {
  const [first, ...rest] = useMemo(() => pvToSan(fen, line.pv), [fen, line]);
  return (
    <Text style={styles.detail} numberOfLines={1}>
      {lead} <Text style={styles.strong}>{first}</Text> ({formatScore(line)}) {rest.join(' ')}
    </Text>
  );
}

interface Props {
  move?: GameMove;
  review?: MoveReview;
  before?: Evaluation;
  /** Set while trying moves: what the engine would answer, and the moves so far. */
  trying?: { after?: Evaluation; line: string; failed: boolean; onBack: () => void };
}

/** What the engine thought of the move on the board, and what it would have played. */
export function MoveCard({ move, review, before, trying }: Props) {
  if (!move) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Starting position</Text>
        <Text style={styles.detail}>Move a piece at any point to try your own idea.</Text>
      </View>
    );
  }
  const info = review && LABELS[review.label];
  const better = betterMove(move, before);
  const expected = trying || better ? undefined : before?.lines[0];
  const reply = trying?.after?.lines[0];
  const pending = trying?.failed ? 'couldn’t be analyzed' : 'is being analyzed…';
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={[styles.title, { flex: 1 }]}>
          {move.san} <Text style={{ color: info?.color ?? color.dim }}>{info?.phrase ?? pending}</Text>
        </Text>
        {trying && <Button title="Back to game" onPress={trying.onBack} style={styles.back} />}
      </View>
      {trying && <Text style={styles.detail} numberOfLines={2}>You’re trying {trying.line}</Text>}
      {review && better && <EngineLine lead="Best was" fen={move.before} line={better} />}
      {review && expected && <EngineLine lead="Expected line" fen={move.before} line={expected} />}
      {review && reply && <EngineLine lead="Best reply" fen={move.after} line={reply} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 72, gap: 3, justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { minHeight: 44, paddingHorizontal: 14 },
  title: { color: color.text, fontSize: 18, fontWeight: '700' },
  detail: { color: color.dim, fontSize: 15, lineHeight: 21 },
  strong: { color: color.text, fontWeight: '700' },
});
