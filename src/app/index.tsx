import { Link } from 'expo-router';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { color } from '../theme';

const TITLE = 'Blunder Buddy';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Free chess game review, powered by Stockfish in your browser.');

// A static file from public/, so it needs the full address to bypass the router.
const LICENSES_URL = 'https://scottmangiapane.com/blunder-buddy/licenses.txt';

export default function Home() {
  return (
    <Page
      title="Blunder Buddy"
      intro="Free game review. Your game is analyzed on this device and never uploaded."
    >
      <Title title={TITLE} />
      <PgnForm />
      <Link
        href="/setup"
        style={{ alignSelf: 'center', padding: 8, color: color.text, fontSize: 16, textDecorationLine: 'underline' }}
      >
        Set up a position
      </Link>
      <Link
        href="/iphone"
        style={{ alignSelf: 'center', padding: 8, color: color.text, fontSize: 16, textDecorationLine: 'underline' }}
      >
        Share from chess.com on iPhone
      </Link>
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
