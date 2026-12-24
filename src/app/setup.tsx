import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SetupScreen } from '../screens/SetupScreen';
import { Title } from '../components/Title';
import { findFen, parseSetup, sideOf, START_FEN } from '../core/position';
import { pageMetadata } from '../metadata';
import { takeEdit } from '../state/editAgain';
import { readingFor } from '../state/photoReading';
import { usePositionLink } from '../state/usePositionLink';
import { color } from '../theme';

const TITLE = 'Set up a position | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Set up any chess position and analyze it for free.');

function read(link: string) {
  try {
    return parseSetup(findFen(link) ?? START_FEN);
  } catch {
    return parseSetup(START_FEN);
  }
}

/** /setup, or /setup#fen=<FEN>&side=<w or b> to start from a position. */
export default function SetupPage() {
  const opened = usePositionLink();
  /** The latest position sent back from the analysis board, and how many there have been. */
  const [edit, setEdit] = useState({ link: '', count: 0 });
  useFocusEffect(useCallback(() => {
    const link = takeEdit();
    if (link) setEdit(({ count }) => ({ link, count: count + 1 }));
  }, []));
  const link = edit.link || opened;
  return (
    <>
      <Title title={TITLE} />
      {link === null ? <View style={{ flex: 1, backgroundColor: color.bg }} /> : <SetupScreen key={`${link} ${edit.count}`} initial={read(link)} side={sideOf(link)} reading={readingFor(link)} />}
    </>
  );
}
