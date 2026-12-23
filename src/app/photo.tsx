import { PhotoScreen } from '../components/PhotoScreen';
import { Title } from '../components/Title';
import { pageMetadata } from '../metadata';

const TITLE = 'Read a board from a photo | Blunder Buddy';
export const generateMetadata = () => pageMetadata(TITLE, 'Take a photo of a real chess board and analyze the position for free.');

export default function PhotoPage() {
  return (
    <>
      <Title title={TITLE} />
      <PhotoScreen />
    </>
  );
}
