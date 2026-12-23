import Head from 'expo-router/head';

/** Keeps the browser tab name right while moving between pages in the app. */
export function Title({ title }: { title: string }) {
  return (
    <Head>
      <title>{title}</title>
    </Head>
  );
}
