import { Link, router } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GamesPanel } from '../components/GamesPanel';
import { ControlIcon, type ControlIconName } from '../components/icons';
import { Logo } from '../components/Logo';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { useInBrowser } from '../state/useInBrowser';
import { color, STACK_GAP, textStyle } from '../theme';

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

/** What to open on the left, and the person's games on the right. One above the other on phones. */
export default function Home() {
  const ready = useInBrowser();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <Title title={TITLE} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.column, styles.start]}>
          <View style={styles.brand}>
            <Logo size={48} />
            <View style={{ flex: 1 }}>
              <Text role="heading" style={styles.title}>Blunder Buddy</Text>
              <Text style={textStyle.detail}>Free game review, on your own device</Text>
            </View>
          </View>
          <View style={{ gap: STACK_GAP }}>
            <PgnForm />
            <View style={styles.tiles}>
              <Tile title="Scan a board" icon="camera" onPress={() => router.push('/photo')} />
              <Tile title="Set up a position" icon="board" onPress={() => router.push('/setup')} />
            </View>
          </View>
        </View>
        <View style={[styles.column, styles.games]}>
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // The columns wrap when they don't fit side by side, which works before any JavaScript runs.
  content: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'center',
    width: '100%', maxWidth: 1040, alignSelf: 'center', padding: 20, columnGap: 48, rowGap: 28,
  },
  column: { flexGrow: 1, flexShrink: 1, minWidth: 0, maxWidth: 560 },
  start: { flexBasis: 360, gap: 20 },
  games: { flexBasis: 440, gap: STACK_GAP },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { color: color.text, fontSize: 26, lineHeight: 32, fontWeight: '800' },
  // As tall as the logo, so that the columns line up.
  heading: { color: color.text, fontSize: 20, lineHeight: 28, fontWeight: '700' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, gap: 8, padding: 14, borderRadius: 12, backgroundColor: color.surface },
  tileText: { color: color.text, fontSize: 15, fontWeight: '600' },
  footer: { flexBasis: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 },
  small: { padding: 8, color: color.dim, fontSize: 14, lineHeight: 20 },
});
