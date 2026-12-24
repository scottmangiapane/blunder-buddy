import { type GestureResponderEvent, Image, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { type Corners, homography, isBoardShaped, type Point, project } from '../photo/geometry';
import type { Photo } from '../photo/types';
import { color } from '../theme';
import { useTouch } from './TouchSurface';

/** Room around the photo, for corners at its edge or just outside it. */
const EDGE = 24;

interface Props {
  photo: Photo;
  /** The most room there is. */
  width: number;
  height: number;
  corners: Corners;
  onChange: (corners: Corners) => void;
}

/** The photo with a grid over it, and a handle on each corner. */
export function CornerPicker({ photo, width, height, corners, onChange }: Props) {
  const scale = Math.min((width - EDGE * 2) / photo.width, (height - EDGE * 2) / photo.height);
  const { touch: held, setTouch: setHeld, latest } = useTouch<{ index: number; dx: number; dy: number }>();
  const shown = corners.map(([x, y]) => [x * scale + EDGE, y * scale + EDGE]) as Corners;

  const m = homography(shown);
  const line = (a: Point, b: Point) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
  const grid = Array.from({ length: 9 }, (_, i) =>
    line(project(m, i, 0), project(m, i, 8)) + line(project(m, 0, i), project(m, 8, i)),
  ).join('');

  const onGrant = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    const index = shown.reduce((best, p, i) => {
      const gap = (q: Point) => Math.hypot(q[0] - x, q[1] - y);
      return gap(p) < gap(shown[best]) ? i : best;
    }, 0);
    // Keeps the distance to the finger, so the corner isn't hidden under it.
    setHeld({ index, dx: shown[index][0] - x, dy: shown[index][1] - y });
    return true; // or Android scrolls the page, which ends the drag
  };
  const onMove = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    const held = latest();
    if (!held) return;
    const at: Point = [(x + held.dx - EDGE) / scale, (y + held.dy - EDGE) / scale];
    const moved = corners.map((p, i) => (i === held.index ? at : p)) as Corners;
    if (isBoardShaped(moved)) onChange(moved);
  };

  const onRelease = (event: GestureResponderEvent) => {
    onMove(event); // a quick drag can end further on than the last move
    setHeld(null);
  };

  const size = { width: photo.width * scale + EDGE * 2, height: photo.height * scale + EDGE * 2 };
  return (
    <View
      style={[size, styles.surface]}
      role="group"
      aria-label="Photo with movable board corners"
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={() => setHeld(null)}
    >
      {/* Android measures touches from whatever is under the finger, so nothing in here can be touched. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={{ uri: photo.uri }}
          style={{ position: 'absolute', left: EDGE, top: EDGE, width: photo.width * scale, height: photo.height * scale }}
        />
        <Svg {...size}>
          <Path d={grid} stroke={color.bg} strokeWidth={3} opacity={0.5} />
          <Path d={grid} stroke={color.accent} strokeWidth={1.5} />
          {shown.map(([x, y], i) => (
            <Circle key={i} cx={x} cy={y} r={held?.index === i ? 18 : 13} fill={color.accent} fillOpacity={0.35} stroke={color.accent} strokeWidth={3} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { cursor: 'pointer', touchAction: 'none', userSelect: 'none' } as ViewStyle,
});
