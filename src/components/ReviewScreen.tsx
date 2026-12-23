import { router } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Color, Evaluation, Game } from '../core/types';
import { formatLine, isKeyMoment, jump, legalMoves, makeMove, play, START, step } from '../core/variation';
import { playsBlack, rememberMe } from '../state/currentGame';
import { useLine } from '../state/useLine';
import { useReview } from '../state/useReview';
import { color } from '../theme';
import { Board } from './Board';
import { Button } from './Button';
import { EVAL_BAR_WIDTH, EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { MoveCard } from './MoveCard';
import { MOVE_ROW_HEIGHT, MoveList } from './MoveList';
import { Summary } from './Summary';

/** Moves whose better alternative is worth an arrow. */
const SHOW_BEST = ['good', 'inaccuracy', 'mistake', 'miss', 'blunder'];

export function ReviewScreen({ game, saved }: { game: Game; saved: Evaluation[] }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { evals, review, progress, error, retry } = useReview(game, saved);
  const [nav, setNav] = useState(START);
  const { ply } = nav;
  const trying = useLine(game, evals, nav);
  const [flipped, setFlipped] = useState(() => playsBlack(game));
  const moveScroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const last = game.moves.length;
  const goTo = useCallback((target: number) => setNav((n) => jump(n, game, target)), [game]);
  const stepBy = useCallback((by: 1 | -1) => setNav((n) => step(n, game, by)), [game]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const action = {
        ArrowLeft: () => stepBy(-1),
        ArrowRight: () => stepBy(1),
        Home: () => goTo(0),
        End: () => goTo(last),
      }[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, stepBy, last]);

  // Side by side needs enough height for the summary and the moves; otherwise everything scrolls.
  const wide = width >= 900 && height >= 720;
  useEffect(() => {
    if (wide) moveScroll.current?.scrollTo({ y: Math.max(0, (Math.ceil(ply / 2) - 2) * MOVE_ROW_HEIGHT), animated: true });
  }, [ply, wide]);

  const flip = () => {
    setFlipped(!flipped);
    rememberMe(flipped ? game.headers.White : game.headers.Black);
  };

  const move = trying ? trying.move : game.moves[ply - 1];
  const moveReview = trying ? trying.review : review.moves[ply - 1];
  const before = trying ? trying.before : evals[ply - 1];
  const evaluation = trying ? trying.after : evals[ply];
  const fen = move ? move.after : game.startFen;
  const legal = useMemo(() => legalMoves(fen), [fen]);

  // While trying moves the arrow is the reply to expect; in the game it's what was better.
  const best = (trying ? trying.after : before)?.lines[0]?.pv[0];
  const arrow = best && moveReview && (trying || SHOW_BEST.includes(moveReview.label))
    ? { from: best.slice(0, 2), to: best.slice(2, 4) }
    : undefined;

  const room = wide ? Math.min(height - 150, width - 480) : Math.min(width - EVAL_BAR_WIDTH, height - 260, 640);
  // Short windows, like a phone on its side, scroll instead of shrinking the board to nothing.
  const size = 8 * Math.floor(Math.max(240, room) / 8);

  const player = (side: Color) => {
    const { headers } = game;
    const name = (side === 'w' ? headers.White : headers.Black) || (side === 'w' ? 'White' : 'Black');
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
    <View style={styles.error}>
      <Text role="alert" style={styles.errorText}>{error}</Text>
      <Button title="Try again" onPress={retry} />
    </View>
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
        trying={trying ? { after: trying.after, line: formatLine(nav.line.slice(0, nav.at)), failed: trying.error } : undefined}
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
    <View style={styles.controls}>
      <Button icon="flip" title="Flip board" onPress={flip} style={styles.control} />
      <Button icon="first" title="First move" disabled={ply === 0 && !trying} onPress={() => goTo(0)} style={styles.control} />
      <Button icon="previous" title="Previous move" disabled={ply === 0 && !trying} onPress={() => stepBy(-1)} style={styles.control} />
      <Button icon="next" title="Next move" primary disabled={trying ? nav.at === nav.line.length : ply === last} onPress={() => stepBy(1)}
        style={{ ...styles.control, flex: 2 }} />
    </View>
  );
  const header = (
    <View style={styles.header}>
      <Button title="New game" onPress={() => router.replace('/')} style={styles.back} />
      <Text style={styles.opening} numberOfLines={1}>{opening ?? ''}</Text>
    </View>
  );

  if (wide) {
    return (
      <View style={styles.wide}>
        {board}
        <View style={[styles.panel, { height: size + 72 }]}>
          {header}
          {status}
          {card}
          {graph}
          {summary}
          <ScrollView ref={moveScroll} style={{ flex: 1 }}>
            {moves}
          </ScrollView>
          {controls}
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center' }}>
        <View style={styles.top}>{header}</View>
        {board}
        <View style={styles.sections}>
          {status}
          {card}
          {graph}
          {summary}
          {moves}
        </View>
      </ScrollView>
      <View style={[styles.dock, { paddingBottom: Math.max(10, insets.bottom) }]}>{controls}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  wide: { flex: 1, flexDirection: 'row', gap: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg },
  panel: { width: 400, gap: 12 },
  sections: { width: '100%', maxWidth: 666, paddingHorizontal: 14, paddingBottom: 24, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  top: { width: '100%', maxWidth: 666, paddingHorizontal: 8, paddingTop: 6 },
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
  error: { gap: 10 },
  errorText: { color: color.danger, fontSize: 15 },
  controls: { flexDirection: 'row', gap: 8 },
  control: { flex: 1, paddingHorizontal: 0 },
  dock: { paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.surface },
});
