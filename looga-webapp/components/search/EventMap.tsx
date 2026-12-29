'use client';
import { useEffect, useRef, useState } from 'react';
import type { Event } from '@/types';
import { cardPrice } from '../EventCard';
import 'leaflet/dist/leaflet.css';

export function EventMap({ events }: { events: Event[] }) {
  const element = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let remove: (() => void) | undefined;
    setFailed(false);
    // @ts-expect-error Leaflet 1.9.4 ships without TypeScript declarations
    import('leaflet')
      .then((L) => {
        if (disposed || !element.current) return;
        const map = L.map(element.current);
        remove = () => map.remove();
        L.tileLayer(
          process.env.NEXT_PUBLIC_LOOGA_TILE_URL ||
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        )
          .on('tileerror', () => {
            if (!disposed) setFailed(true);
          })
          .addTo(map);
        const bounds = L.latLngBounds([]);
        const groups = new Map<string, HTMLDivElement>();
        const points = new Map<string, number[]>();
        const names = new Map<string, string>();
        for (const event of events) {
          if (
            event.secretLocation ||
            event.latitude == null ||
            event.longitude == null
          )
            continue;
          const point = [event.latitude, event.longitude];
          const key = point.join(',');
          let list = groups.get(key);
          if (!list) {
            list = document.createElement('div');
            groups.set(key, list);
            bounds.extend(point);
            points.set(key, point);
            names.set(key, event.name);
          }
          const link = document.createElement('a');
          link.href = '/events/' + encodeURIComponent(event.id);
          link.textContent = [
            event.name,
            event.date,
            event.time,
            cardPrice(event),
          ]
            .filter(Boolean)
            .join(' · ');
          link.style.padding = '12px 0';
          link.style.display = 'block';
          list.append(link);
        }
        for (const [key, list] of groups) {
          const count = list.childElementCount;
          const title =
            count > 1 ? count + ' événements au même endroit' : names.get(key);
          L.marker(points.get(key), {
            title,
            alt: title,
            keyboard: true,
            icon: L.divIcon({
              className: 'ux-pin',
              iconSize: [48, 48],
              html:
                '<span aria-hidden="true">' +
                (count > 1 ? count : '●') +
                '</span>',
            }),
          })
            .addTo(map)
            .bindPopup(list, { maxHeight: 180 });
        }
        if (bounds.isValid())
          map.fitBounds(bounds, { padding: [25, 25], maxZoom: 16 });
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      remove?.();
    };
  }, [events]);
  return (
    <div className="my-4">
      <div
        className="relative z-0 rounded-xl h-80"
        ref={element}
        aria-label="Carte des événements"
      />
      {failed && (
        <p role="status">
          Carte indisponible ou incomplète. Consulte la liste ci-dessous.
        </p>
      )}
    </div>
  );
}
