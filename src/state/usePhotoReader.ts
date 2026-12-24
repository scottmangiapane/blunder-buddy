import { useEffect, useRef, useState } from 'react';
import { messageOf } from '../core/errors';
import { positionLink, toFen } from '../core/position';
import { type Corners, middle } from '../photo/geometry';
import { openShared, pickPhoto } from '../photo/pickPhoto';
import { closeReader, findBoard, preloadReader, readPieces, tidyCorners } from '../photo/reader';
import type { Photo } from '../photo/types';
import { handOver } from './photoReading';

/**
 * Everything between choosing a photo and having a position: finding the board, its corners and its pieces.
 * If `shared`, it starts with the picture shared from another app.
 */
export function usePhotoReader(shared: boolean) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [opening, setOpening] = useState(shared);
  const [corners, setCorners] = useState<Corners | null>(null);
  const [sure, setSure] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** The latest photo, so that a slow answer about an earlier one is ignored. */
  const current = useRef<Photo | null>(null);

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

  useEffect(() => {
    preloadReader();
    if (shared) openShared().then(show, fail);
    return () => {
      current.current = null;
      closeReader();
    };
  }, [shared]);

  const startOver = () => {
    current.current = null;
    setPhoto(null);
    setError('');
  };

  /** Gives the link to the position editor, or null if the pieces couldn't be read. */
  const read = async () => {
    if (!photo || !corners || busy) return null;
    setBusy(true);
    setError('');
    try {
      // Only now, since doing it after each drag would pull that corner back towards the ones still to be fixed.
      const tidied = await tidyCorners(corners);
      setCorners(tidied);
      const reading = await readPieces(tidied);
      const link = positionLink('setup', toFen(reading.setup));
      handOver(link, { ...reading, ...photo });
      return link;
    } catch (e) {
      setError(messageOf(e, 'That photo couldn’t be read.'));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { photo, opening, corners, sure, busy, error, choose, startOver, setCorners, read };
}
