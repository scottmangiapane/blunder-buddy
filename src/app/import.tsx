import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { LookupError } from '../core/chesscom';
import { sharedFromHash } from '../core/pgn';
import { openGame } from '../state/currentGame';

// Read as the module loads, before the router can rewrite the URL.
const initialHash = globalThis.location?.hash ?? '';

interface Failure {
  text: string;
  error: string;
  canRetry: boolean;
}

/**
 * Where the iOS Shortcut lands: /import#game=<percent-encoded PGN or chess.com share message>.
 * Installed shortcuts never update, so this and the first version, /import?v=1#pgn=, have to keep working.
 * The fragment is never sent to the host.
 */
export default function Import() {
  const [failed, setFailed] = useState<Failure | null>(null);

  const open = useCallback(async (text: string) => {
    setFailed(null);
    if (!text.trim()) return setFailed({ text, error: 'No game was shared.', canRetry: false });
    try {
      await openGame(text);
      router.replace('/review');
    } catch (e) {
      setFailed({
        text,
        error: e instanceof Error ? e.message : 'Something went wrong.',
        canRetry: e instanceof LookupError && e.canRetry,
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
        <Title title="Blunder Buddy" />
      </Page>
    );
  }
  if (failed.canRetry) {
    return (
      <Page title="Couldn’t get that game" intro={failed.error}>
        <Title title="Blunder Buddy" />
        <Button title="Try again" primary onPress={() => void open(failed.text)} />
        <Button title="Paste a game instead" onPress={() => router.replace('/')} />
      </Page>
    );
  }
  return (
    <Page title="Couldn’t open that game" intro="You can paste it here instead.">
      <Title title="Blunder Buddy" />
      <PgnForm key={failed.text} initialText={failed.text} initialError={failed.error} />
    </Page>
  );
}
