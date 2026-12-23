import { memo, useEffect, useState } from 'react';
import { Animated, type GestureResponderEvent, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';
import type { Label } from '../core/types';
import type { LegalMove } from '../core/variation';
import { color, LABELS } from '../theme';
import { LabelIcon } from './icons';
import { PIECES } from './pieces';

export interface Slide {
  from: string;
  to: string;
}

interface Props {
  fen: string;
  size: number;
  flipped: boolean;
  lastMove?: Slide;
  /** The piece now on `to` animates in from `from`. */
  slide?: Slide | null;
  arrow?: Slide;
  badge?: { square: string; label: Label };
  legal: LegalMove[];
  onMove: (from: string, to: string, options: { promotion?: string; dragged: boolean }) => void;
}

const FILES = 'abcdefgh';

export function point(square: string, cell: number, flipped: boolean) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]) - 1;
  return { x: (flipped ? 7 - file : file) * cell, y: (flipped ? rank : 7 - rank) * cell };
}

export function squareAt(x: number, y: number, cell: number, flipped: boolean): string | null {
  const col = Math.floor(x / cell);
  const row = Math.floor(y / cell);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return `${FILES[flipped ? 7 - col : col]}${flipped ? row + 1 : 8 - row}`;
}

function parseFen(fen: string): { square: string; piece: string }[] {
  return fen.split(' ')[0].split('/').flatMap((row, r) => {
    let file = 0;
    const found: { square: string; piece: string }[] = [];
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch);
      else {
        const lower = ch.toLowerCase();
        found.push({ square: `${FILES[file++]}${8 - r}`, piece: (ch === lower ? 'b' : 'w') + lower });
      }
    }
    return found;
  });
}

export const Piece = memo(function Piece(props: { piece: string; cell: number; x: number; y: number; dx: number; dy: number; lifted: boolean }) {
  const { piece, cell, x, y, dx, dy, lifted } = props;
  const [progress] = useState(() => new Animated.Value(dx || dy ? 1 : 0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 0, duration: 140, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [progress]);
  const shift = (d: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [0, d] });
  return (
    <Animated.View
      style={[
        styles.abs,
        { left: x, top: y, width: cell, height: cell, zIndex: lifted ? 5 : dx || dy ? 2 : 1 },
        { transform: [{ translateX: shift(dx) }, { translateY: shift(dy) }] },
      ]}
    >
      <SvgXml xml={PIECES[piece]} width={cell} height={cell} />
    </Animated.View>
  );
});

function Arrow({ from, to, cell, flipped }: Slide & { cell: number; flipped: boolean }) {
  const a = point(from, cell, flipped);
  const b = point(to, cell, flipped);
  const [x1, y1, x2, y2] = [a.x, a.y, b.x, b.y].map((n) => n + cell / 2);
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
  const at = (along: number, across: number) =>
    `${x1 + ux * along - uy * across} ${y1 + uy * along + ux * across}`;
  const w = cell * 0.09;
  const head = cell * 0.24;
  const neck = length - cell * 0.38;
  const start = cell * 0.2;
  const d = `M${at(start, -w)} L${at(neck, -w)} L${at(neck, -head)} L${at(length, 0)} L${at(neck, head)} L${at(neck, w)} L${at(start, w)} Z`;
  return (
    <View style={[styles.abs, { zIndex: 3 }]} pointerEvents="none">
      <Svg width={cell * 8} height={cell * 8}>
        <Path d={d} fill={LABELS.best.color} opacity={0.85} />
      </Svg>
    </View>
  );
}

export const Squares = memo(function Squares({ cell, flipped, lit }: { cell: number; flipped: boolean; lit: string }) {
  return Array.from({ length: 64 }, (_, i) => {
    const [col, row] = [i % 8, i >> 3];
    const file = FILES[flipped ? 7 - col : col];
    const rank = flipped ? row + 1 : 8 - row;
    const dark = (col + row) % 2 === 1;
    const ink = { color: dark ? color.boardLight : '#5c7284', fontSize: Math.max(9, cell * 0.2) };
    return (
      <View
        key={i}
        style={[
          styles.abs,
          { left: col * cell, top: row * cell, width: cell, height: cell },
          { backgroundColor: dark ? color.boardDark : color.boardLight },
        ]}
      >
        {lit.includes(`${file}${rank}`) && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: color.highlight }]} />
        )}
        {col === 0 && <Text style={[styles.rank, ink]}>{rank}</Text>}
        {row === 7 && <Text style={[styles.file, ink]}>{file}</Text>}
      </View>
    );
  });
});

interface Held {
  /** The position this belongs to, so moving on drops it. */
  fen: string;
  square: string;
  /** Selected before this touch, so letting go in place puts it down. */
  again: boolean;
  drag: { x: number; y: number; moved: boolean } | null;
}

export function Board({ fen, size, flipped, lastMove, slide, arrow, badge, legal, onMove }: Props) {
  const cell = size / 8;
  const [heldState, setHeld] = useState<Held | null>(null);
  const [promotingState, setPromoting] = useState<{ fen: string; from: string; to: string; dragged: boolean } | null>(null);
  const held = heldState?.fen === fen ? heldState : null;
  const promoting = promotingState?.fen === fen ? promotingState : null;
  const targets = held ? legal.filter((m) => m.from === held.square) : [];

  const tryMove = (from: string, to: string | null, dragged: boolean) => {
    const move = legal.find((m) => m.from === from && m.to === to);
    if (!move) return false;
    setHeld(null);
    if (move.promotes) setPromoting({ fen, from, to: move.to, dragged });
    else onMove(from, move.to, { dragged });
    return true;
  };
  const onGrant = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    setPromoting(null);
    const square = squareAt(x, y, cell, flipped);
    if (held && tryMove(held.square, square, false)) return;
    if (!square || !legal.some((m) => m.from === square)) return setHeld(null);
    setHeld({ fen, square, again: held?.square === square, drag: { x, y, moved: false } });
  };
  const onDrag = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    if (!held?.drag) return;
    // A small wobble is still a tap.
    const moved = held.drag.moved || Math.hypot(x - held.drag.x, y - held.drag.y) > 6;
    if (moved) setHeld({ ...held, drag: { x, y, moved } });
  };
  const onRelease = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    if (!held?.drag) return;
    if (held.drag.moved && tryMove(held.square, squareAt(x, y, cell, flipped), true)) return;
    setHeld(held.again && !held.drag.moved ? null : { ...held, drag: null });
  };

  const badgeAt = badge && point(badge.square, cell, flipped);
  const badgeSize = Math.max(20, cell * 0.44);
  return (
    <View style={{ width: size, height: size }} role="group" aria-label={`Chess board, position ${fen.split(' ')[0]}`}>
      <Squares cell={cell} flipped={flipped} lit={[lastMove?.from, lastMove?.to, held?.square].join(' ')} />
      {parseFen(fen).map(({ square, piece }) => {
        const dragging = !!held?.drag?.moved && held.square === square;
        const p = dragging
          ? { x: held.drag!.x - cell / 2, y: held.drag!.y - cell / 2 }
          : point(square, cell, flipped);
        const from = !dragging && slide?.to === square ? point(slide.from, cell, flipped) : p;
        const moving = from !== p;
        return (
          <Piece
            key={moving ? `${fen}${square}` : `${square}${piece}`}
            piece={piece}
            cell={cell}
            x={p.x}
            y={p.y}
            dx={from.x - p.x}
            dy={from.y - p.y}
            lifted={dragging}
          />
        );
      })}
      {arrow && !held && <Arrow {...arrow} cell={cell} flipped={flipped} />}
      {badge && badgeAt && !held && (
        <View
          pointerEvents="none"
          style={[
            styles.badge,
            {
              left: Math.min(size - badgeSize, badgeAt.x + cell - badgeSize * 0.65),
              top: Math.max(0, badgeAt.y - badgeSize * 0.35),
              width: badgeSize,
              height: badgeSize,
            },
          ]}
        >
          <LabelIcon label={badge.label} size={badgeSize} />
        </View>
      )}
      {targets.map(({ to }) => {
        const p = point(to, cell, flipped);
        const dot = cell * 0.3;
        return (
          <View key={to} style={[styles.abs, styles.target, { left: p.x, top: p.y, width: cell, height: cell }]}>
            <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: 'rgba(16, 21, 26, 0.45)' }} />
          </View>
        );
      })}
      <View
        style={[StyleSheet.absoluteFill, { zIndex: 6 }]}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => !held?.drag}
        onResponderGrant={onGrant}
        onResponderMove={onDrag}
        onResponderRelease={onRelease}
        onResponderTerminate={() => setHeld(null)}
      >
        {Platform.OS === 'web' &&
          // Dragging a piece must not scroll the page, but dragging anywhere else should.
          [...new Set(legal.map((m) => m.from))].map((square) => {
            const p = point(square, cell, flipped);
            return (
              <View key={square} style={[styles.abs, styles.grab, { left: p.x, top: p.y, width: cell, height: cell }]} />
            );
          })}
      </View>
      {promoting && (
        <View style={[styles.promotion, { top: size / 2 - cell * 0.75, left: cell * 1.25, width: cell * 5.5, height: cell * 1.5 }]}>
          {[['q', 'Queen'], ['r', 'Rook'], ['b', 'Bishop'], ['n', 'Knight']].map(([piece, name]) => (
            <Pressable
              key={piece}
              role="button"
              aria-label={name}
              onPress={() => {
                setPromoting(null);
                onMove(promoting.from, promoting.to, { promotion: piece, dragged: promoting.dragged });
              }}
            >
              <SvgXml xml={PIECES[fen.split(' ')[1] + piece]} width={cell * 1.2} height={cell * 1.2} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  rank: { position: 'absolute', top: 1, left: 2, fontWeight: '600' },
  file: { position: 'absolute', bottom: 0, right: 3, fontWeight: '600' },
  badge: { position: 'absolute', zIndex: 4 },
  target: { zIndex: 4, alignItems: 'center', justifyContent: 'center' },
  grab: { cursor: 'pointer', touchAction: 'none' } as ViewStyle,
  promotion: {
    position: 'absolute', zIndex: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly',
    borderRadius: 10, backgroundColor: '#b9c4cd', borderWidth: 2, borderColor: color.bg,
  },
});
