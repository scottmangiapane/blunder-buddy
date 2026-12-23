import { Link } from 'expo-router';
import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';
import { color } from '../theme';

// A static file from public/, so it needs the full address to bypass the router.
const LICENSES_URL = 'https://scottmangiapane.github.io/blunder-buddy/licenses.txt';

export default function Home() {
  return (
    <Page
      title="Blunder Buddy"
      intro="Free game review. Your game is analyzed on this device and never uploaded."
    >
      <PgnForm />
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
