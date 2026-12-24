import { useEffect, useRef, useState } from 'react';
import { messageOf } from '../core/errors';
import { positionLink, toFen } from '../core/position';
import { type Corners, middle } from '../photo/geometry';
import { pickPhoto } from '../photo/pickPhoto';
import { closeReader, findBoard, preloadReader, readPieces, snapCorners } from '../photo/reader';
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
  const moves = useRef(0);

  useEffect(() => {
    preloadReader();
    return () => {
      current.current = null;
      closeReader();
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
      const found = await findBoard();
      if (current.current !== picked) return;
      setCorners(found.corners);
      setSure(found.sure);
    } catch (e) {
      if (current.current !== picked) return;
      setError(messageOf(e, 'That photo couldn’t be opened.'));
      if (picked) {
        setCorners(middle(picked));
        setSure(false);
      }
    }
  };

  const startOver = () => {
    current.current = null;
    moves.current++;
    setPhoto(null);
    setError('');
  };

  const snap = async (rough: Corners) => {
    const move = ++moves.current;
    const found = await snapCorners(rough).catch(() => null);
    // Unless a corner has been moved again meanwhile.
    if (!found || move !== moves.current) return;
    setCorners(found.corners);
    setSure(found.sure);
  };

  /** For while a corner is being dragged. */
  const drag = (next: Corners) => {
    moves.current++;
    setCorners(next);
  };

  /** Gives the link to the position editor, or null if the pieces couldn't be read. */
  const read = async () => {
    if (!photo || !corners || busy) return null;
    setBusy(true);
    setError('');
    try {
      const reading = await readPieces(corners);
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

  return { photo, corners, sure, busy, error, choose, startOver, drag, snap, read };
}
