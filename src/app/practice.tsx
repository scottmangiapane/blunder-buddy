import { Link, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Button } from '../components/Button';
import { Page } from '../components/Page';
import { RetryError } from '../components/RetryError';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { PracticeScreen } from '../screens/PracticeScreen';
import { accounts } from '../state/games';
import { useKept } from '../state/kept';
import { nextPuzzle, practice, practiceMissed, untried } from '../state/practice';
import { useInBrowser } from '../state/useInBrowser';
import { useMyGames } from '../state/useMyGames';
import { usePuzzleSearch } from '../state/usePuzzleSearch';
import { textStyle } from '../theme';

const TITLE = 'Practice your mistakes | No Takebacks';
export const generateMetadata = () => pageMetadata(TITLE, 'Find the moves you missed in your own Chess.com and Lichess games, for free.');

const HEADING = 'Practice your mistakes';
const INTRO = 'The mistakes in your latest games turn into puzzles here.';

export default function Practice() {
  const ready = useInBrowser();
  const connected = Object.values(useKept(accounts)).some(Boolean);
  const active = useIsFocused() && connected;
  const { puzzles } = useKept(practice);
  const mine = useMyGames(active);
  const { games } = mine;
  const search = usePuzzleSearch(games, active);
  const failed = mine.error ? mine : search.error ? search : null;
  const searching = !failed && (!games || search.done < games.length);

  /** Stays until the person moves on, even when a clearer one is found. */
  const [current, setCurrent] = useState<string>();
  const puzzle = puzzles.find((p) => p.id === current) ?? nextPuzzle(puzzles);
  if (puzzle && puzzle.id !== current) setCurrent(puzzle.id);

  const left = untried(puzzles).filter((p) => p !== puzzle).length;
  const missed = puzzles.filter((p) => p.solved === false).length;
  const progress = games ? `Looking through your games: ${search.done} of ${games.length}` : 'Getting your games…';

  return (
    <>
      <Title title={TITLE} />
      {!ready ? (
        <Page title={HEADING} intro={INTRO} />
      ) : puzzle ? (
        <PracticeScreen
          key={puzzle.id}
          puzzle={puzzle}
          status={searching ? progress : left ? `${left} more to go` : 'This is the last one'}
          onNext={() => setCurrent(undefined)}
        />
      ) : !connected ? (
        <Page title={HEADING} intro={INTRO}>
          <Link href="/" style={textStyle.link}>Connect Chess.com or Lichess first</Link>
        </Page>
      ) : failed ? (
        <Page title={HEADING} intro={INTRO}>
          <RetryError message={failed.error!} onRetry={failed.retry} />
        </Page>
      ) : searching ? (
        <Page title="Finding your mistakes…" intro="The first one should only take a moment.">
          <Text role="status" style={textStyle.detail}>{progress}</Text>
        </Page>
      ) : (
        <Page title="That’s all for now" intro="Play some more games, and your next mistakes will be here.">
          {missed > 0 && <Button title={`Try the ${missed === 1 ? 'one' : missed} you missed again`} primary onPress={practiceMissed} />}
        </Page>
      )}
    </>
  );
}
