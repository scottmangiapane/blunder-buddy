import { router } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ScrollView, StyleSheet, Text, View } from 'react-native';
import { parseUci, SIDE } from '../core/squares';
import type { Color, Evaluation, Game } from '../core/types';
import { formatLine, isKeyMoment, jump, legalMoves, makeMove, play, START, step } from '../core/variation';
import { useReview } from '../state/useReview';
import { useVariation } from '../state/useVariation';
import { color } from '../theme';
import { Board } from '../components/Board';
import { BoardLayout, useArrowKeys, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { EVAL_BAR_WIDTH, EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { MoveCard } from '../components/MoveCard';
import { MoveControls } from '../components/MoveControls';
import { MOVE_ROW_HEIGHT, MoveList } from '../components/MoveList';
import { RetryError } from '../components/RetryError';
import { Summary } from '../components/Summary';

/** Moves whose better alternative is worth an arrow. */
const SHOW_BEST = ['good', 'inaccuracy', 'mistake', 'miss', 'blunder'];

interface Props {
  game: Game;
  saved: Evaluation[];
  startFlipped: boolean;
}

export function ReviewScreen({ game, saved, startFlipped }: Props) {
  const { wide, size } = useBoardSize();
  const { evals, review, progress, error, retry } = useReview(game, saved);
  const [nav, setNav] = useState(START);
  const { ply } = nav;
  const variation = useVariation(game, nav, { evals });
  const trying = nav.at
    ? { ...variation, move: nav.line[nav.at - 1], after: variation.evaluation, review: variation.reviews[nav.at - 1] }
    : null;
  const [flipped, setFlipped] = useState(startFlipped);
  const moveScroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const last = game.moves.length;
  const goTo = useCallback((target: number) => setNav((n) => jump(n, game, target)), [game]);
  const stepBy = useCallback((by: 1 | -1) => setNav((n) => step(n, game, by)), [game]);

  useArrowKeys({
    back: useCallback(() => stepBy(-1), [stepBy]),
    forward: useCallback(() => stepBy(1), [stepBy]),
    first: useCallback(() => goTo(0), [goTo]),
    last: useCallback(() => goTo(last), [goTo, last]),
  });

  useEffect(() => {
    if (wide) moveScroll.current?.scrollTo({ y: Math.max(0, (Math.ceil(ply / 2) - 2) * MOVE_ROW_HEIGHT), animated: true });
  }, [ply, wide]);

  const move = trying ? trying.move : game.moves[ply - 1];
  const moveReview = trying ? trying.review : review.moves[ply - 1];
  const before = trying ? trying.before : evals[ply - 1];
  const evaluation = trying ? trying.after : evals[ply];
  const fen = move ? move.after : game.startFen;
  const legal = useMemo(() => legalMoves(fen), [fen]);

  // While trying moves the arrow is the reply to expect; in the game it's what was better.
  const best = (trying ? trying.after : before)?.lines[0]?.pv[0];
  const arrow = best && moveReview && (trying || SHOW_BEST.includes(moveReview.label))
    ? parseUci(best)
    : undefined;

  const player = (side: Color) => {
    const { headers } = game;
    const name = (side === 'w' ? headers.White : headers.Black) || SIDE[side];
    const elo = side === 'w' ? headers.WhiteElo : headers.BlackElo;
    const clock = game.moves.slice(0, ply).findLast((m) => m.color === side)?.clock;
    return (
      <View style={[styles.player, { width: size + EVAL_BAR_WIDTH }]}>
        <View style={[styles.swatch, { backgroundColor: side === 'w' ? '#f1f3f4' : '#3a434d' }]} />
        <Text style={styles.playerName} numberOfLines={1}>
          {name}{elo && /\d/.test(elo) ? <Text style={styles.dim}> ({elo})</Text> : null}
        </Text>
        {clock && <Text style={styles.clock}>{clock.replace(/^0:/, '')}</Text>}
      </View>
    );
  };

  const board = (
    <View>
      {player(flipped ? 'w' : 'b')}
      <View style={{ flexDirection: 'row' }}>
        <EvalBar evaluation={evaluation} height={size} flipped={flipped} />
        <Board
          fen={fen}
          size={size}
          flipped={flipped}
          lastMove={move}
          slide={nav.slide}
          arrow={arrow}
          legal={legal}
          onMove={(from, to, { promotion, dragged }) => {
            const made = makeMove(fen, ply + nav.at + 1, from, to, promotion);
            if (made) setNav((n) => play(n, game, made, !dragged));
          }}
          badge={move && moveReview ? { square: move.to, label: moveReview.label } : undefined}
        />
      </View>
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
  const card = (
    <View style={{ gap: 8 }}>
      <MoveCard
        move={move}
        review={moveReview}
        before={before}
        opening={opening}
        trying={trying ? { after: trying.after, line: formatLine(nav.line.slice(0, nav.at)), failed: !!trying.error } : undefined}
      />
      {trying ? (
        <Button title="Back to game" onPress={() => goTo(ply)} style={styles.context} />
      ) : (
        <Button
          title={keyTitle}
          disabled={!keyPlies.length || (keyPlies.length === 1 && keyPlies[0] === ply)}
          onPress={() => goTo(nextKey ?? keyPlies[0])}
          style={styles.context}
        />
      )}
    </View>
  );
  const graph = <EvalGraph evals={evals} moves={review.moves} ply={ply} onSelect={goTo} />;
  const moves = <MoveList moves={game.moves} reviews={review.moves} ply={ply} onSelect={goTo} />;
  const summary = <Summary game={game} review={review} compact={wide} />;
  const controls = (
    <MoveControls
      first="First move"
      atStart={ply === 0 && !trying}
      atEnd={trying ? nav.at === nav.line.length : ply === last}
      onFlip={() => setFlipped(!flipped)}
      onFirst={() => goTo(0)}
      onBack={() => stepBy(-1)}
      onForward={() => stepBy(1)}
    />
  );
  const header = (
    <View style={styles.header}>
      <Button title="New game" onPress={() => router.replace('/')} style={styles.back} />
      <Text style={styles.opening} numberOfLines={1}>{opening ?? ''}</Text>
    </View>
  );

  return (
    <BoardLayout wide={wide} height={size + 72} header={header} board={board} moves={moves} movesRef={moveScroll} controls={controls}>
      {status}
      {card}
      {graph}
      {summary}
    </BoardLayout>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  context: { minHeight: 44 },
  back: { minHeight: 40, paddingHorizontal: 14 },
  opening: { flex: 1, color: color.dim, fontSize: 14 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 8 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: '#7b8793' },
  playerName: { flex: 1, color: color.text, fontSize: 15, fontWeight: '600' },
  dim: { color: color.dim, fontWeight: '400' },
  clock: { color: color.dim, fontSize: 14, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: color.raised, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: color.accent },
});
