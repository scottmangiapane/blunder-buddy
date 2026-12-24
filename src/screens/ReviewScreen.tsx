import { useIsFocused } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { type ScrollView, StyleSheet, Text, View } from 'react-native';
import { parseUci, SIDE } from '../core/squares';
import type { Color, Evaluation, Game, Line } from '../core/types';
import { betterMove, formatLine, isKeyMoment, jump, legalMoves, lineMoves, makeMove, play, START, step } from '../core/variation';
import { usePreview } from '../state/usePreview';
import { useReview } from '../state/useReview';
import { useVariation } from '../state/useVariation';
import { color } from '../theme';
import { Board } from '../components/Board';
import { BoardLayout, useArrowKeys, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { EVAL_BAR_WIDTH, EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { PreviewCard } from '../components/LineCards';
import { MoveCard } from '../components/MoveCard';
import { MoveControls } from '../components/MoveControls';
import { MOVE_ROW_HEIGHT, MoveList } from '../components/MoveList';
import { RetryError } from '../components/RetryError';
import { Summary } from '../components/Summary';

interface Props {
  game: Game;
  saved: Evaluation[];
  startFlipped: boolean;
}

export function ReviewScreen({ game, saved, startFlipped }: Props) {
  const { wide, size } = useBoardSize();
  const focused = useIsFocused();
  const { evals, review, progress, error, retry } = useReview(game, saved, focused);
  const [nav, setNav] = useState(START);
  const { ply } = nav;
  const { preview, show, toggle, seek, clear, close } = usePreview(nav, setNav);
  const variation = useVariation(game, nav, { evals, active: focused && !preview });
  const trying = nav.at && !preview
    ? { ...variation, move: nav.line[nav.at - 1], after: variation.evaluation, review: variation.reviews[nav.at - 1] }
    : null;
  const [flipped, setFlipped] = useState(startFlipped);
  const moveScroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const last = game.moves.length;
  const goTo = (target: number) => {
    clear();
    setNav((n) => jump(n, game, target));
  };
  // While a line plays, the same buttons and keys move through it.
  const controls = preview
    ? { back: () => seek(nav.at - 1), forward: () => seek(nav.at + 1), first: () => seek(0), last: () => seek(nav.line.length) }
    : {
        back: () => setNav((n) => step(n, game, -1)),
        forward: () => setNav((n) => step(n, game, 1)),
        first: () => goTo(0),
        last: () => goTo(last),
      };

  useArrowKeys(controls, focused);

  useEffect(() => {
    if (wide) moveScroll.current?.scrollTo({ y: Math.max(0, (Math.ceil(ply / 2) - 2) * MOVE_ROW_HEIGHT), animated: true });
  }, [ply, wide]);

  const move = nav.at ? nav.line[nav.at - 1] : game.moves[ply - 1];
  const moveReview = preview ? undefined : trying ? trying.review : review.moves[ply - 1];
  const before = trying ? trying.before : evals[ply - 1];
  const evaluation = preview ? preview.evaluation : trying ? trying.after : evals[ply];
  const fen = move ? move.after : game.startFen;
  const legal = useMemo(() => legalMoves(fen), [fen]);

  // While trying moves the arrow is the reply to expect; in the game it's what was better, if anything.
  const best = trying ? trying.after?.lines[0] : move && betterMove(move, before);
  const arrow = best && moveReview ? parseUci(best.pv[0]) : undefined;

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
            if (!made) return;
            clear();
            setNav((n) => play(n, game, made, !dragged));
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
  const watch = (title: string, line: Line, instead: boolean) => {
    if (!move) return;
    const moves = lineMoves(instead ? move.before : move.after, ply + nav.at + (instead ? 0 : 1), line);
    show(title, moves, instead ? move : null, instead ? before : evaluation);
  };
  const card = preview ? (
    <PreviewCard
      title={preview.title}
      moves={nav.line.slice(preview.start)}
      at={nav.at - preview.start}
      playing={preview.playing}
      ended={preview.ended}
      back={preview.home.at ? 'Back to your move' : 'Back to game'}
      onBack={close}
      onToggle={toggle}
    />
  ) : (
    <View style={{ gap: 8 }}>
      <MoveCard
        move={move}
        review={moveReview}
        before={before}
        after={evaluation}
        onWatch={watch}
        trying={trying ? { line: formatLine(nav.line.slice(0, nav.at)), failed: !!trying.error, onBack: () => goTo(ply) } : undefined}
      />
      {!trying && (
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
  const buttons = (
    <MoveControls
      first="First move"
      atStart={preview ? nav.at === preview.start : ply === 0 && !trying}
      atEnd={nav.at || preview ? nav.at === nav.line.length : ply === last}
      onFlip={() => setFlipped(!flipped)}
      onFirst={controls.first}
      onBack={controls.back}
      onForward={controls.forward}
    />
  );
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
  context: { minHeight: 44 },
  opening: { flexShrink: 1, color: color.dim, fontSize: 14, lineHeight: 18 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 8 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: '#7b8793' },
  playerName: { flex: 1, color: color.text, fontSize: 15, fontWeight: '600' },
  dim: { color: color.dim, fontWeight: '400' },
  clock: { color: color.dim, fontSize: 14, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: color.raised, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: color.accent },
});
