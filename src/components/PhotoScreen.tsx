import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fenHash, toFen } from '../core/position';
import { type Corners, isBoardShaped } from '../photo/geometry';
import { closeModels, preloadModels } from '../photo/models';
import { hasCamera, pickPhoto } from '../photo/pickPhoto';
import { findBoard, middle, readPieces } from '../photo/readBoard';
import { boardFit, snapCorners, toGray } from '../photo/snap';
import type { Photo } from '../photo/types';
import { handOver } from '../state/photoReading';
import { color } from '../theme';
import { Button } from './Button';
import { CornerPicker } from './CornerPicker';
import { Page } from './Page';

export function PhotoScreen() {
  const { width, height } = useWindowDimensions();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [corners, setCorners] = useState<Corners | null>(null);
  const [sure, setSure] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** The latest photo, so that a slow answer about an earlier one is ignored. */
  const current = useRef<Photo | null>(null);

  // Only known in the browser, not when the page is built.
  const [camera, setCamera] = useState(false);

  useEffect(() => {
    setCamera(hasCamera());
    preloadModels();
    return () => {
      current.current = null;
      closeModels();
    };
  }, []);

  const choose = async (from: 'camera' | 'library') => {
    setError('');
    let picked: Photo | null = null;
    try {
      picked = await pickPhoto(from);
      if (!picked) return;
      current.current = picked;
      setPhoto(picked);
      setCorners(null);
      const found = await findBoard(picked.pixels);
      if (current.current !== picked) return;
      setCorners(found.corners);
      setSure(found.sure);
    } catch (e) {
      if (current.current !== picked) return;
      setError(e instanceof Error ? e.message : 'That photo couldn’t be opened.');
      if (picked) {
        setCorners(middle(picked.pixels));
        setSure(false);
      }
    }
  };

  const startOver = () => {
    current.current = null;
    setPhoto(null);
    setError('');
  };

  const snap = (rough: Corners) => {
    const gray = toGray(photo!.pixels);
    const snapped = snapCorners(gray, rough);
    const good = isBoardShaped(snapped) && Math.abs(boardFit(gray, snapped)) > 0.6;
    if (good) setCorners(snapped);
    setSure(good);
  };

  const read = async () => {
    if (!photo || !corners || busy) return;
    setBusy(true);
    setError('');
    try {
      const reading = await readPieces(photo.pixels, corners);
      const hash = fenHash(toFen(reading.setup));
      handOver(hash, { ...reading, uri: photo.uri, shape: photo.pixels.width / photo.pixels.height });
      router.push(`/setup${hash as `#${string}`}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That photo couldn’t be read.');
    } finally {
      setBusy(false);
    }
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
        <Text role="heading" style={styles.title}>{corners ? 'Check the corners' : 'Finding the board…'}</Text>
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
          <Button title={busy ? 'Reading the pieces…' : 'Read the pieces'} primary disabled={!corners || busy} onPress={() => void read()} />
          <Button title="Use another photo" disabled={busy} onPress={startOver} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingVertical: 16, gap: 10 },
  title: { color: color.text, fontSize: 22, fontWeight: '800' },
  tip: { color: color.dim, fontSize: 16, lineHeight: 23 },
  // Always two lines tall, so the photo doesn't jump when the hint changes.
  text: { color: color.dim, fontSize: 16, lineHeight: 23, minHeight: 46, maxWidth: 560, paddingHorizontal: 14 },
  buttons: { width: '100%', maxWidth: 560, paddingHorizontal: 14, gap: 10 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
});
