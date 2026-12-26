import { Link } from 'expo-router';
import { Text } from 'react-native';
import { LinkButton, Steps } from '../components/Guide';
import { Page } from '../components/Page';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { textStyle } from '../theme';

const TITLE = 'Use No Takebacks on Android';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'A free Android app that reviews your Chess.com and Lichess games, and reads boards from photos.');

const RELEASES_URL = 'https://github.com/scottmangiapane/no-takebacks/releases';
/** Always the newest, as long as every release has a file with this name. */
const APK_URL = `${RELEASES_URL}/latest/download/no-takebacks.apk`;

export default function Android() {
  return (
    <Page title="Use it on Android" intro="Get the app to review games and scan boards straight from the share menu.">
      <Title title={TITLE} />
      <Steps
        title="Install the app"
        steps={[
          'Tap the button below on your phone, and open the file once it has downloaded.',
          'If Android asks, allow your browser to install apps. It may also warn you that the app isn’t from the Play Store.',
          'Open No Takebacks and enter your Chess.com or Lichess username. Your latest games are listed each time you come back.',
        ]}
      />
      <LinkButton title="Download for Android" href={APK_URL} />
      <Steps
        title="Share games to it"
        steps={[
          'In the Chess.com app, open a finished game and tap Share.',
          'Pick No Takebacks from the list of apps. You may have to tap More to find it.',
        ]}
      />
      <Text style={textStyle.body}>You can share photos and screenshots of a board to it in the same way.</Text>
      <Text style={textStyle.body}>
        The app doesn’t update itself. To get a new version, download it here again and install it over the old one, which keeps
        your reviews.
      </Text>
      <Link href={RELEASES_URL} style={textStyle.link}>See what’s new in each version</Link>
    </Page>
  );
}
