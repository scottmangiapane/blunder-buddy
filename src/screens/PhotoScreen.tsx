import { router, useNavigation } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { hasCamera } from '../photo/pickPhoto';
import { middle } from '../photo/geometry';
import { useInBrowser } from '../state/useInBrowser';
import { usePhotoReader } from '../state/usePhotoReader';
import { color, STACK_GAP, textStyle } from '../theme';
import { Button } from '../components/Button';
import { CornerPicker } from '../components/CornerPicker';
import { Header } from '../components/Header';
import { Page } from '../components/Page';

/** `shared` starts with the picture shared from another app. */
export function PhotoScreen({ shared }: { shared: boolean }) {
  const navigation = useNavigation();
  const { width, height } = useWindowDimensions();
  const camera = useInBrowser() && hasCamera();
  const { photo, opening, corners, sure, busy, error, choose, startOver, setCorners, read } =
    usePhotoReader(shared, (link) => {
      if (navigation.isFocused()) router.push(link);
    });

  if (opening) return <Page title="Opening the picture…" intro="This should only take a moment." />;
  if (!photo) {
    return (
      <Page title="Read a board from a photo" intro="Take a photo of a chess board, or choose a screenshot, and explore the position. The picture never leaves this device.">
        <Text style={textStyle.intro}>
          For the best result, fit the whole board in the photo and hold the camera high, so that pieces don’t hide each other.
          You can fix any mistakes before analyzing.
        </Text>
        <View style={{ gap: STACK_GAP }}>
          {!!error && <Text role="alert" style={textStyle.error}>{error}</Text>}
          {camera && <Button title="Take a photo" primary onPress={() => choose('camera')} />}
          <Button title="Choose a photo" primary={!camera} onPress={() => choose('library')} />
          <Button title="Set up a position by hand" onPress={() => router.replace('/setup')} />
        </View>
      </Page>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Header compact>
            <Text role="heading" style={styles.title}>{!corners ? 'Finding the board…' : busy ? 'Reading the pieces…' : 'Check the corners'}</Text>
          </Header>
        </View>
        <Text style={[textStyle.intro, styles.hint]}>
          {!corners
            ? 'The first time can take a few seconds.'
            : sure
              ? 'The grid should line up with the 64 squares. If it doesn’t, drag the corners.'
              : 'Drag the four corners to the corners of the 64 squares, inside any border.'}
        </Text>
        <View style={{ opacity: corners ? 1 : 0.5 }} pointerEvents={corners && !busy ? 'auto' : 'none'}>
          <CornerPicker
            photo={photo}
            width={Math.min(width, 900)}
            height={Math.max(320, height - 260)}
            corners={corners ?? middle(photo)}
            onChange={setCorners}
          />
        </View>
        <View style={styles.buttons}>
          {!!error && <Text role="alert" style={textStyle.error}>{error}</Text>}
          <Button title={busy ? 'Reading the pieces…' : 'Read the pieces'} primary disabled={!corners || busy} onPress={read} />
          <Button title="Use another photo" disabled={busy} onPress={startOver} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingVertical: 8, gap: 8 },
  header: { width: '100%', maxWidth: 560, paddingHorizontal: 14 },
  title: { color: color.text, fontSize: 22, fontWeight: '800' },
  // Always two lines tall, so the photo doesn't jump when the hint changes.
  hint: { minHeight: 48, width: '100%', maxWidth: 560, paddingHorizontal: 14 },
  buttons: { width: '100%', maxWidth: 560, paddingHorizontal: 14, gap: STACK_GAP },
});
