import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { pgnFromHash } from '../core/pgn';
import { openGame } from '../state/currentGame';

// Read as the module loads, before the router can rewrite the URL.
const initialHash = globalThis.location?.hash ?? '';

/**
 * Where the iOS Shortcut lands: /import?v=1#pgn=<percent-encoded PGN>. This URL is baked into
 * every installed shortcut, so keep it working. The fragment is never sent to the host.
 */
export default function Import() {
  const [failed, setFailed] = useState<{ text: string; error: string } | null>(null);

  useEffect(() => {
    const open = (hash: string) => {
      const text = pgnFromHash(hash) ?? '';
      try {
        openGame(text);
        router.replace('/review');
      } catch (e) {
        setFailed({ text, error: text && e instanceof Error ? e.message : 'No game was shared.' });
      }
    };
    open(globalThis.location?.hash || initialHash);
    const onHash = () => open(globalThis.location.hash);
    globalThis.addEventListener?.('hashchange', onHash);
    return () => globalThis.removeEventListener?.('hashchange', onHash);
  }, []);

  if (!failed) {
    return (
      <Page title="Opening game…" intro="One moment.">
        <Title title="Blunder Buddy" />
      </Page>
    );
  }
  return (
    <Page title="Couldn’t open that game" intro="You can paste the PGN here instead.">
      <Title title="Blunder Buddy" />
      <PgnForm key={failed.text} initialText={failed.text} initialError={failed.error} />
    </Page>
  );
}
