import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { parseCoordinates, type Coordinates } from '../../../packages/event-ui/coordinates';

type Status = 'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable';
export function useVisitorLocation() {
  const [position,setPosition] = useState<Coordinates|null>(null);
  const [status,setStatus] = useState<Status>('idle');
  const [canAskAgain,setCanAskAgain] = useState(true);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>|null>(null);
  const stopTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const clear = useCallback(() => {
    generation.current++;
    stopTimer();
    setPosition(null);
    setStatus('idle');
  }, [stopTimer]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') clear();
    });
    return () => { generation.current++; stopTimer(); sub.remove(); };
  }, [clear,stopTimer]);
  const request = useCallback(async () => {
    const id = ++generation.current;
    stopTimer();
    setPosition(null);
    setStatus('requesting');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (id !== generation.current) return;
      setCanAskAgain(permission.canAskAgain);
      if (!permission.granted) { setStatus('denied'); return; }
      if (!(await Location.hasServicesEnabledAsync())) {
        if (id === generation.current) setStatus('unavailable');
        return;
      }
      if (id !== generation.current) return;
      timer.current = setTimeout(() => {
        if (id !== generation.current) return;
        generation.current++;
        timer.current = null;
        setPosition(null);
        setStatus('unavailable');
      },10000);
      const result = await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
      if (id !== generation.current) return;
      const point = parseCoordinates(result.coords.latitude,result.coords.longitude);
      setPosition(point);
      setStatus(point ? 'ready' : 'unavailable');
    } catch {
      if (id === generation.current) { setPosition(null); setStatus('unavailable'); }
    } finally {
      if (id === generation.current) stopTimer();
    }
  }, [stopTimer]);
  return {position,status,canAskAgain,request,clear};
}
