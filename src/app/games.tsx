import { Page } from '../components/Page';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { GamePicker } from '../screens/GamePicker';
import { useInBrowser } from '../state/useInBrowser';

const TITLE = 'Your games | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Pick one of your Chess.com or Lichess games to review for free.');

export default function Games() {
  const ready = useInBrowser();
  return (
    <Page title="Your games" intro="Enter your username to see your latest games, then pick one to review.">
      <Title title={TITLE} />
      {ready && <GamePicker />}
    </Page>
  );
}
