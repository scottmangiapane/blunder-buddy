import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { messageOf } from '../core/errors';
import { positionLink, toFen } from '../core/position';
import { type Corners, middle } from '../photo/geometry';
import { openShared, pickPhoto } from '../photo/pickPhoto';
import { closeReader, findBoard, preloadReader, readPieces, tidyCorners } from '../photo/reader';
import type { Photo } from '../photo/types';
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
  /** The latest photo, so that a slow answer about an earlier one is ignored. */
  const current = useRef<Photo | null>(null);

  const readFrom = async (from: Photo, placed: Corners) => {
    setBusy(true);
    setError('');
    try {
      // Only now, since doing it after each drag would pull that corner back towards the ones still to be fixed.
      const tidied = await tidyCorners(placed);
      if (current.current !== from) return;
      setCorners(tidied);
      const reading = await readPieces(tidied);
      if (current.current !== from) return;
      const link = positionLink('setup', toFen(reading.setup));
      handOver(link, { ...reading, ...from });
      onRead(link);
    } catch (e) {
      if (current.current === from) setError(messageOf(e, 'That photo couldn’t be read.'));
    } finally {
      setBusy(false);
    }
  };

  const show = async (picked: Photo) => {
    current.current = picked;
    setOpening(false);
    setPhoto(picked);
    setCorners(null);
    try {
      const found = await findBoard();
      if (current.current !== picked) return;
      setCorners(found.corners);
      setSure(found.sure);
      if (found.sure) await readFrom(picked, found.corners);
    } catch (e) {
      if (current.current !== picked) return;
      setError(messageOf(e, 'The board couldn’t be found.'));
      setCorners(middle(picked));
      setSure(false);
    }
  };

  const fail = (e: unknown) => {
    setOpening(false);
    setError(messageOf(e, 'That photo couldn’t be opened.'));
  };

  const choose = (from: 'camera' | 'library') => {
    setError('');
    pickPhoto(from).then((picked) => picked && show(picked), fail);
  };

  const start = useEffectEvent(() => {
    preloadReader();
    if (shared) openShared().then(show, fail);
  });

  useEffect(() => {
    start();
    return () => {
      current.current = null;
      closeReader();
    };
  }, []);

  const startOver = () => {
    current.current = null;
    setPhoto(null);
    setError('');
  };

  const read = () => {
    if (photo && corners && !busy) void readFrom(photo, corners);
  };

  return { photo, opening, corners, sure, busy, error, choose, startOver, setCorners, read };
}
