import { Text } from 'react-native';
import { LinkButton, Steps } from '../components/Guide';
import { Page } from '../components/Page';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { textStyle } from '../theme';

const TITLE = 'Use No Takebacks on iPhone';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Review your Chess.com and Lichess games for free, from your Home Screen or the share menu.');

/** A snapshot: after editing the shortcut, share it again and replace this link. */
const SHORTCUT_URL = 'https://www.icloud.com/shortcuts/9d318a3d60644939af7ebb8ae8dd88da';

export default function IPhone() {
  return (
    <Page title="Use it on iPhone" intro="Keep No Takebacks on your Home Screen, with your latest games ready to review.">
      <Title title={TITLE} />
      <Steps
        title="Add it to your Home Screen"
        steps={[
          'Open this site in Safari and tap Share, then Add to Home Screen.',
          'Open it from there and enter your Chess.com or Lichess username. Your latest games are listed each time you come back.',
        ]}
      />
      <Text style={textStyle.body}>Once it has opened, it works offline too, except for finding new games.</Text>
      <Steps
        title="Or share games to it"
        steps={[
          'Tap the button below, then Add Shortcut. You only have to do this once.',
          'In the Chess.com app, open a finished game and tap Share.',
          'Scroll down the share menu, past the row of apps, and tap Analyze with No Takebacks. If your iPhone asks for permission, tap Allow.',
        ]}
      />
      <LinkButton title="Get the shortcut" href={SHORTCUT_URL} />
      <Text style={textStyle.body}>
        To move it higher in the list, scroll to the bottom of the share menu, tap Edit Actions, and add it to your
        favorites. Shared games open in Safari, which keeps its own list of reviewed games.
      </Text>
    </Page>
  );
}
