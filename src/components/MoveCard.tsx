import { StyleSheet, Text, View } from 'react-native';
import { pvToSan } from '../core/pgn';
import { betterMove } from '../core/variation';
import type { Evaluation, GameMove, Label, Line, MoveReview } from '../core/types';
import { color, LABELS } from '../theme';
import { Button } from './Button';
import { LineButton } from './LineCards';

/** After these, the reply is what makes the move bad. */
const PUNISHED: Label[] = ['mistake', 'blunder'];

interface Props {
  move?: GameMove;
  review?: MoveReview;
  before?: Evaluation;
  after?: Evaluation;
  /** Plays a line out on the board, from after the move or instead of it. */
  onWatch: (title: string, line: Line, instead: boolean) => void;
  /** Set while trying moves. `line` is the moves so far. */
  trying?: { line: string; failed: boolean; onBack: () => void };
}

/** What the engine thought of the move on the board, and what it would have played. */
export function MoveCard({ move, review, before, after, onWatch, trying }: Props) {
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
  const reply = after?.lines[0];
  const punished = review && PUNISHED.includes(review.label);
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
      {review && (better || reply) && (
        <View style={styles.lines}>
          {better && (
            <LineButton
              lead="Best was"
              san={pvToSan(move.before, better.pv, 1)[0]}
              line={better}
              onPress={() => onWatch('The best line', better, true)}
            />
          )}
          {reply && (
            <LineButton
              lead={punished ? 'Punished by' : 'Best reply'}
              san={pvToSan(move.after, reply.pv, 1)[0]}
              line={reply}
              onPress={() => onWatch(punished ? 'How it’s punished' : 'The best reply', reply, false)}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 76, gap: 6, justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { minHeight: 44, paddingHorizontal: 14 },
  title: { color: color.text, fontSize: 18, fontWeight: '700' },
  detail: { color: color.dim, fontSize: 15, lineHeight: 21 },
  lines: { flexDirection: 'row', gap: 8 },
});
