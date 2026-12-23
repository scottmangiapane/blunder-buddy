import { useState } from 'react';
import { type GestureResponderEvent, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { place, relocate, type Setup } from '../core/position';
import { color } from '../theme';
import { Piece, point, squareAt, Squares } from './Board';
import { ControlIcon } from './icons';

const TYPES = ['k', 'q', 'r', 'b', 'n', 'p'];
const GAP = 8;
/** The board and the tray above and below it, in squares. */
export const EDIT_ROWS = 10;
export const editHeight = (size: number) => (size / 8) * EDIT_ROWS + GAP * 2;

/** What a tap on a square does: put this piece there, or clear it. */
type Brush = string | 'erase';

interface Held {
  /** Null when it came from the tray. */
  from: string | null;
  brush: Brush | null;
  start: { x: number; y: number };
  x: number;
  y: number;
  moved: boolean;
}

interface Props {
  setup: Setup;
  size: number;
  flipped: boolean;
  /** Squares to mark as worth checking. */
  marked?: string[];
  onChange: (setup: Setup) => void;
}

/**
 * Pieces can be dragged from the trays, around the board and off it. Or tap one in a tray, then tap
 * squares to place it. One surface handles every touch, so a drag can start in one part and end in another.
 */
export function EditBoard({ setup, size, flipped, marked = [], onChange }: Props) {
  const cell = size / 8;
  const top = cell + GAP;
  const bottom = top + size + GAP;
  const [brush, setBrush] = useState<Brush | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [held, setHeld] = useState<Held | null>(null);

  const trays = (['b', 'w'] as const).map((side) => ({
    y: (side === 'b') === flipped ? bottom : 0,
    items: [...TYPES.map((type, col) => ({ brush: side + type, col })), ...(side === 'w' ? [{ brush: 'erase', col: 7 }] : [])],
  }));
  const trayAt = (x: number, y: number) =>
    trays.find((t) => y >= t.y && y < t.y + cell)?.items.find((i) => i.col === Math.floor(x / cell))?.brush;

  const onGrant = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    const from = squareAt(x, y - top, cell, flipped);
    setHeld({ from, brush: from ? (setup.pieces[from] ?? null) : (trayAt(x, y) ?? null), start: { x, y }, x, y, moved: false });
  };
  const onDrag = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    if (!held) return;
    // A small wobble is still a tap.
    setHeld({ ...held, x, y, moved: held.moved || Math.hypot(x - held.start.x, y - held.start.y) > 6 });
  };
  const onRelease = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    if (!held) return;
    setHeld(null);
    const { from, moved } = held;
    const square = squareAt(x, y - top, cell, flipped);
    if (moved) {
      setPicked(null);
      if (!held.brush) return;
      if (from) onChange(relocate(setup, from, square));
      else if (square) onChange(place(setup, square, held.brush === 'erase' ? null : held.brush));
    } else if (!from) {
      setPicked(null);
      setBrush(held.brush === brush ? null : held.brush);
    } else if (brush) {
      onChange(place(setup, from, brush === 'erase' || setup.pieces[from] === brush ? null : brush));
    } else if (picked) {
      setPicked(null);
      onChange(relocate(setup, picked, from));
    } else if (setup.pieces[from]) setPicked(from);
  };

  const dragging = held?.moved && held.brush && held.brush !== 'erase' ? held : null;
  const lifted = dragging && { x: dragging.x - cell / 2, y: dragging.y - cell / 2 };
  const grabbable = [
    ...trays.flatMap((t) => t.items.map((i) => ({ key: i.brush, x: i.col * cell, y: t.y }))),
    ...Object.keys(setup.pieces).map((square) => {
      const p = point(square, cell, flipped);
      return { key: square, x: p.x, y: p.y + top };
    }),
  ];

  return (
    <View style={{ width: size, height: editHeight(size) }} role="group" aria-label="Position editor">
      {trays.map((t) => <View key={t.y} style={[styles.tray, { top: t.y, width: size, height: cell }]} />)}
      {trays.map((t) =>
        t.items.map((item) => (
          <View
            key={item.brush}
            style={[
              styles.item,
              { left: item.col * cell, top: t.y, width: cell, height: cell },
              brush === item.brush && { backgroundColor: color.accent },
            ]}
          >
            {item.brush === 'erase' ? (
              <ControlIcon name="erase" color={color.onAccent} />
            ) : (
              <Piece piece={item.brush} cell={cell} x={0} y={0} dx={0} dy={0} lifted={false} />
            )}
          </View>
        )),
      )}
      <View style={{ position: 'absolute', top, width: size, height: size }}>
        <Squares cell={cell} flipped={flipped} lit={picked ?? ''} />
        {marked.map((square) => {
          const p = point(square, cell, flipped);
          return <View key={square} style={[styles.mark, { left: p.x, top: p.y, width: cell, height: cell }]} />;
        })}
        {Object.entries(setup.pieces).map(([square, piece]) => {
          if (dragging?.from === square) return null;
          const p = point(square, cell, flipped);
          return <Piece key={square + piece} piece={piece} cell={cell} x={p.x} y={p.y} dx={0} dy={0} lifted={false} />;
        })}
      </View>
      {dragging && lifted && <Piece piece={dragging.brush!} cell={cell} x={lifted.x} y={lifted.y} dx={0} dy={0} lifted />}
      <View
        style={[StyleSheet.absoluteFill, { zIndex: 6 }]}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => !held?.brush}
        onResponderGrant={onGrant}
        onResponderMove={onDrag}
        onResponderRelease={onRelease}
        onResponderTerminate={() => setHeld(null)}
      >
        {Platform.OS === 'web' &&
          // Dragging a piece must not scroll the page, but dragging anywhere else should.
          grabbable.map(({ key, x, y }) => <View key={key} style={[styles.grab, { left: x, top: y, width: cell, height: cell }]} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Light enough for the black pieces to show.
  tray: { position: 'absolute', borderRadius: 6, backgroundColor: color.boardDark },
  item: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  mark: { position: 'absolute', zIndex: 3, borderWidth: 3, borderColor: color.danger, backgroundColor: 'rgba(255, 143, 135, 0.3)' },
  grab: { position: 'absolute', cursor: 'pointer', touchAction: 'none' } as ViewStyle,
});
