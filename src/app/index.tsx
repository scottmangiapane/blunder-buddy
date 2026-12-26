import { Link, router } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GamesPanel } from '../components/GamesPanel';
import { ControlIcon, type ControlIconName } from '../components/icons';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { useInBrowser } from '../state/useInBrowser';
import { useWide } from '../state/useWide';
import { color, STACK_GAP, TILES_ID } from '../theme';

const TITLE = 'Blunder Buddy';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

// A static file from public/, so it needs the full address to bypass the router.
const LICENSES_URL = 'https://scottmangiapane.com/blunder-buddy/licenses.txt';

function Tile({ title, icon, onPress }: { title: string; icon: ControlIconName; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={title} onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
      <ControlIcon name={icon} color={color.accent} />
      <Text style={styles.tileText}>{title}</Text>
    </Pressable>
  );
}

/** What to open, then the person's games. */
export default function Home() {
  const ready = useInBrowser();
  const wide = useWide();
  return (
    <Page intro="Free chess game review, on your own device.">
      <Title title={TITLE} />
      <View style={{ gap: STACK_GAP }}>
        <PgnForm />
        {/* The top bar has these when there's room. Until the page knows, +html.tsx hides them there. */}
        {!wide && (
          <View id={TILES_ID} style={styles.tiles}>
            <Tile title="Scan a board" icon="camera" onPress={() => router.push('/photo')} />
            <Tile title="Set up a position" icon="board" onPress={() => router.push('/setup')} />
          </View>
        )}
      </View>
      <View style={{ gap: STACK_GAP }}>
        <Text role="heading" aria-level={2} style={styles.heading}>Your games</Text>
        {ready && <GamesPanel />}
      </View>
      <View style={styles.footer}>
        {Platform.OS === 'web' ? (
          <Link href="/iphone" style={styles.small}>Use it on iPhone</Link>
        ) : (
          <Text style={[styles.small, { textAlign: 'center' }]}>
            To open a game or a picture of a board from another app, share it with Blunder Buddy.
          </Text>
        )}
        <Link href={LICENSES_URL} target="_blank" rel="noopener" style={styles.small}>Licenses</Link>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  heading: { color: color.text, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, gap: 8, padding: 14, borderRadius: 12, backgroundColor: color.surface },
  tileText: { color: color.text, fontSize: 15, fontWeight: '600' },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 },
  small: { padding: 8, color: color.dim, fontSize: 14, lineHeight: 20 },
});
