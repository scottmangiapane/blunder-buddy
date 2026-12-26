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
import { color, PRESSED, RADIUS, STACK_GAP, textStyle, TILES_ID } from '../theme';

const TITLE = 'No Takebacks Chess';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

// A static file from public/, so it needs the full address to bypass the router.
const LICENSES_URL = 'https://scottmangiapane.com/no-takebacks/licenses.txt';

/** With `detail`, it takes up a row of its own. */
function Tile({ title, detail, icon, onPress }: { title: string; detail?: string; icon: ControlIconName; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={title} onPress={onPress} style={({ pressed }) => [styles.tile, detail && styles.row, pressed && PRESSED]}>
      <ControlIcon name={icon} color={color.accent} />
      <View>
        <Text style={textStyle.label}>{title}</Text>
        {detail && <Text style={textStyle.small}>{detail}</Text>}
      </View>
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
            <Tile title="Practice" detail="Puzzles from your own mistakes" icon="target" onPress={() => router.push('/practice')} />
            <Tile title="Scan a board" icon="camera" onPress={() => router.push('/photo')} />
            <Tile title="Set up a position" icon="board" onPress={() => router.push('/setup')} />
          </View>
        )}
      </View>
      <View style={{ gap: STACK_GAP }}>
        <Text role="heading" aria-level={2} style={textStyle.heading}>Your games</Text>
        {ready && <GamesPanel />}
      </View>
      <View style={styles.footer}>
        {Platform.OS === 'web' ? (
          <>
            <Link href="/android" style={styles.small}>Use it on Android</Link>
            <Link href="/iphone" style={styles.small}>Use it on iPhone</Link>
          </>
        ) : (
          <Text style={[styles.small, { textAlign: 'center' }]}>
            To open a game or a picture of a board from another app, share it with No Takebacks.
          </Text>
        )}
        <Link href={LICENSES_URL} target="_blank" rel="noopener" style={styles.small}>Licenses</Link>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flex: 1, gap: 8, padding: 14, borderRadius: RADIUS.card, backgroundColor: color.surface },
  row: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center', gap: 14 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 },
  // 48 high, but only takes up 36.
  small: { ...textStyle.small, paddingVertical: 14, marginVertical: -6, paddingHorizontal: 8 },
});
