import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../components/Button';
import { Page } from '../components/Page';
import { PgnForm, PlayerForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { messageOf } from '../core/errors';
import { LookupError } from '../core/chesscom';
import { sharedFromHash } from '../core/pgn';
import { pageMetadata } from '../metadata';
import { openShared } from '../state/currentGame';
import { useSharedHash } from '../state/useSharedHash';
import { STACK_GAP } from '../theme';

const TITLE = 'Open a game | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

interface Failure {
  error: string;
  remedy?: LookupError['remedy'];
}

/**
 * Where the iOS Shortcut and Android's share menu land:
 * /import#game=<percent-encoded PGN, FEN, or text with a Chess.com game link>.
 * The fragment is never sent to the host.
 */
export default function Import() {
  const hash = useSharedHash();
  if (hash === null) return <Finding />;
  return <Opening key={hash} text={sharedFromHash(hash) ?? ''} />;
}

const Finding = () => (
  <Page title="Finding your game…" intro="This should only take a moment.">
    <Title title={TITLE} />
  </Page>
);

async function findGame(text: string) {
  if (!text.trim()) throw new Error('No game was shared.');
  return openShared(text);
}

function Opening({ text }: { text: string }) {
  const [failed, setFailed] = useState<Failure | null>(null);

  const open = useCallback(() => {
    findGame(text).then(router.replace, (e: unknown) => {
      setFailed({
        error: messageOf(e, 'Something went wrong.'),
        remedy: e instanceof LookupError ? e.remedy : undefined,
      });
    });
  }, [text]);

  useEffect(open, [open]);

  if (!failed) return <Finding />;
  if (failed.remedy === 'player') {
    return (
      <Page title="Who played this game?" intro="You usually only have to do this once.">
        <Title title={TITLE} />
        <PlayerForm text={text} reason={failed.error} replace />
      </Page>
    );
  }
  if (failed.remedy === 'retry') {
    return (
      <Page title="Couldn’t get that game" intro={failed.error}>
        <Title title={TITLE} />
        <View style={{ gap: STACK_GAP }}>
          <Button
            title="Try again"
            primary
            onPress={() => {
              setFailed(null);
              open();
            }}
          />
          <Button title="Paste a game instead" onPress={() => router.dismissTo('/')} />
        </View>
      </Page>
    );
  }
  return (
    <Page title="Couldn’t open that game" intro="You can paste it here instead.">
      <Title title={TITLE} />
      <PgnForm initialText={text} initialError={failed.error} />
    </Page>
  );
}
