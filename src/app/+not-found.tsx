import { Link } from 'expo-router';
import { Page } from '../components/Page';
import { Title } from '../components/Title';
import { textStyle } from '../theme';

const TITLE = 'Page not found | Blunder Buddy';

/** GitHub Pages shows this for any address that doesn't exist. */
export default function NotFound() {
  return (
    <Page title="Page not found" intro="There’s nothing at this address.">
      <Title title={TITLE} />
      <Link href="/" style={textStyle.link}>Go to Blunder Buddy</Link>
    </Page>
  );
}
