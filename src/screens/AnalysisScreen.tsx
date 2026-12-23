import { router, useIsFocused } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pvToSan } from '../core/pgn';
import { positionLink } from '../core/position';
import { otherSide, parseUci, SIDE, turnOf } from '../core/squares';
import type { Color, Game } from '../core/types';
import { betterMove, endOf, legalMoves, makeMove, play, START, walk } from '../core/variation';
import { useVariation } from '../state/useVariation';
import { color, LABELS } from '../theme';
import { Board } from '../components/Board';
import { BoardLayout, useArrowKeys, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { EngineLines } from '../components/EngineLines';
import { EvalBar } from '../components/EvalBar';
import { MoveControls } from '../components/MoveControls';
import { MoveList } from '../components/MoveList';
import { RetryError } from '../components/RetryError';

/** Explores from one position. It's a game with no moves, where everything is a line being tried. */
export function AnalysisScreen({ startFen, side: bottom = turnOf(startFen) }: { startFen: string; side?: Color }) {
  const { wide, size } = useBoardSize();
  const focused = useIsFocused();
  const [nav, setNav] = useState(START);
  const [flipped, setFlipped] = useState(bottom === 'b');
  const game = useMemo<Game>(() => ({ pgn: '', headers: {}, startFen, moves: [] }), [startFen]);
  const { evaluation, before, searching, reviews, error, retry } = useVariation(game, nav, { deep: true, active: focused });

  const { at, line } = nav;
  const move = line[at - 1];
  const review = reviews[at - 1];
  const fen = move ? move.after : startFen;
  const legal = useMemo(() => legalMoves(fen), [fen]);
  const end = useMemo(() => endOf(fen), [fen]);
  const side = turnOf(fen);

  const back = useCallback(() => setNav((n) => walk(n, n.at - 1)), []);
  const forward = useCallback(() => setNav((n) => walk(n, n.at + 1)), []);
  const first = useCallback(() => setNav((n) => walk(n, 0)), []);
  const last = useCallback(() => setNav((n) => walk(n, n.line.length)), []);
  useArrowKeys({ back, forward, first, last }, focused);

  const tryMove = (from: string, to: string, promotion?: string, dragged = false) => {
    const made = makeMove(fen, at + 1, from, to, promotion);
    if (made) setNav((n) => play(n, game, made, !dragged));
  };

  const better = move && review && betterMove(move, before);
  const best = evaluation?.lines[0]?.pv[0];
  const info = review && LABELS[review.label];
  const turn = end === 'checkmate'
    ? `Checkmate. ${SIDE[otherSide(side)]} wins.`
    : end === 'draw' ? 'Draw.' : `${SIDE[side]} to move`;

  return (
    <BoardLayout
      wide={wide}
      height={size}
      header={
        <View style={styles.row}>
          <Button title="Home" onPress={() => router.replace('/')} style={styles.small} />
          <Button title="Edit position" onPress={() => router.push(positionLink('setup', fen, flipped ? 'b' : 'w'))} style={styles.small} />
        </View>
      }
      board={
        <View style={{ flexDirection: 'row' }}>
          <EvalBar evaluation={evaluation} height={size} flipped={flipped} />
          <Board
            fen={fen}
            size={size}
            flipped={flipped}
            lastMove={move}
            slide={nav.slide}
            arrow={best ? parseUci(best) : undefined}
            legal={legal}
            onMove={(from, to, { promotion, dragged }) => tryMove(from, to, promotion, dragged)}
            badge={move && review ? { square: move.to, label: review.label } : undefined}
          />
        </View>
      }
      moves={line.length ? <MoveList moves={line} reviews={reviews} ply={at} onSelect={(n) => setNav((v) => walk(v, n))} /> : undefined}
      controls={
        <MoveControls
          first="First position"
          atStart={!at}
          atEnd={at === line.length}
          onFlip={() => setFlipped(!flipped)}
          onFirst={first}
          onBack={back}
          onForward={forward}
        />
      }
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          {move ? <>{move.san} <Text style={{ color: info?.color ?? color.dim }}>{info?.phrase ?? (error ? '' : 'is being analyzed…')}</Text></> : turn}
        </Text>
        <Text style={styles.detail}>{move ? `${better ? `Best was ${pvToSan(move.before, better.pv, 1)[0]}. ` : ''}${turn}` : end ? 'There’s nothing to analyze here.' : 'Move either side’s pieces to try ideas.'}</Text>
      </View>
      {error ? (
        <RetryError message={error} onRetry={retry} />
      ) : end ? null : (
        <EngineLines
          fen={fen}
          evaluation={evaluation}
          count={Math.min(3, legal.length)}
          searching={searching}
          onPlay={(uci) => {
            const { from, to, promotion } = parseUci(uci);
            tryMove(from, to, promotion);
          }}
        />
      )}
    </BoardLayout>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  small: { minHeight: 40, paddingHorizontal: 14 },
  card: { gap: 3, paddingTop: 4 },
  title: { color: color.text, fontSize: 18, fontWeight: '700' },
  detail: { color: color.dim, fontSize: 15, lineHeight: 21 },
});
