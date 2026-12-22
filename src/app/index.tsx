import { Page } from '../components/Page';
import { PgnForm } from '../components/PgnForm';

export default function Home() {
  return (
    <Page
      title="Blunder Buddy"
      intro="Free game review. Your game is analyzed on this device and never uploaded."
    >
      <PgnForm />
    </Page>
  );
}
