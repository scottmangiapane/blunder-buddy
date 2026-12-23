import { View } from 'react-native';
import { SetupScreen } from '../components/SetupScreen';
import { Title } from '../components/Title';
import { findFen, parseSetup, START_FEN } from '../core/position';
import { pageMetadata } from '../metadata';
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

/** /setup, or /setup#fen=<FEN> to start from a position. */
export default function SetupPage() {
  const link = usePositionLink();
  return (
    <>
      <Title title={TITLE} />
      {link === null ? <View style={{ flex: 1, backgroundColor: color.bg }} /> : <SetupScreen key={link} initial={read(link)} reading={readingFor(link)} />}
    </>
  );
}
