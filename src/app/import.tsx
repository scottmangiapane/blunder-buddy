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
import { STACK_GAP } from '../theme';

const TITLE = 'Open a game | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

// Read as the module loads, before the router can rewrite the URL.
const initialHash = globalThis.location?.hash ?? '';

interface Failure {
  text: string;
  error: string;
  remedy?: LookupError['remedy'];
}

/**
 * Where the iOS Shortcut lands: /import#game=<percent-encoded PGN, FEN, or text with a Chess.com game link>.
 * The fragment is never sent to the host.
 */
export default function Import() {
  const [failed, setFailed] = useState<Failure | null>(null);

  const open = useCallback(async (text: string) => {
    setFailed(null);
    if (!text.trim()) return setFailed({ text, error: 'No game was shared.' });
    try {
      router.replace(await openShared(text));
    } catch (e) {
      setFailed({
        text,
        error: messageOf(e, 'Something went wrong.'),
        remedy: e instanceof LookupError ? e.remedy : undefined,
      });
    }
  }, []);

  useEffect(() => {
    const read = (hash: string) => void open(sharedFromHash(hash) ?? '');
    read(globalThis.location?.hash || initialHash);
    const onHash = () => read(globalThis.location.hash);
    globalThis.addEventListener?.('hashchange', onHash);
    return () => globalThis.removeEventListener?.('hashchange', onHash);
  }, [open]);

  if (!failed) {
    return (
      <Page title="Finding your game…" intro="This should only take a moment.">
        <Title title={TITLE} />
      </Page>
    );
  }
  if (failed.remedy === 'player') {
    return (
      <Page title="Who played this game?" intro="You usually only have to do this once.">
        <Title title={TITLE} />
        <PlayerForm key={failed.text} text={failed.text} reason={failed.error} replace />
      </Page>
    );
  }
  if (failed.remedy === 'retry') {
    return (
      <Page title="Couldn’t get that game" intro={failed.error}>
        <Title title={TITLE} />
        <View style={{ gap: STACK_GAP }}>
          <Button title="Try again" primary onPress={() => void open(failed.text)} />
          <Button title="Paste a game instead" onPress={() => router.replace('/')} />
        </View>
      </Page>
    );
  }
  return (
    <Page title="Couldn’t open that game" intro="You can paste it here instead.">
      <Title title={TITLE} />
      <PgnForm key={failed.text} initialText={failed.text} initialError={failed.error} />
    </Page>
  );
}
