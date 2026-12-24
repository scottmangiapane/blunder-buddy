import { View } from 'react-native';
import { parseUci } from '../core/squares';
import type { Evaluation, Label, Line } from '../core/types';
import type { Explorer } from '../state/useExplorer';
import { Board } from './Board';
import { EvalBar } from './EvalBar';

interface Props {
  explorer: Explorer;
  size: number;
  flipped: boolean;
  evaluation?: Evaluation;
  /** Its first move gets an arrow. */
  arrow?: Line;
  /** Of the last move. */
  label?: Label;
}

/** The board with its evaluation bar. While a line is being watched, it shows only that. */
export function ExplorerBoard({ explorer, size, flipped, evaluation, arrow, label }: Props) {
  const { preview, move, fen, legal, slide, play } = explorer;
  return (
    <View style={{ flexDirection: 'row' }}>
      <EvalBar evaluation={preview?.line ?? evaluation} height={size} flipped={flipped} />
      <Board
        fen={fen}
        size={size}
        flipped={flipped}
        lastMove={move}
        slide={slide}
        arrow={arrow && !preview ? parseUci(arrow.pv[0]) : undefined}
        legal={legal}
        onMove={(from, to, { promotion, dragged }) => play(from, to, promotion, !dragged)}
        badge={move && label && !preview ? { square: move.to, label } : undefined}
      />
    </View>
  );
}
