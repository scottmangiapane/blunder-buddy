/** The position to edit, on its way back to the position editor, as a link to it. */
let waiting: string | null = null;

/**
 * For going back to an editor that's still open, but with another position. Changing its address on the way
 * would lose the position in a browser that's slow to go back, because the router doesn't wait long enough.
 */
export function editAgain(link: string) {
  waiting = link;
}

export function takeEdit() {
  const link = waiting;
  waiting = null;
  return link;
}
