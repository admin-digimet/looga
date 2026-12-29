'use client';
import { useEffect, useRef, useState } from 'react';
import type { Event } from '@/types';
import { groupPoints, publicPoint } from '@/lib/mapGroups';
import { cardPrice, eventDate } from '../EventCard';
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
        const rows = events.filter(publicPoint);
        if (!rows.length) return;
        const point = (e: Event) => [e.latitude!, e.longitude!];
        const layer = L.layerGroup().addTo(map);
        map.fitBounds(L.latLngBounds(rows.map(point)), {
          padding: [25, 25],
          maxZoom: 16,
        });
        let pendingFocus: string | undefined;
        const redraw = () => {
          layer.clearLayers();
          for (const { items } of groupPoints(rows, (e) =>
            map.project(point(e)),
          )) {
            const first = items[0],
              count = items.length;
            const same = items.every(
              (e) =>
                e.latitude === first.latitude &&
                e.longitude === first.longitude,
            );
            const title =
              count === 1
                ? first.name
                : count +
                  (same
                    ? ' événements au même endroit'
                    : ' événements à proximité');
            const marker = L.marker(point(first), {
              title,
              keyboard: true,
              icon: L.divIcon({
                className: 'ux-pin',
                iconSize: [48, 48],
                html:
                  '<span aria-hidden="true">' +
                  (count > 1 ? count : '●') +
                  '</span>',
              }),
            }).addTo(layer);
            marker.getElement()?.setAttribute('aria-label', title);
            if (pendingFocus === first.id) {
              marker.getElement()?.focus({ preventScroll: true });
              pendingFocus = undefined;
            }
            if (!same && map.getZoom() < map.getMaxZoom()) {
              marker.on('click', () => {
                pendingFocus = first.id;
                map.setView(
                  point(first),
                  Math.min(map.getMaxZoom(), map.getZoom() + 2),
                );
              });
              continue;
            }
            const list = document.createElement('div');
            for (const e of items) {
              const link = document.createElement('a');
              link.href = '/events/' + encodeURIComponent(e.id);
              link.textContent = [e.name, eventDate(e), cardPrice(e)]
                .filter(Boolean)
                .join(' · ');
              link.style.cssText = 'display:block;padding:12px 0';
              list.append(link);
            }
            marker
              .bindPopup(list, { maxHeight: 180 })
              .on('popupopen', () =>
                list.querySelector('a')?.focus({ preventScroll: true }),
              )
              .on('popupclose', () => {
                if (!disposed)
                  marker.getElement()?.focus({ preventScroll: true });
              });
            list.onkeydown = (e) => {
              if (e.key === 'Escape') map.closePopup();
            };
          }
        };
        map.on('zoomend resize', redraw);
        redraw();
        remove = () => {
          map.off('zoomend resize', redraw);
          map.remove();
        };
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
