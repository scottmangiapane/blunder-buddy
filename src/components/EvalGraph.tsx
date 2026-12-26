import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Evaluation, MoveReview } from '../core/types';
import { isKeyMoment } from '../core/variation';
import { color, LABELS, RADIUS } from '../theme';
import { useTouchPoint } from './TouchSurface';

const HEIGHT = 72;

interface Props {
  evals: (Evaluation | undefined)[];
  moves: (MoveReview | undefined)[];
  ply: number;
  onSelect: (ply: number) => void;
}

/** White's winning chances over the game. Tap or drag to move through it. */
export function EvalGraph({ evals, moves, ply, onSelect }: Props) {
  const [width, setWidth] = useState(0);
  const { began, moved } = useTouchPoint();
  const last = evals.length - 1;
  const x = (i: number) => (i / last) * width;
  const y = (win: number) => (1 - win) * HEIGHT;

  // Positions finish slightly out of order; hold the last known value across gaps.
  let win = 0.5;
  const points = evals.map((e, i) => `L${x(i)} ${y((win = e?.win ?? win))}`);

  const select = (at: number) => {
    if (width) onSelect(Math.max(0, Math.min(last, Math.round((at / width) * last))));
    return true; // or Android scrolls the page, which ends the drag
  };

  return (
    <View
      style={styles.box}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={began(select)}
      onResponderMove={moved(select)}
      role="img"
      aria-label="Evaluation over the game"
    >
      {width > 0 && (
        <View pointerEvents="none">
          <Svg width={width} height={HEIGHT}>
            <Path d={`M0 ${HEIGHT} ${points.join(' ')} L${width} ${HEIGHT} Z`} fill={color.boardLight} />
            <Line x1={0} x2={width} y1={HEIGHT / 2} y2={HEIGHT / 2} stroke={color.outline} strokeWidth={1} />
            <Line x1={x(ply)} x2={x(ply)} y1={0} y2={HEIGHT} stroke={color.accent} strokeWidth={2} />
            {moves.map((m, i) =>
              m && isKeyMoment(m) ? (
                <Circle key={i} cx={x(i + 1)} cy={Math.max(4, Math.min(HEIGHT - 4, y(evals[i + 1]!.win)))}
                  r={4} fill={LABELS[m.label].color} stroke={color.bg} strokeWidth={1} />
              ) : null,
            )}
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: HEIGHT, backgroundColor: color.black, borderRadius: RADIUS.control, overflow: 'hidden', cursor: 'pointer' },
});
