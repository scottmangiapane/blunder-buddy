import { useEffect, useRef, useState } from 'react';
import { messageOf } from '../core/errors';
import { positionLink, toFen } from '../core/position';
import { type Corners, isBoardShaped } from '../photo/geometry';
import { closeModels, preloadModels } from '../photo/models';
import { pickPhoto } from '../photo/pickPhoto';
import { findBoard, middle, readPieces } from '../photo/readBoard';
import { boardFit, snapCorners, toGray } from '../photo/snap';
import type { Photo } from '../photo/types';
import { handOver } from './photoReading';

/** Everything between choosing a photo and having a position: finding the board, its corners and its pieces. */
export function usePhotoReader() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [corners, setCorners] = useState<Corners | null>(null);
  const [sure, setSure] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** The latest photo, so that a slow answer about an earlier one is ignored. */
  const current = useRef<Photo | null>(null);

  useEffect(() => {
    preloadModels();
    return () => {
      current.current = null;
      closeModels();
    };
  }, []);

  const choose = async (from: 'camera' | 'library') => {
    setError('');
    let picked: Photo | null = null;
    try {
      picked = await pickPhoto(from);
      if (!picked) return;
      current.current = picked;
      setPhoto(picked);
      setCorners(null);
      const found = await findBoard(picked.pixels);
      if (current.current !== picked) return;
      setCorners(found.corners);
      setSure(found.sure);
    } catch (e) {
      if (current.current !== picked) return;
      setError(messageOf(e, 'That photo couldn’t be opened.'));
      if (picked) {
        setCorners(middle(picked.pixels));
        setSure(false);
      }
    }
  };

  const startOver = () => {
    current.current = null;
    setPhoto(null);
    setError('');
  };

  const snap = (rough: Corners) => {
    const gray = toGray(photo!.pixels);
    const snapped = snapCorners(gray, rough);
    const good = isBoardShaped(snapped) && Math.abs(boardFit(gray, snapped)) > 0.6;
    if (good) setCorners(snapped);
    setSure(good);
  };

  /** Gives the link to the position editor, or null if the pieces couldn't be read. */
  const read = async () => {
    if (!photo || !corners || busy) return null;
    setBusy(true);
    setError('');
    try {
      const reading = await readPieces(photo.pixels, corners);
      const link = positionLink('setup', toFen(reading.setup));
      handOver(link, { ...reading, uri: photo.uri, width: photo.pixels.width, height: photo.pixels.height });
      return link;
    } catch (e) {
      setError(messageOf(e, 'That photo couldn’t be read.'));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return { photo, corners, sure, busy, error, choose, startOver, setCorners, snap, read };
}
