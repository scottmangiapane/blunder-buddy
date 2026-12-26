import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Evaluation, Line } from '../core/types';
import { lineNames } from '../core/variation';
import { formatScore } from '../core/winrate';
import { color, PRESSED, RADIUS, textStyle } from '../theme';
import { ControlIcon } from './icons';

interface RowProps {
  fen: string;
  line: Line;
  onPlay: (uci: string) => void;
  onWatch: (line: Line) => void;
}

const Row = memo(function Row({ fen, line, onPlay, onWatch }: RowProps) {
  const [first, ...rest] = useMemo(() => lineNames(fen, line, 10), [fen, line]);
  const ahead = line.win >= 0.5;
  return (
    <View style={styles.row}>
      <Pressable
        role="button"
        aria-label={`Play ${first}, ${formatScore(line)}`}
        onPress={() => onPlay(line.pv[0])}
        style={({ pressed }) => [styles.play, pressed && PRESSED]}
      >
        <Text style={[styles.score, ahead ? styles.white : styles.black]}>{formatScore(line)}</Text>
        <Text style={styles.moves} numberOfLines={1}>
          <Text style={styles.first}>{first}</Text> {rest.join(' ')}
        </Text>
      </Pressable>
      <Pressable
        role="button"
        aria-label={`Watch the line starting ${first}`}
        onPress={() => onWatch(line)}
        style={({ pressed }) => [styles.watch, pressed && PRESSED]}
      >
        <ControlIcon name="play" color={color.accent} />
      </Pressable>
    </View>
  );
});

interface Props {
  fen: string;
  evaluation?: Evaluation;
  /** How many lines to leave room for, so nothing jumps when they arrive. */
  count: number;
  searching: boolean;
  onPlay: (uci: string) => void;
  onWatch: (line: Line) => void;
}

/** The engine's best moves here. Pressing one plays it, and the button beside it plays the whole line out. */
export function EngineLines({ fen, evaluation, count, searching, onPlay, onWatch }: Props) {
  return (
    <View style={styles.list}>
      <Text style={styles.depth}>
        {evaluation ? `Best moves, depth ${evaluation.depth}${searching ? '…' : ''}` : 'Finding the best moves…'}
      </Text>
      {Array.from({ length: count }, (_, i) => {
        const line = evaluation?.lines[i];
        return line ? <Row key={i} fen={fen} line={line} onPlay={onPlay} onWatch={onWatch} /> : <View key={i} style={styles.row} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  depth: { ...textStyle.small, marginBottom: 4, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', height: 44, borderRadius: RADIUS.control, backgroundColor: color.surface },
  play: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8 },
  watch: { width: 48, alignItems: 'center', justifyContent: 'center' },
  score: {
    minWidth: 52, paddingVertical: 4, borderRadius: RADIUS.inner, overflow: 'hidden', textAlign: 'center',
    fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'],
  },
  white: { backgroundColor: color.white, color: color.onWhite },
  black: { backgroundColor: color.black, color: color.white },
  moves: { ...textStyle.detail, flex: 1 },
  first: { color: color.text, fontWeight: '700' },
});
