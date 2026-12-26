import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Page } from '../components/Page';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';
import { color, textStyle } from '../theme';

const TITLE = 'Add Blunder Buddy to your iPhone';
export const generateMetadata = () =>
  pageMetadata(TITLE, 'Review your Chess.com games for free, straight from the share menu.');

/** A snapshot: after editing the shortcut, share it again and replace this link. */
const SHORTCUT_URL = 'https://www.icloud.com/shortcuts/e401bc0757644d199c6ca2703f2f3a93';

function Steps({ title, steps }: { title: string; steps: string[] }) {
  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={styles.heading}>{title}</Text>
      {steps.map((step, i) => (
        <View key={step} style={styles.step}>
          <Text style={styles.number}>{i + 1}</Text>
          <Text style={styles.text}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

export default function IPhone() {
  return (
    <Page
      title="Add to your iPhone"
      intro="Send games here straight from the Chess.com app. You only need to set this up once."
    >
      <Title title={TITLE} />
      <Steps
        title="Set it up"
        steps={[
          'On your iPhone, tap the button below.',
          'Tap Add Shortcut.',
        ]}
      />
      <Link href={SHORTCUT_URL} style={styles.button}>Get the shortcut</Link>
      <Steps
        title="Review a game"
        steps={[
          'In the Chess.com app, open a finished game and tap Share.',
          'Scroll down the share menu, past the row of apps, and tap Analyze with Blunder Buddy.',
          'If your iPhone asks for permission, tap Allow.',
        ]}
      />
      <Text style={styles.text}>
        To move it higher in the list, scroll to the bottom of the share menu, tap Edit Actions, and add it to your
        favorites.
      </Text>
      <Steps
        title="Open it like an app"
        steps={[
          'Open this site in Safari and tap Share, then Add to Home Screen.',
          'Open it from there once while you’re online. After that, it works offline too.',
        ]}
      />
      <Text style={styles.text}>
        Games you share from Chess.com open in Safari, which keeps its own list of recent reviews.
      </Text>
      <Link href="/" style={textStyle.loneLink}>Paste a game instead</Link>
    </Page>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { color: color.text, fontSize: 20, fontWeight: '700' },
  step: { flexDirection: 'row', gap: 12 },
  number: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: color.raised, color: color.text,
    fontSize: 14, fontWeight: '700', lineHeight: 26, textAlign: 'center',
  },
  text: { flex: 1, ...textStyle.body },
  button: {
    paddingVertical: 14, borderRadius: 8, backgroundColor: color.accent, color: color.onAccent,
    fontSize: 16, fontWeight: '600', textAlign: 'center',
  },
});
