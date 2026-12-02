// A minimal React-compatible function component, without JSX/runtime imports.
export function SharedUiProbe(): string {
  return "V01 — Module partagé opérationnel";
}

// Unique Tailwind utilities to verify scanning outside each app root.
export const sharedUiProbeClassName =
  "rounded-[13px] bg-[#24152f] p-[19px] text-[#ff9a70]";
