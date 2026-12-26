import { router, useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { positionLink } from '../core/position';
import { otherSide, parseUci, SIDE, turnOf } from '../core/squares';
import type { Color, Game } from '../core/types';
import { betterMove, endOf } from '../core/variation';
import { editAgain } from '../state/editAgain';
import { useExplorer } from '../state/useExplorer';
import { usePageBelow } from '../state/usePageBelow';
import { useVariation } from '../state/useVariation';
import { STACK_GAP, textStyle } from '../theme';
import { BoardLayout, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { EngineLines } from '../components/EngineLines';
import { ExplorerBoard } from '../components/ExplorerBoard';
import { BestWas, MoveTitle, PreviewCard } from '../components/LineCards';
import { MoveControls } from '../components/MoveControls';
import { MoveList } from '../components/MoveList';
import { RetryError } from '../components/RetryError';

/** Explores from one position. It's a game with no moves, where everything is a line being tried. */
export function AnalysisScreen({ startFen, side: bottom = turnOf(startFen) }: { startFen: string; side?: Color }) {
  const { wide, size } = useBoardSize();
  const focused = useIsFocused();
  const pageBelow = usePageBelow();
  const [flipped, setFlipped] = useState(bottom === 'b');
  const game = useMemo<Game>(() => ({ pgn: '', headers: {}, startFen, moves: [] }), [startFen]);
  const explorer = useExplorer(game);
  const { nav, move, fen, legal, preview, controls, goTo, play, watch } = explorer;
  const { evaluation, before, searching, reviews, error, retry } = useVariation(game, nav, { deep: true, active: focused && !preview });

  const { at, line } = nav;
  const review = reviews[at - 1];
  const end = useMemo(() => endOf(fen), [fen]);
  const side = turnOf(fen);

  const better = move && review && betterMove(move, before);
  const turn = end === 'checkmate'
    ? `Checkmate. ${SIDE[otherSide(side)]} wins.`
    : end === 'draw' ? 'Draw.' : `${SIDE[side]} to move`;

  /** Goes back to the position editor if that's where this came from, so that the two don't pile up. */
  const edit = () => {
    const link = positionLink('setup', fen, flipped ? 'b' : 'w');
    if (pageBelow !== 'setup') return router.push(link);
    if (fen !== startFen) editAgain(link); // otherwise it still has this position, and any photo
    router.back();
  };

  return (
    <BoardLayout
      wide={wide}
      height={size}
      heading={{ title: 'Analysis board', action: <Button title="Edit position" onPress={edit} small /> }}
      board={
        <ExplorerBoard
          explorer={explorer}
          size={size}
          flipped={flipped}
          evaluation={evaluation}
          arrow={evaluation?.lines[0]}
          label={review?.label}
        />
      }
      moves={line.length ? <MoveList moves={line} reviews={reviews} ply={at} onSelect={goTo} /> : undefined}
      controls={<MoveControls controls={controls} first="First position" onFlip={() => setFlipped(!flipped)} />}
    >
      {preview ? <PreviewCard preview={preview} /> : (
        <>
          <View style={styles.card}>
            <View style={styles.about}>
              {move ? <MoveTitle move={move} review={review} pending={error ? '' : 'is being analyzed…'} /> : <Text style={textStyle.title}>{turn}</Text>}
              <Text style={textStyle.detail}>{move ? turn : end ? 'There’s nothing to analyze here.' : 'Move either side’s pieces to try ideas.'}</Text>
            </View>
            {better && <BestWas move={move} line={better} onWatch={watch} style={styles.better} />}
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
                play(from, to, promotion);
              }}
              onWatch={(engineLine) => watch('The engine’s line', engineLine)}
            />
          )}
        </>
      )}
    </BoardLayout>
  );
}

const styles = StyleSheet.create({
  // As tall as the button that can appear, so nothing moves.
  card: { flexDirection: 'row', alignItems: 'center', gap: STACK_GAP, minHeight: 52, paddingTop: 4 },
  about: { flex: 1, gap: 4 },
  better: { flexGrow: 0, flexShrink: 0, flexBasis: 140 },
});
