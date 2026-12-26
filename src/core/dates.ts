/** Such as "Dec 24", with the year if it isn't this one. */
export function shortDate(date: Date, now = new Date()): string {
  const year = date.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year });
}

/** The date in a PGN, "2026.12.24". Parts that aren't known are question marks. */
export function pgnDate(text = ''): Date | undefined {
  const [, year, month, day] = text.match(/^(\d{4})\.(\d{2})\.(\d{2})$/) ?? [];
  return year ? new Date(Number(year), Number(month) - 1, Number(day)) : undefined;
}
