/** The address of a file in `public/`. The dev server ignores the base URL that the live site needs. */
export const publicUrl = (path: string) => `${__DEV__ ? '' : (process.env.EXPO_BASE_URL ?? '')}/${path}`;
