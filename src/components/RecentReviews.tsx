import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { pgnDate, shortDate } from '../core/dates';
import { SIDE } from '../core/squares';
import { forgetGame, recentGames, reopenGame, type RecentGame } from '../state/games';
import { useInBrowser } from '../state/useInBrowser';
import { Button } from './Button';
import { GameRow } from './GameRow';
import { Section } from './Page';

const SHOWN = 3;

/** The games reviewed on this device, if there are any. */
export function RecentReviews() {
  const ready = useInBrowser();
  const focused = useIsFocused();
  // Mounted afresh each time the page comes back, because the list may have changed.
  return ready && focused ? <List /> : null;
}

function List() {
  const [games, setGames] = useState(recentGames);
  const [all, setAll] = useState(false);
  if (!games.length) return null;

  const open = (id: string) => {
    reopenGame(id);
    router.push('/review');
  };
  const forget = (id: string) => {
    forgetGame(id);
    setGames(recentGames());
  };
  const row = ({ id, headers, accuracy }: RecentGame) => {
    const date = pgnDate(headers.Date);
    return (
      <GameRow
        key={id}
        white={{ name: headers.White ?? SIDE.w, rating: headers.WhiteElo }}
        black={{ name: headers.Black ?? SIDE.b, rating: headers.BlackElo }}
        result={headers.Result}
        accuracy={accuracy}
        detail={[date && shortDate(date), !accuracy && 'Not finished'].filter(Boolean).join(' · ')}
        onPress={() => open(id)}
        onRemove={() => forget(id)}
      />
    );
  };
  return (
    <Section title="Recent reviews">
      {games.slice(0, all ? undefined : SHOWN).map(row)}
      {!all && games.length > SHOWN && <Button title={`Show all ${games.length}`} onPress={() => setAll(true)} small />}
    </Section>
  );
}
