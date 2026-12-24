import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { formatScore } from '../core/winrate';
import { lineNames, numbered } from '../core/variation';
import type { GameMove, Line, MoveReview } from '../core/types';
import type { Explorer } from '../state/useExplorer';
import { color, LABELS, STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';
import { ControlIcon } from './icons';

/** Names one of the engine's moves, and plays out what follows when pressed. */
export function LineButton({ lead, fen, line, onPress, style }: { lead: string; fen: string; line: Line; onPress: () => void; style?: ViewStyle }) {
  const [san] = lineNames(fen, line, 1);
  return (
    <Pressable
      role="button"
      aria-label={`${lead} ${san}. Watch the line`}
      onPress={onPress}
      style={({ pressed }) => [styles.button, style, pressed && { opacity: 0.7 }]}
    >
      <ControlIcon name="play" color={color.accent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.lead} numberOfLines={1}>{lead}</Text>
        <Text style={styles.move} numberOfLines={1}>
          {san} <Text style={styles.score}>({formatScore(line)})</Text>
        </Text>
      </View>
    </Pressable>
  );
}

/** Plays a line out on the board, from after the last move or instead of it. */
export type Watch = (title: string, line: Line, instead?: boolean) => void;

/** What should have been played instead of a move. */
export function BestWas({ move, line, onWatch, style }: { move: GameMove; line: Line; onWatch: Watch; style?: ViewStyle }) {
  return <LineButton lead="Best was" fen={move.before} line={line} onPress={() => onWatch('The best line', line, true)} style={style} />;
}

/** A move and what the engine thought of it, or `pending` until that's known. */
export function MoveTitle({ move, review, pending }: { move: GameMove; review?: MoveReview; pending: string }) {
  const info = review && LABELS[review.label];
  return (
    <Text style={textStyle.title}>
      {move.san} <Text style={{ color: info?.color ?? color.dim }}>{info?.phrase ?? pending}</Text>
    </Text>
  );
}

/** Takes the place of the move's card while a line plays. */
export function PreviewCard({ preview }: { preview: NonNullable<Explorer['preview']> }) {
  const { title, moves, at, playing, ended, backTitle, close, toggle } = preview;
  return (
    <View style={{ gap: STACK_GAP }}>
      <View style={styles.top}>
        <Text style={[textStyle.title, { flex: 1 }]}>{title}</Text>
        <Button title={backTitle} onPress={close} small />
      </View>
      <Text style={textStyle.detail}>
        {numbered(moves).map((text, i) => (
          <Text key={i} style={i === at - 1 ? styles.current : i < at && styles.played}>{text} </Text>
        ))}
      </Text>
      <Button title={playing ? 'Pause' : ended ? 'Replay' : 'Play'} onPress={toggle} small />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 10,
    borderRadius: 8, backgroundColor: color.raised,
  },
  lead: { color: color.dim, fontSize: 13 },
  move: { color: color.text, fontSize: 15, fontWeight: '700' },
  score: { color: color.dim, fontWeight: '400' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  played: { color: color.text },
  current: { color: color.accent, fontWeight: '700' },
});
