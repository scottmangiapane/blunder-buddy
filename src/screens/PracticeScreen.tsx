import { router, useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GOOD_LOSS, MISTAKE_LOSS, reviewMove } from '../core/classify';
import { shortDate } from '../core/dates';
import { parseGame } from '../core/pgn';
import { SIDE } from '../core/squares';
import type { Evaluation } from '../core/types';
import { evaluationAfter } from '../core/variation';
import { openShared } from '../state/games';
import { record, type Puzzle } from '../state/practice';
import { useExplorer } from '../state/useExplorer';
import { useVariation } from '../state/useVariation';
import { STACK_GAP, textStyle } from '../theme';
import { BoardLayout, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { ExplorerBoard } from '../components/ExplorerBoard';
import { BestWas, PreviewCard } from '../components/LineCards';
import { MoveCard } from '../components/MoveCard';
import { RetryError } from '../components/RetryError';

interface Props {
  puzzle: Puzzle;
  /** How many are left, or how the search for them is going. */
  status: string;
  onNext: () => void;
}

/** One of the person's own mistakes, in the game it's from, to find a better move for. */
export function PracticeScreen({ puzzle, status, onNext }: Props) {
  const { id, pgn, ply, before, after, player, opponent, time } = puzzle;
  const { wide, size } = useBoardSize();
  const focused = useIsFocused();
  const game = useMemo(() => parseGame(pgn), [pgn]);
  const explorer = useExplorer(game, ply);
  const { nav, move, preview, goTo, watch } = explorer;
  const [shown, setShown] = useState(false);

  /** What's already known about the game, by ply. */
  const evals = useMemo(() => {
    const known: (Evaluation | undefined)[] = [];
    known[ply] = before;
    known[ply + 1] = after;
    return known;
  }, [ply, before, after]);
  const mistake = game.moves[ply];
  const tried = nav.at > 0 || nav.ply > ply;
  /** The good moves are known too, so they're right straight away. */
  const known = !tried ? before : nav.at ? move && evaluationAfter(before, move.uci) : after;
  const variation = useVariation(game, nav, { evals, active: focused && !preview && !known });
  const evaluation = known ?? variation.evaluation;
  const review = !tried || !move ? undefined
    : known ? reviewMove({ move, before, after: known, prev: game.moves[ply - 1] }) : variation.reviews[0];

  /** Not only by the best move, because others can be as good. */
  const solved = !!review && review.loss <= GOOD_LOSS;
  /** Neither right nor wrong. */
  const close = !!review && !solved && review.loss <= MISTAKE_LOSS;
  const graded = !!review && !preview && !close;
  const over = solved || shown;
  // Not on Next, because the person may leave first.
  useEffect(() => {
    if (graded) record(id, solved);
  }, [id, graded, solved]);

  const [best] = before.lines;
  const showBest = () => watch('The best line', best, tried);
  const showAnswer = () => {
    record(id, false, true);
    setShown(true);
    showBest();
  };
  const when = `against ${opponent} on ${shortDate(new Date(time))}`;
  // Naming their move any sooner would give away that it's wrong.
  const from = review && move?.uci === mistake.uci ? 'You played this in the game too.'
    : over ? `You played ${mistake.san} ${when}.` : `From your game ${when}.`;
  const reviewGame = async () => router.push(`${await openShared(pgn, player)}?move=${ply + 1}`);

  return (
    <BoardLayout
      wide={wide}
      height={size}
      heading={{ title: 'Practice your mistakes', detail: status }}
      board={
        <ExplorerBoard
          // One move at a time: it has to be taken back before another.
          explorer={tried || over ? { ...explorer, legal: [] } : explorer}
          size={size}
          flipped={mistake.color === 'b'}
          evaluation={evaluation}
          arrow={over && !tried ? best : undefined}
          label={review?.label}
        />
      }
      controls={
        <View style={styles.row}>
          {over ? (
            <>
              <Button title="Review game" onPress={() => void reviewGame()} style={styles.button} />
              <Button title="Next" primary onPress={onNext} style={styles.button} />
            </>
          ) : (
            <>
              <Button title="Show answer" onPress={showAnswer} style={styles.button} />
              {tried && <Button title="Try again" primary disabled={!review} onPress={() => goTo(ply)} style={styles.button} />}
            </>
          )}
        </View>
      }
    >
      {preview ? <PreviewCard preview={{ ...preview, backTitle: 'Back to puzzle' }} /> : (
        <>
          {tried ? (
            // The best move is a secret until it's over.
            <MoveCard move={move} review={review} before={over ? before : undefined} after={evaluation} onWatch={watch} />
          ) : (
            <View style={styles.card}>
              <Text style={textStyle.title}>{over ? 'The answer' : `Find a better move for ${SIDE[mistake.color]}`}</Text>
              {over && <View style={styles.row}><BestWas move={mistake} line={best} onWatch={showBest} /></View>}
            </View>
          )}
          {variation.error && <RetryError message={variation.error} onRetry={variation.retry} />}
          <Text style={textStyle.detail}>{close && !over ? 'Close, but there’s something better.' : from}</Text>
        </>
      )}
    </BoardLayout>
  );
}

const styles = StyleSheet.create({
  // As tall as a move's card, so nothing jumps.
  card: { minHeight: 76, gap: 8, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: STACK_GAP },
  button: { flex: 1 },
});
