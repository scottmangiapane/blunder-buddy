import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { messageOf } from '../core/errors';
import { positionLink, toFen } from '../core/position';
import { type Corners, middle } from '../photo/geometry';
import { pickPhoto, sharedPhoto } from '../photo/pickPhoto';
import { closeReader, findBoard, openPhoto, preloadReader, readPieces, tidyCorners } from '../photo/reader';
import type { Photo, Picked } from '../photo/types';
import { handOver } from './photoReading';

/**
 * Everything between choosing a photo and having a position: finding the board, its corners and its pieces.
 * If `shared`, it starts with the picture shared from another app. `onRead` gets the link to the position editor.
 */
export function usePhotoReader(shared: boolean, onRead: (link: string) => void) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [opening, setOpening] = useState(shared);
  const [corners, setCorners] = useState<Corners | null>(null);
  const [sure, setSure] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Stands for the latest photo asked for, so that a slow answer about an earlier one is ignored. Null after leaving. */
  const turn = useRef<object | null>(null);

  const readFrom = async (from: Photo, placed: Corners) => {
    const mine = turn.current;
    setBusy(true);
    setError('');
    try {
      // Only now, since doing it after each drag would pull that corner back towards the ones still to be fixed.
      const tidied = await tidyCorners(placed);
      if (turn.current !== mine) return;
      setCorners(tidied);
      const reading = await readPieces(tidied);
      if (turn.current !== mine) return;
      const link = positionLink('setup', toFen(reading.setup));
      handOver(link, { ...reading, ...from });
      onRead(link);
    } catch (e) {
      if (turn.current === mine) setError(messageOf(e, 'That photo couldn’t be read.'));
    } finally {
      setBusy(false);
    }
  };

  const show = async (picked: Picked | null, mine: object) => {
    if (!picked || turn.current !== mine) return;
    const opened = { uri: picked.uri, ...(await openPhoto(picked.source)) };
    if (turn.current !== mine) return;
    setOpening(false);
    setPhoto(opened);
    setCorners(null);
    try {
      const found = await findBoard();
      if (turn.current !== mine) return;
      setCorners(found.corners);
      setSure(found.sure);
      if (found.sure) await readFrom(opened, found.corners);
    } catch (e) {
      if (turn.current !== mine) return;
      setError(messageOf(e, 'The board couldn’t be found.'));
      setCorners(middle(opened));
      setSure(false);
    }
  };

  const open = (picking: Promise<Picked | null>) => {
    const mine = (turn.current = {});
    picking.then((picked) => show(picked, mine)).catch((e: unknown) => {
      if (turn.current !== mine) return;
      setOpening(false);
      setError(messageOf(e, 'That photo couldn’t be opened.'));
    });
  };

  const start = useEffectEvent(() => {
    preloadReader();
    if (shared) open(sharedPhoto());
  });

  useEffect(() => {
    start();
    return () => {
      turn.current = null;
      closeReader();
    };
  }, []);

  const startOver = () => {
    turn.current = null;
    setPhoto(null);
    setError('');
  };

  const read = () => {
    if (photo && corners && !busy) void readFrom(photo, corners);
  };

  const choose = (from: 'camera' | 'library') => {
    setError('');
    open(pickPhoto(from));
  };

  return { photo, opening, corners, sure, busy, error, choose, startOver, setCorners, read };
}
