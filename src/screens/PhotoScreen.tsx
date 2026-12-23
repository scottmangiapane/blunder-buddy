import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { hasCamera } from '../photo/pickPhoto';
import { middle } from '../photo/readBoard';
import { useInBrowser } from '../state/useInBrowser';
import { usePhotoReader } from '../state/usePhotoReader';
import { color } from '../theme';
import { Button } from '../components/Button';
import { CornerPicker } from '../components/CornerPicker';
import { Header } from '../components/Header';
import { Page } from '../components/Page';

export function PhotoScreen() {
  const { width, height } = useWindowDimensions();
  const camera = useInBrowser() && hasCamera();
  const { photo, corners, sure, busy, error, choose, startOver, setCorners, snap, read } = usePhotoReader();
  const openEditor = async () => {
    const link = await read();
    if (link) router.push(link);
  };

  if (!photo) {
    return (
      <Page title="Read a board from a photo" intro="Take a photo of a real chess board and explore the position. The photo never leaves this device.">
        <Text style={styles.tip}>
          For the best result, fit the whole board in the photo and hold the camera high, so that pieces don’t hide each other.
          You can fix any mistakes before analyzing.
        </Text>
        {!!error && <Text role="alert" style={styles.error}>{error}</Text>}
        {camera && <Button title="Take a photo" primary onPress={() => void choose('camera')} />}
        <Button title="Choose a photo" primary={!camera} onPress={() => void choose('library')} />
        <Button title="Set up a position by hand" onPress={() => router.replace('/setup')} />
      </Page>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Header compact>
            <Text role="heading" style={styles.title}>{corners ? 'Check the corners' : 'Finding the board…'}</Text>
          </Header>
        </View>
        <Text style={styles.text}>
          {!corners
            ? 'The first time can take a few seconds.'
            : sure
              ? 'The grid should line up with the 64 squares. If it doesn’t, drag the corners.'
              : 'Drag the four corners to the corners of the 64 squares, inside any border.'}
        </Text>
        <View style={{ opacity: corners ? 1 : 0.5 }}>
          <CornerPicker
            photo={photo}
            width={Math.min(width, 900)}
            height={Math.max(320, height - 260)}
            corners={corners ?? middle(photo.pixels)}
            onChange={setCorners}
            onDone={snap}
          />
        </View>
        <View style={styles.buttons}>
          {!!error && <Text role="alert" style={styles.error}>{error}</Text>}
          <Button title={busy ? 'Reading the pieces…' : 'Read the pieces'} primary disabled={!corners || busy} onPress={() => void openEditor()} />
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
  tip: { color: color.dim, fontSize: 16, lineHeight: 23 },
  // Always two lines tall, so the photo doesn't jump when the hint changes.
  text: { color: color.dim, fontSize: 16, lineHeight: 23, minHeight: 46, width: '100%', maxWidth: 560, paddingHorizontal: 14 },
  buttons: { width: '100%', maxWidth: 560, paddingHorizontal: 14, gap: 10 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
});
