import { memo, useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';
import type { Label } from '../core/types';
import { color, LABELS } from '../theme';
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
}

const FILES = 'abcdefgh';

function point(square: string, cell: number, flipped: boolean) {
  const file = FILES.indexOf(square[0]);
  const rank = Number(square[1]) - 1;
  return { x: (flipped ? 7 - file : file) * cell, y: (flipped ? rank : 7 - rank) * cell };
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

const Piece = memo(function Piece(props: { piece: string; cell: number; x: number; y: number; dx: number; dy: number }) {
  const { piece, cell, x, y, dx, dy } = props;
  const [progress] = useState(() => new Animated.Value(dx || dy ? 1 : 0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 0, duration: 140, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [progress]);
  const shift = (d: number) => progress.interpolate({ inputRange: [0, 1], outputRange: [0, d] });
  return (
    <Animated.View
      style={[
        styles.abs,
        { left: x, top: y, width: cell, height: cell, zIndex: dx || dy ? 2 : 1 },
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

export function Board({ fen, size, flipped, lastMove, slide, arrow, badge }: Props) {
  const cell = size / 8;
  const badgeAt = badge && point(badge.square, cell, flipped);
  const badgeSize = Math.max(20, cell * 0.44);
  return (
    <View style={{ width: size, height: size }} role="img" aria-label={`Chess board, position ${fen.split(' ')[0]}`}>
      {Array.from({ length: 64 }, (_, i) => {
        const [col, row] = [i % 8, i >> 3];
        const file = FILES[flipped ? 7 - col : col];
        const rank = flipped ? row + 1 : 8 - row;
        const dark = (col + row) % 2 === 1;
        const lit = lastMove && [lastMove.from, lastMove.to].includes(`${file}${rank}`);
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
            {lit && <View style={[StyleSheet.absoluteFill, { backgroundColor: color.highlight }]} />}
            {col === 0 && <Text style={[styles.rank, ink]}>{rank}</Text>}
            {row === 7 && <Text style={[styles.file, ink]}>{file}</Text>}
          </View>
        );
      })}
      {parseFen(fen).map(({ square, piece }) => {
        const p = point(square, cell, flipped);
        const from = slide?.to === square ? point(slide.from, cell, flipped) : p;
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
          />
        );
      })}
      {arrow && <Arrow {...arrow} cell={cell} flipped={flipped} />}
      {badge && badgeAt && (
        <View
          pointerEvents="none"
          style={[
            styles.badge,
            {
              left: Math.min(size - badgeSize, badgeAt.x + cell - badgeSize * 0.65),
              top: Math.max(0, badgeAt.y - badgeSize * 0.35),
              width: badgeSize,
              height: badgeSize,
              borderRadius: badgeSize / 2,
              backgroundColor: LABELS[badge.label].color,
            },
          ]}
        >
          <Text style={[styles.badgeText, { fontSize: badgeSize * 0.55, lineHeight: badgeSize }]}>
            {LABELS[badge.label].glyph}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  rank: { position: 'absolute', top: 1, left: 2, fontWeight: '600' },
  file: { position: 'absolute', bottom: 0, right: 3, fontWeight: '600' },
  badge: { position: 'absolute', zIndex: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#10151a', fontWeight: '800', textAlign: 'center' },
});
