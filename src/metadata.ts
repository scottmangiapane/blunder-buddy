import type { Metadata } from 'expo-router/server';

/** Goes into the exported HTML, which is all that link previews read. */
export const pageMetadata = (title: string, description: string): Metadata => ({
  title,
  description,
  openGraph: { title, description },
});
