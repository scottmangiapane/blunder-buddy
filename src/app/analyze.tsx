import { Link } from 'expo-router';
import { View } from 'react-native';
import { AnalysisScreen } from '../screens/AnalysisScreen';
import { Page } from '../components/Page';
import { Title } from '../components/Title';
import { messageOf } from '../core/errors';
import { checkFen, sideOf } from '../core/position';
import { pageMetadata } from '../metadata';
import { usePositionLink } from '../state/usePositionLink';
import { color } from '../theme';

const TITLE = 'Analysis board | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Analyze any chess position for free, with Stockfish in your browser.');

function read(link: string) {
  try {
    return { fen: checkFen(link) };
  } catch (e) {
    return { error: messageOf(e, 'That position couldn’t be read.') };
  }
}

/** /analyze#fen=<FEN, with "_" for spaces>, then &side=w or b to choose who is at the bottom. */
export default function Analyze() {
  const link = usePositionLink();
  if (link === null) return <View style={{ flex: 1, backgroundColor: color.bg }}><Title title={TITLE} /></View>;
  const { fen, error } = read(link);
  return (
    <>
      <Title title={TITLE} />
      {fen ? (
        <AnalysisScreen key={link} startFen={fen} side={sideOf(link)} />
      ) : (
        <Page title="Can’t analyze that position" intro={error!}>
          <Link href="/setup" style={{ color: color.text, fontSize: 16, textDecorationLine: 'underline' }}>Set up a position</Link>
        </Page>
      )}
    </>
  );
}
