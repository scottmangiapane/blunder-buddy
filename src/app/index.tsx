import { Link } from 'expo-router';
import { Platform, Text } from 'react-native';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { color, textStyle } from '../theme';

const TITLE = 'Blunder Buddy';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

// A static file from public/, so it needs the full address to bypass the router.
const LICENSES_URL = 'https://scottmangiapane.com/blunder-buddy/licenses.txt';

export default function Home() {
  return (
    <Page
      home
      title="Blunder Buddy"
      intro="Free game review. Your game is analyzed on this device and never uploaded."
    >
      <Title title={TITLE} />
      <PgnForm />
      {Platform.OS === 'web' ? (
        <Link
          href="/iphone"
          style={{ ...textStyle.link, alignSelf: 'center', padding: 8 }}
        >
          Share from Chess.com on iPhone
        </Link>
      ) : (
        <Text style={[textStyle.intro, { textAlign: 'center' }]}>
          You can also open a finished game in the Chess.com app, tap Share, and pick Blunder Buddy.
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
