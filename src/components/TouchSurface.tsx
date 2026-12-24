import { type ReactNode, useRef, useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

/** Less than this is a wobble, so still a tap. */
const DRAG = 6;
export const isDrag = (start: { x: number; y: number }, x: number, y: number) => Math.hypot(x - start.x, y - start.y) > DRAG;

/**
 * State for what a touch is doing. A quick tap can end before the screen has been drawn again, so touch
 * handlers should ask for the `latest` instead of using what was drawn.
 */
export function useTouch<T>() {
  const [touch, draw] = useState<T | null>(null);
  const latest = useRef<T | null>(null);
  const setTouch = (next: T | null) => {
    latest.current = next;
    draw(next);
  };
  return { touch, setTouch, latest: () => latest.current };
}

interface Props {
  cell: number;
  /** Top left corners of the squares that can be dragged from. */
  grabbable: { key: string; x: number; y: number }[];
  /** Whether something is being dragged, so a parent that scrolls can't take over the touch. */
  holding: boolean;
  /** Says whether something was picked up. If not, a drag scrolls the page. */
  onGrab: (x: number, y: number) => boolean;
  onDrag: (x: number, y: number) => void;
  onDrop: (x: number, y: number) => void;
  onCancel: () => void;
}

const at = <T,>(use: (x: number, y: number) => T) => ({ nativeEvent }: GestureResponderEvent) =>
  use(nativeEvent.locationX, nativeEvent.locationY);

/** Covers a board and handles every touch on it, so a drag can start on one square and end anywhere. */
export function TouchSurface({ cell, grabbable, holding, onGrab, onDrag, onDrop, onCancel }: Props): ReactNode {
  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 6 }]}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => !holding}
      // Android scrolls the page, which ends the drag, unless this returns true.
      onResponderGrant={at(onGrab)}
      onResponderMove={at(onDrag)}
      onResponderRelease={at(onDrop)}
      onResponderTerminate={onCancel}
    >
      {Platform.OS === 'web' &&
        // Dragging a piece must not scroll the page, but dragging anywhere else should.
        grabbable.map(({ key, x, y }) => <View key={key} style={[styles.grab, { left: x, top: y, width: cell, height: cell }]} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  grab: { position: 'absolute', cursor: 'pointer', touchAction: 'none' } as ViewStyle,
});
