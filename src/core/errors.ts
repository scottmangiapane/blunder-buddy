/** What to tell the user about something caught. This app's own errors are written to be read. */
export const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);
