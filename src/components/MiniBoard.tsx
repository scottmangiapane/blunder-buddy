import { memo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { parsePieces } from '../core/squares';
import { color, RADIUS } from '../theme';
import { point } from './boardGeometry';
import { PIECES } from './pieces';

/** The size of a square in the pieces' own drawings. */
const CELL = 45;

/** Every other square, in one shape. */
const DARK = Array.from({ length: 32 }, (_, i) => {
  const row = i >> 2;
  return `M${((i % 4) * 2 + ((row + 1) % 2)) * CELL} ${row * CELL}h${CELL}v${CELL}h-${CELL}z`;
}).join('');

function draw(fen: string, flipped: boolean): string {
  const pieces = Object.entries(parsePieces(fen)).map(([square, piece]) => {
    const { x, y } = point(square, CELL, flipped);
    return `<g transform="translate(${x} ${y})">${PIECES[piece].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
  });
  return `<svg viewBox="0 0 ${CELL * 8} ${CELL * 8}"><path fill="${color.boardDark}" d="${DARK}"/>${pieces.join('')}</svg>`;
}

/** A small picture of a position, or an empty board if it isn't known. It's one drawing, because lists have a lot of them. */
export const MiniBoard = memo(function MiniBoard({ fen = '', size, flipped }: { fen?: string; size: number; flipped: boolean }) {
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: RADIUS.inner, overflow: 'hidden', backgroundColor: color.boardLight }}>
      <SvgXml xml={draw(fen, flipped)} width={size} height={size} />
    </View>
  );
});
