import { useIsFocused } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { type ScrollView, StyleSheet, Text, View } from 'react-native';
import { SIDE } from '../core/squares';
import type { Color, Evaluation, Game } from '../core/types';
import { betterMove, formatLine, isKeyMoment } from '../core/variation';
import { useExplorer } from '../state/useExplorer';
import { useReview } from '../state/useReview';
import { useVariation } from '../state/useVariation';
import { color, STACK_GAP } from '../theme';
import { BoardLayout, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { EVAL_BAR_WIDTH } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { ExplorerBoard } from '../components/ExplorerBoard';
import { PreviewCard } from '../components/LineCards';
import { MoveCard } from '../components/MoveCard';
import { MoveControls } from '../components/MoveControls';
import { MOVE_ROW_HEIGHT, MoveList } from '../components/MoveList';
import { RetryError } from '../components/RetryError';
import { Summary } from '../components/Summary';
import { Swatch } from '../components/Swatch';

interface Props {
  game: Game;
  saved: Evaluation[];
  startFlipped: boolean;
}

export function ReviewScreen({ game, saved, startFlipped }: Props) {
  const { wide, size } = useBoardSize();
  const focused = useIsFocused();
  const { evals, review, progress, error, retry } = useReview(game, saved, focused);
  const explorer = useExplorer(game);
  const { nav, move, preview, controls, goTo, watch } = explorer;
  const { ply } = nav;
  const variation = useVariation(game, nav, { evals, active: focused && !preview });
  const trying = nav.at > 0;
  const [flipped, setFlipped] = useState(startFlipped);
  const moveScroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (wide) moveScroll.current?.scrollTo({ y: Math.max(0, (Math.ceil(ply / 2) - 2) * MOVE_ROW_HEIGHT), animated: true });
  }, [ply, wide]);

  const moveReview = trying ? variation.reviews[nav.at - 1] : review.moves[ply - 1];
  const before = trying ? variation.before : evals[ply - 1];
  const evaluation = trying ? variation.evaluation : evals[ply];
  // While trying moves the arrow is the reply to expect; in the game it's what was better, if anything.
  const best = trying ? evaluation?.lines[0] : move && betterMove(move, before);

  const player = (side: Color) => {
    const { headers } = game;
    const name = (side === 'w' ? headers.White : headers.Black) || SIDE[side];
    const elo = side === 'w' ? headers.WhiteElo : headers.BlackElo;
    const clock = game.moves.slice(0, ply).findLast((m) => m.color === side)?.clock;
    const accuracy = review.accuracy?.[side];
    return (
      <View style={[styles.player, { width: size + EVAL_BAR_WIDTH }]}>
        <Swatch side={side} />
        <Text style={styles.playerName} numberOfLines={1}>
          {name}{elo && /\d/.test(elo) ? <Text style={styles.dim}> ({elo})</Text> : null}
        </Text>
        {accuracy !== undefined && <Text style={styles.accuracy}>{accuracy.toFixed(1)}% accuracy</Text>}
        {clock && <Text style={styles.clock}>{clock.replace(/^0:/, '')}</Text>}
      </View>
    );
  };

  const board = (
    <View>
      {player(flipped ? 'w' : 'b')}
      <ExplorerBoard
        explorer={explorer}
        size={size}
        flipped={flipped}
        evaluation={evaluation}
        arrow={moveReview && best}
        label={moveReview?.label}
      />
      {player(flipped ? 'b' : 'w')}
    </View>
  );

  const status = error ? (
    <RetryError message={error} onRetry={retry} />
  ) : progress < 1 ? (
    <View role="progressbar" aria-label="Analyzing" aria-valuenow={Math.round(progress * 100)} style={styles.track}>
      <View style={[styles.fill, { width: `${progress * 100}%` }]} />
    </View>
  ) : null;

  const opening = review.opening && `${review.opening.name} (${review.opening.eco})`;
  const keyPlies = review.moves.flatMap((m, i) => (isKeyMoment(m) ? [i + 1] : []));
  const nextKey = keyPlies.find((p) => p > ply);
  const keyTitle = nextKey
    ? `Next key moment (${keyPlies.filter((p) => p > ply).length} left)`
    : keyPlies.length
      ? 'Back to first key moment'
      : progress < 1 && !error ? 'Finding key moments…' : 'No key moments';
  const card = preview ? (
    <PreviewCard preview={preview} />
  ) : (
    <View style={{ gap: STACK_GAP }}>
      <MoveCard
        move={move}
        review={moveReview}
        before={before}
        after={evaluation}
        onWatch={watch}
        trying={trying ? { line: formatLine(nav.line.slice(0, nav.at)), failed: !!variation.error, onBack: () => goTo(ply) } : undefined}
      />
      {!trying && (
        <Button
          title={keyTitle}
          disabled={!keyPlies.length || (keyPlies.length === 1 && keyPlies[0] === ply)}
          onPress={() => goTo(nextKey ?? keyPlies[0])}
          small
        />
      )}
    </View>
  );
  const graph = <EvalGraph evals={evals} moves={review.moves} ply={ply} onSelect={goTo} />;
  const moves = <MoveList moves={game.moves} reviews={review.moves} ply={ply} onSelect={goTo} />;
  const summary = <Summary game={game} review={review} compact={wide} />;
  const buttons = <MoveControls controls={controls} first="First move" onFlip={() => setFlipped(!flipped)} />;
  const header = <Text style={styles.opening} numberOfLines={2}>{opening ?? ''}</Text>;

  return (
    <BoardLayout wide={wide} height={size + 72} header={header} compact board={board} moves={moves} movesRef={moveScroll} controls={buttons}>
      {status}
      {card}
      {graph}
      {summary}
    </BoardLayout>
  );
}

const styles = StyleSheet.create({
  opening: { flexShrink: 1, color: color.dim, fontSize: 14, lineHeight: 18 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 8 },
  playerName: { flex: 1, color: color.text, fontSize: 15, fontWeight: '600' },
  dim: { color: color.dim, fontWeight: '400' },
  accuracy: { color: color.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  clock: { color: color.dim, fontSize: 14, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: color.raised, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: color.accent },
});
