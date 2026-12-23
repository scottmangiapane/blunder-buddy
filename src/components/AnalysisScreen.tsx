import { router, useIsFocused } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fenHash } from '../core/position';
import type { Game } from '../core/types';
import { endOf, legalMoves, makeMove, play, START, walk } from '../core/variation';
import { useAnalysis } from '../state/useAnalysis';
import { color, LABELS } from '../theme';
import { Board } from './Board';
import { BoardLayout, useArrowKeys, useBoardSize } from './BoardLayout';
import { Button } from './Button';
import { EngineLines } from './EngineLines';
import { EvalBar } from './EvalBar';
import { MoveList } from './MoveList';

/** Explores from one position. It's a game with no moves, where everything is a line being tried. */
export function AnalysisScreen({ startFen }: { startFen: string }) {
  const { wide, size } = useBoardSize();
  const focused = useIsFocused();
  const [nav, setNav] = useState(START);
  const [flipped, setFlipped] = useState(startFen.split(' ')[1] === 'b');
  const game = useMemo<Game>(() => ({ pgn: '', headers: {}, startFen, moves: [] }), [startFen]);
  const { evaluation, searching, reviews, error, retry } = useAnalysis(startFen, nav, focused);

  const { at, line } = nav;
  const move = line[at - 1];
  const review = reviews[at - 1];
  const fen = move ? move.after : startFen;
  const legal = useMemo(() => legalMoves(fen), [fen]);
  const end = useMemo(() => endOf(fen), [fen]);
  const whiteToMove = fen.split(' ')[1] === 'w';

  const back = useCallback(() => setNav((n) => walk(n, n.at - 1)), []);
  const forward = useCallback(() => setNav((n) => walk(n, n.at + 1)), []);
  const first = useCallback(() => setNav((n) => walk(n, 0)), []);
  const last = useCallback(() => setNav((n) => walk(n, n.line.length)), []);
  useArrowKeys({ back, forward, first, last }, focused);

  const tryMove = (from: string, to: string, promotion?: string, dragged = false) => {
    const made = makeMove(fen, at + 1, from, to, promotion);
    if (made) setNav((n) => play(n, game, made, !dragged));
  };

  const best = evaluation?.lines[0]?.pv[0];
  const info = review && LABELS[review.label];
  const turn = end === 'checkmate'
    ? `Checkmate. ${whiteToMove ? 'Black' : 'White'} wins.`
    : end === 'draw' ? 'Draw.' : `${whiteToMove ? 'White' : 'Black'} to move`;

  return (
    <BoardLayout
      wide={wide}
      height={size}
      header={
        <View style={styles.row}>
          <Button title="Home" onPress={() => router.replace('/')} style={styles.small} />
          <Button title="Edit position" onPress={() => router.push(`/setup${fenHash(fen) as `#${string}`}`)} style={styles.small} />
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
            arrow={best ? { from: best.slice(0, 2), to: best.slice(2, 4) } : undefined}
            legal={legal}
            onMove={(from, to, { promotion, dragged }) => tryMove(from, to, promotion, dragged)}
            badge={move && review ? { square: move.to, label: review.label } : undefined}
          />
        </View>
      }
      moves={line.length ? <MoveList moves={line} reviews={reviews} ply={at} onSelect={(n) => setNav((v) => walk(v, n))} /> : undefined}
      controls={
        <View style={styles.controls}>
          <Button icon="flip" title="Flip board" onPress={() => setFlipped(!flipped)} style={styles.control} />
          <Button icon="first" title="First position" disabled={!at} onPress={first} style={styles.control} />
          <Button icon="previous" title="Previous move" disabled={!at} onPress={back} style={styles.control} />
          <Button icon="next" title="Next move" primary disabled={at === line.length} onPress={forward} style={{ ...styles.control, flex: 2 }} />
        </View>
      }
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          {move ? <>{move.san} <Text style={{ color: info?.color ?? color.dim }}>{info?.phrase ?? (error ? '' : 'is being analyzed…')}</Text></> : turn}
        </Text>
        <Text style={styles.detail}>{move ? turn : end ? 'There’s nothing to analyze here.' : 'Move either side’s pieces to try ideas.'}</Text>
      </View>
      {error ? (
        <View style={{ gap: 10 }}>
          <Text role="alert" style={styles.error}>{error}</Text>
          <Button title="Try again" onPress={retry} />
        </View>
      ) : end ? null : (
        <EngineLines
          fen={fen}
          evaluation={evaluation}
          count={Math.min(3, legal.length)}
          searching={searching}
          onPlay={(uci) => tryMove(uci.slice(0, 2), uci.slice(2, 4), uci[4])}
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
  error: { color: color.danger, fontSize: 15 },
  controls: { flexDirection: 'row', gap: 8 },
  control: { flex: 1, paddingHorizontal: 0 },
});
