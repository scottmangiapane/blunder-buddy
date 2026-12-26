import { StyleSheet, Text, View } from 'react-native';
import { betterMove } from '../core/variation';
import type { Evaluation, GameMove, Label, MoveReview } from '../core/types';
import { STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';
import { BestWas, LineButton, MoveTitle, type Watch } from './LineCards';

/** After these, the reply is what makes the move bad. */
const PUNISHED: Label[] = ['mistake', 'blunder'];

interface Props {
  move?: GameMove;
  review?: MoveReview;
  before?: Evaluation;
  after?: Evaluation;
  onWatch: Watch;
  /** Set while trying moves. `line` is the moves so far. */
  trying?: { line: string; failed: boolean; onBack: () => void };
}

/** What the engine thought of the move on the board, and what it would have played. */
export function MoveCard({ move, review, before, after, onWatch, trying }: Props) {
  if (!move) {
    return (
      <View style={styles.card}>
        <Text style={textStyle.title}>Starting position</Text>
        <Text style={textStyle.detail}>Move a piece at any point to try your own idea.</Text>
      </View>
    );
  }
  const better = betterMove(move, before);
  const reply = after?.lines[0];
  const punished = review && PUNISHED.includes(review.label);
  const pending = trying?.failed ? 'couldn’t be analyzed' : 'is being analyzed…';
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}><MoveTitle move={move} review={review} pending={pending} /></View>
        {trying && <Button title="Back to game" onPress={trying.onBack} small />}
      </View>
      {trying && <Text style={textStyle.detail} numberOfLines={2}>You’re trying {trying.line}</Text>}
      {review && (better || reply) && (
        <View style={styles.lines}>
          {better && <BestWas move={move} line={better} onWatch={onWatch} />}
          {reply && (
            <LineButton
              lead={punished ? 'Punished by' : 'Best reply'}
              fen={move.after}
              line={reply}
              onPress={() => onWatch(punished ? 'How it’s punished' : 'The best reply', reply)}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 76, gap: 8, justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: STACK_GAP },
  lines: { flexDirection: 'row', gap: 8 },
});
