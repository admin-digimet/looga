'use client';
import { useEffect, useRef } from 'react';

// For legacy overlays that are not native <dialog> elements.
export function useModalFocus() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const previous = document.activeElement;
    const controls = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href],button:enabled,input:enabled,[tabindex="0"]',
        ),
      ).filter((el) => el.getClientRects().length);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = controls(),
        first = items[0],
        last = items.at(-1);
      if (!first || !last) {
        e.preventDefault();
        return;
      }
      if (
        !panel.contains(document.activeElement) ||
        document.activeElement === (e.shiftKey ? first : last)
      ) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    controls()[0]?.focus();
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, []);
  return ref;
}
