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
  /** Set while trying moves: what the engine would answer, and the moves so far. */
  trying?: { after?: Evaluation; line: string; failed: boolean };
}

/** What the engine thought of the move on the board, and what it would have played. */
export function MoveCard({ move, review, before, opening, trying }: Props) {
  // In the game, show the better move. When trying one, show the reply to it.
  const top = (trying ? trying.after : before)?.lines[0];
  const fen = trying ? move?.after : move?.before;
  const line = useMemo(() => (fen && top ? pvToSan(fen, top.pv) : []), [fen, top]);
  if (!move) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Starting position</Text>
        <Text style={styles.detail}>
          {opening ? `${opening}. ` : ''}Move a piece at any point to try your own idea.
        </Text>
      </View>
    );
  }
  const info = review && LABELS[review.label];
  const lead = trying ? 'Best reply' : before?.lines[0]?.pv[0] === move.uci ? 'Expected line' : 'Best was';
  const pending = trying?.failed ? 'couldn’t be analyzed' : 'is being analyzed…';
  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {move.san} <Text style={{ color: info?.color ?? color.dim }}>{info?.phrase ?? pending}</Text>
      </Text>
      {trying && <Text style={styles.detail} numberOfLines={2}>You’re trying {trying.line}</Text>}
      {review && top && (
        <Text style={styles.detail} numberOfLines={2}>
          {lead} <Text style={styles.strong}>{line[0]}</Text> {line.slice(1).join(' ')}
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
