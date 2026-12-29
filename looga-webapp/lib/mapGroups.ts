import type { Event } from '@/types';

export function publicPoint(e: Event) {
  return (
    !e.secretLocation &&
    Number.isFinite(e.latitude) &&
    Number.isFinite(e.longitude) &&
    Math.abs(e.latitude!) <= 90 &&
    Math.abs(e.longitude!) <= 180
  );
}

// Compare projected pixels against stable anchors, independent of the viewport origin.
export function groupPoints<T extends { id: string }>(
  rows: T[],
  project: (row: T) => { x: number; y: number },
  size = 44,
) {
  type Group = { x: number; y: number; items: T[] };
  const cells = new Map<string, Group[]>();
  const groups: Group[] = [];
  for (const item of [...new Map(rows.map((e) => [e.id, e])).values()].sort(
    (a, b) => a.id.localeCompare(b.id),
  )) {
    const { x, y } = project(item);
    const i = Math.floor(x / size),
      j = Math.floor(y / size);
    let found: Group | undefined;
    for (let a = i - 1; a <= i + 1 && !found; a++)
      for (let b = j - 1; b <= j + 1 && !found; b++)
        found = cells
          .get(a + ',' + b)
          ?.find((g) => Math.hypot(x - g.x, y - g.y) <= size);
    if (found) {
      found.items.push(item);
      continue;
    }
    const key = i + ',' + j;
    const group = { x, y, items: [item] };
    groups.push(group);
    cells.set(key, [...(cells.get(key) ?? []), group]);
  }
  return groups;
}
