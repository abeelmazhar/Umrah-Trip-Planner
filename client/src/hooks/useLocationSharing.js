import { useCallback, useEffect, useRef, useState } from 'react';
import useShareLocation from '../api/useShareLocation';
import useStopLocation from '../api/useStopLocation';
import { getErrorMessage } from '../utils/helpers';
import { getPosition } from '../utils/geo';

const SEND_EVERY_MS = 30000;

/**
 * Live-location sharing for one group.
 *  - start(minutes): ask permission, send the first position with the duration
 *  - while sharing and the page is open: watch the position and send it at most every 30 s
 *  - stop(): tell the server to forget the position
 * The server also switches sharing off when the time is up.
 */
export default function useLocationSharing(groupId, initialUntil, onChange) {
  const [until, setUntil] = useState(initialUntil ? new Date(initialUntil) : null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  const [myPosition, setMyPosition] = useState(null);
  const lastSent = useRef(0);
  const lock = useRef(false);
  const { mutateAsync: sendLocation, mutate: updateLocation } = useShareLocation();
  const { mutateAsync: endLocation } = useStopLocation();
  const active = Boolean(until && until > new Date());

  const start = useCallback(
    async (minutes) => {
      if (lock.current) return;
      lock.current = true;
      setError('');
      setBusy(minutes);
      try {
        const pos = await getPosition();
        setMyPosition(pos);
        const res = await sendLocation({ id: groupId, body: { ...pos, minutes } });
        lastSent.current = Date.now();
        setUntil(new Date(res.until));
        onChange?.();
      } catch (err) {
        setError(err.code ? `geo:${err.code}` : getErrorMessage(err));
      } finally {
        lock.current = false;
        setBusy(null);
      }
    },
    [groupId, onChange, sendLocation]
  );

  const stop = useCallback(async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy('stop');
    setUntil(null);
    try {
      await endLocation(groupId);
      onChange?.();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }, [endLocation, groupId, onChange]);

  // Keep sending fresh positions while sharing is on.
  useEffect(() => {
    if (!active || !navigator.geolocation) return undefined;
    const watchId = navigator.geolocation.watchPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
        setMyPosition(pos);
        if (Date.now() - lastSent.current < SEND_EVERY_MS) return;
        lastSent.current = Date.now();
        updateLocation(
          { id: groupId, body: pos },
          { onError: (err) => { if (err.response?.status === 409) setUntil(null); } }
        );
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
    const timer = setTimeout(() => setUntil(null), until - new Date());
    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
    };
  }, [active, groupId, updateLocation, until]);

  return { active, until, start, stop, error, myPosition, busy };
}
