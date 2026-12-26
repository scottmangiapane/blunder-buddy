import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { WIDE } from '../state/useWide';
import { color, TILES_ID } from '../theme';

/**
 * Shows before any JavaScript runs, and behind the page after that. Phones also use this background for the
 * area around the gesture bar. Without it, all of that is white.
 */
const BACKGROUND = `html, body { background-color: ${color.bg}; color-scheme: dark; }`;

/** Prerendered pages are laid out for phones. This keeps the home page from jumping when a computer takes over. */
const ON_COMPUTERS = `@media (min-width: ${WIDE}px) { #${TILES_ID} { display: none; } }`;

const BASE = process.env.EXPO_BASE_URL ?? '';

/** Keeps the site working offline: see scripts/sw.js. Only built sites have it. */
const OFFLINE = `navigator.serviceWorker?.register('${BASE}/sw.js').catch(() => {})`;

/** The HTML around every exported page. Only runs while building. */
export default function Html({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content={color.bg} />
        <meta name="apple-mobile-web-app-title" content="Blunder Buddy" />
        <link rel="manifest" href={`${BASE}/manifest.json`} />
        <link rel="apple-touch-icon" href={`${BASE}/icons/180.png`} />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: BACKGROUND + ON_COMPUTERS }} />
        {process.env.NODE_ENV === 'production' && <script dangerouslySetInnerHTML={{ __html: OFFLINE }} />}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
