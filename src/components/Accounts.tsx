import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { messageOf } from '../core/errors';
import type { Site } from '../core/players';
import { accounts, disconnect, likelyPlayer } from '../state/games';
import { useKept } from '../state/kept';
import { connect } from '../state/useGameList';
import { color, STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';
import { UsernameForm } from './UsernameForm';

export const SITE_NAMES: Record<Site, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };
export const SITES = Object.keys(SITE_NAMES) as Site[];

/** Where the person plays, and as whom. */
export function Accounts({ onConnect }: { onConnect: (site: Site) => void }) {
  return (
    <View style={{ gap: STACK_GAP }}>
      <Text style={textStyle.detail}>
        Connect where you play, and your latest games are listed here. All it takes is your username, which stays on this device.
      </Text>
      {SITES.map((site) => <Account key={site} site={site} onConnect={() => onConnect(site)} />)}
    </View>
  );
}

function Account({ site, onConnect }: { site: Site; onConnect: () => void }) {
  const player = useKept(accounts)[site];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = SITE_NAMES[site];

  const submit = (username: string) => {
    setBusy(true);
    setError('');
    connect(site, username).then(onConnect, (e: unknown) => {
      setError(messageOf(e, 'Couldn’t connect that account.'));
      setBusy(false);
    });
  };

  if (player) {
    return (
      <View style={styles.connected}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={textStyle.detail}>{name}</Text>
          <Text style={styles.player} numberOfLines={1}>{player}</Text>
        </View>
        <Button
          title="Disconnect"
          label={`Disconnect ${name}`}
          onPress={() => {
            disconnect(site);
            setBusy(false);
          }}
          small
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <UsernameForm site={name} title={busy ? 'Finding…' : 'Connect'} label={`Connect ${name}`} busy={busy} initial={likelyPlayer(site)} onSubmit={submit} />
      {!!error && <Text role="alert" style={textStyle.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  connected: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12, backgroundColor: color.surface },
  player: { color: color.text, fontSize: 16, fontWeight: '600' },
});
