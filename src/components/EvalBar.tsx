import { StyleSheet, Text, View } from 'react-native';
import type { Evaluation } from '../core/types';
import { formatScore } from '../core/winrate';
import { color } from '../theme';

export const EVAL_BAR_WIDTH = 26;

export function EvalBar({ evaluation, height, flipped }: { evaluation?: Pick<Evaluation, 'score' | 'win'>; height: number; flipped: boolean }) {
  const win = evaluation?.win ?? 0.5;
  const whiteAhead = win >= 0.5;
  return (
    <View
      style={[styles.bar, { height, flexDirection: flipped ? 'column' : 'column-reverse' }]}
      role="img"
      aria-label={evaluation ? `Evaluation ${formatScore(evaluation)}` : 'Evaluating'}
    >
      <View style={{ height: `${win * 100}%`, backgroundColor: color.white }} />
      {evaluation && (
        <Text
          style={[
            styles.score,
            whiteAhead === flipped ? { top: 3 } : { bottom: 3 },
            { color: whiteAhead ? color.onWhite : color.white },
          ]}
        >
          {formatScore(evaluation).replace(/^[+-]/, '')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { width: EVAL_BAR_WIDTH, backgroundColor: color.black, overflow: 'hidden' },
  score: { position: 'absolute', width: '100%', textAlign: 'center', fontSize: 10, fontWeight: '700' },
});
