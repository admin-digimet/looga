// V03 shared layout helpers. Explicit device widths are for preview only.
export const PREVIEW_WIDTHS = { mobile: 390, tablet: 820, desktop: 1440 } as const;
export const LAYOUT_BREAKPOINTS = { tablet: 768, desktop: 1024 } as const;
export function layoutForWidth(width: number) {
  if (width >= LAYOUT_BREAKPOINTS.desktop) return { columns: 3, hero: "21:9", margin: 32, booking: "sidebar" } as const;
  if (width >= LAYOUT_BREAKPOINTS.tablet) return { columns: 2, hero: "16:9", margin: 24, booking: "bottom" } as const;
  return { columns: 1, hero: "4:3", margin: 16, booking: "bottom" } as const;
}
