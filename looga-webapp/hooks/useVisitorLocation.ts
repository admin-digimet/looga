'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  parseCoordinates,
  type Coordinates,
} from '../../packages/event-ui/coordinates';

type Status = 'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable';
export function useVisitorLocation() {
  const [position, setPosition] = useState<Coordinates | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const requestId = useRef(0);
  useEffect(
    () => () => {
      requestId.current++;
    },
    [],
  );
  const clear = useCallback(() => {
    requestId.current++;
    setPosition(null);
    setStatus('idle');
  }, []);
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') clear();
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', clear);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', clear);
    };
  }, [clear]);
  useEffect(() => {
    if (status !== 'ready' || !navigator.permissions) return;
    let disposed = false;
    let permission: PermissionStatus | undefined;
    const check = () => {
      if (permission?.state !== 'granted') clear();
    };
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((result) => {
        if (disposed) return;
        permission = result;
        result.addEventListener('change', check);
        check();
      })
      .catch(() => {});
    return () => {
      disposed = true;
      permission?.removeEventListener('change', check);
    };
  }, [status, clear]);
  const request = useCallback(() => {
    const id = ++requestId.current;
    setPosition(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      return;
    }
    setStatus('requesting');
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (id !== requestId.current) return;
          if (document.visibilityState === 'hidden') {
            clear();
            return;
          }
          const point = parseCoordinates(coords.latitude, coords.longitude);
          setPosition(point);
          setStatus(point ? 'ready' : 'unavailable');
        },
        (error) => {
          if (id !== requestId.current) return;
          setPosition(null);
          setStatus(error.code === 1 ? 'denied' : 'unavailable');
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
      );
    } catch {
      if (id === requestId.current) setStatus('unavailable');
    }
  }, [clear]);
  return { position, status, request, clear };
}
