import { Link, router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { SAMPLE_PGN } from '../core/samples';
import { pageMetadata } from '../metadata';
import { openShared } from '../state/currentGame';
import { color, STACK_GAP, textStyle } from '../theme';

const TITLE = 'Blunder Buddy';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

// A static file from public/, so it needs the full address to bypass the router.
const LICENSES_URL = 'https://scottmangiapane.com/blunder-buddy/licenses.txt';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: STACK_GAP }}>
      <Text role="heading" aria-level={2} style={textStyle.title}>{title}</Text>
      {children}
    </View>
  );
}

export default function Home() {
  return (
    <Page
      home
      title="Blunder Buddy"
      intro="Free game review and analysis. It all happens on this device, and nothing is uploaded."
    >
      <Title title={TITLE} />
      <Section title="Review a game">
        <PgnForm />
        <Text role="button" onPress={() => void openShared(SAMPLE_PGN).then(router.push)} style={{ ...textStyle.link, alignSelf: 'center', padding: 8 }}>
          Try a sample game
        </Text>
      </Section>
      <Section title="Explore a position">
        <Button title="Use a photo or screenshot" onPress={() => router.push('/photo')} />
        <Button title="Set up a position" onPress={() => router.push('/setup')} />
      </Section>
      {Platform.OS === 'web' ? (
        <Link
          href="/iphone"
          style={{ ...textStyle.link, alignSelf: 'center', padding: 8 }}
        >
          Share from Chess.com on iPhone
        </Link>
      ) : (
        <Text style={[textStyle.intro, { textAlign: 'center' }]}>
          You can also share a Chess.com game, or a picture of a board, from another app. Tap Share, then pick Blunder Buddy.
        </Text>
      )}
      <Link
        href={LICENSES_URL}
        target="_blank"
        rel="noopener"
        style={{ alignSelf: 'center', padding: 8, color: color.dim, fontSize: 14 }}
      >
        Licenses
      </Link>
    </Page>
  );
}
