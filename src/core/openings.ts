export type OpeningBook = Record<string, [eco: string, name: string]>;

/** Must match scripts/build-openings.mjs. */
export const positionKey = (fen: string) => fen.split(' ').slice(0, 2).join(' ');

let book: Promise<OpeningBook> | undefined;
export const loadOpenings = () =>
  (book ??= import('./openings.json').then((m) => (m.default ?? m) as unknown as OpeningBook));
