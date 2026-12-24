import { useLocalSearchParams } from 'expo-router';
import { PhotoScreen } from '../screens/PhotoScreen';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';

const TITLE = 'Read a board from a photo | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Take a photo of a chess board, or use a screenshot, and analyze the position for free.');

export default function PhotoPage() {
  // When a picture was shared from another app, set by +native-intent.ts.
  const { shared } = useLocalSearchParams<{ shared?: string }>();
  return (
    <>
      <Title title={TITLE} />
      <PhotoScreen key={shared} shared={!!shared} />
    </>
  );
}
