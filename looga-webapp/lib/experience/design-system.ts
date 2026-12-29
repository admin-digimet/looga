import { experienceTokens as t } from '../../../packages/event-ui/experience-tokens';

export const EXPERIENCE_THEME_CLASS = 'looga-experience';
export const EXPERIENCE_FONT_PATHS = [
  '/experience/fonts/archivo-variable.woff2',
  '/experience/fonts/inter-variable.woff2',
] as const;
export const EXPERIENCE_FONT_FAMILIES = {
  heading: '"Looga Experience Archivo", "Looga Experience Inter", system-ui, sans-serif',
  body: '"Looga Experience Inter", system-ui, sans-serif',
} as const;

const colorVars = Object.entries(t.color).flatMap(([group, values]) =>
  Object.entries(values).flatMap(([name, value]) => typeof value === 'string'
    ? [`--exp-${group}-${name}: ${value};`]
    : Object.entries(value).map(([key, hex]) => `--exp-${group}-${name}-${key}: ${hex};`))
).join('\n  ');
const spaceVars = Object.entries(t.space).map(([key, value]) => `--exp-space-${key}: ${value / 16}rem;`).join('\n  ');
const radiusVars = Object.entries(t.radius).map(([key, value]) => `--exp-radius-${key}: ${value}px;`).join('\n  ');
const typeStyle = (spec: { size: number; lineHeight: number; weight: number }) =>
  `font-size: ${spec.size / 16}rem; line-height: ${spec.lineHeight / spec.size}; font-weight: ${spec.weight};`;

export const experienceStyles = `
@font-face {
  font-family: "Looga Experience Archivo";
  src: url("${EXPERIENCE_FONT_PATHS[0]}") format("woff2");
  font-weight: 700 800; font-style: normal; font-display: swap;
}
@font-face {
  font-family: "Looga Experience Inter";
  src: url("${EXPERIENCE_FONT_PATHS[1]}") format("woff2");
  font-weight: 400 700; font-style: normal; font-display: swap;
}
.looga-experience {
  ${colorVars}
  ${spaceVars}
  ${radiusVars}
  --exp-font-heading: ${EXPERIENCE_FONT_FAMILIES.heading};
  --exp-font-body: ${EXPERIENCE_FONT_FAMILIES.body};
  --exp-focus: var(--exp-border-focusLight);
  --exp-touch: ${t.size.touchTargetMin}px;
  --exp-primary-height: ${t.size.button.primary}px;
  --exp-control-height: ${t.size.button.default}px;
  --exp-transition: ${t.motion.durationMs.control}ms ${t.motion.easing};
  --exp-shadow-hover: ${t.shadow.hover};
  color: var(--exp-text-primary); background: var(--exp-surface-page);
  font-family: var(--exp-font-body); ${typeStyle(t.typography.scale.body)}
  margin: 0; min-width: 0; color-scheme: light;
}
.looga-experience *, .looga-experience *::before, .looga-experience *::after { box-sizing: border-box; }
.looga-experience .exp-container { max-width: ${t.layout.containerMax}px; margin: 0 auto; padding: var(--exp-space-6) var(--exp-space-4) var(--exp-space-16); }
.looga-experience .exp-display, .looga-experience h1, .looga-experience h2, .looga-experience h3, .looga-experience .exp-h1, .looga-experience .exp-h2, .looga-experience .exp-h3 {
  font-family: var(--exp-font-heading); margin: 0; overflow-wrap: anywhere; letter-spacing: -.02em;
}
.looga-experience .exp-display { ${typeStyle(t.typography.scale.display.mobile)} }
.looga-experience h1, .looga-experience .exp-h1 { ${typeStyle(t.typography.scale.h1.mobile)} }
.looga-experience h2, .looga-experience .exp-h2 { ${typeStyle(t.typography.scale.h2.mobile)} }
.looga-experience h3, .looga-experience .exp-h3 { ${typeStyle(t.typography.scale.h3.mobile)} }
.looga-experience p { margin: 0; overflow-wrap: anywhere; }
.looga-experience .exp-muted { color: var(--exp-text-secondary); }
.looga-experience .exp-caption { ${typeStyle(t.typography.scale.caption)} color: var(--exp-text-secondary); }
.looga-experience .exp-number { font-variant-numeric: tabular-nums; }
.looga-experience .exp-header { display: flex; align-items: center; justify-content: space-between; gap: var(--exp-space-3); flex-wrap: wrap; padding-bottom: var(--exp-space-5); }
.looga-experience .exp-brand { font-family: var(--exp-font-heading); color: var(--exp-brand-violet); font-size: 1.5rem; font-weight: 800; }
.looga-experience .exp-hero { --exp-focus: var(--exp-border-focusDark); border-radius: var(--exp-radius-immersive); background: var(--exp-brand-violetDeep); color: var(--exp-text-inverse); padding: var(--exp-space-6); display: grid; gap: var(--exp-space-4); }
.looga-experience .exp-hero .exp-caption { color: var(--exp-brand-orangeGlow); }
.looga-experience .exp-hero p { max-width: 60ch; }
.looga-experience .exp-section { margin-top: var(--exp-space-10); display: grid; gap: var(--exp-space-4); }
.looga-experience .exp-grid { display: grid; grid-template-columns: minmax(0,1fr); gap: var(--exp-space-4); }
.looga-experience .exp-panel, .looga-experience .looga-ui-card { display: grid; gap: var(--exp-space-4); padding: var(--exp-space-5); min-width: 0; background: var(--exp-surface-panel); border: 1px solid var(--exp-border-subtle); border-radius: var(--exp-radius-card); }
.looga-experience .exp-stack { display: grid; gap: var(--exp-space-3); min-width: 0; }
.looga-experience .exp-row { display: flex; align-items: center; flex-wrap: wrap; gap: var(--exp-space-3); }
.looga-experience .exp-divider { border: 0; border-top: 1px solid var(--exp-border-subtle); margin: 0; }
.looga-experience .exp-swatch-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%, 112px),1fr)); gap: var(--exp-space-3); }
.looga-experience .exp-swatch { display: grid; gap: var(--exp-space-1); min-width: 0; }
.looga-experience .exp-color { height: var(--exp-space-16); border: 1px solid var(--exp-border-subtle); border-radius: var(--exp-radius-control); background: var(--swatch); }
.looga-experience .looga-ui-button, .looga-experience .exp-button, .looga-experience .exp-icon-button {
  appearance: none; font-family: var(--exp-font-body); ${typeStyle(t.typography.scale.label)}
  min-height: var(--exp-control-height); min-width: var(--exp-touch); padding: var(--exp-space-2) var(--exp-space-4);
  display: inline-flex; align-items: center; justify-content: center; gap: var(--exp-space-2);
  text-decoration: none; border: 1px solid var(--exp-border-control); border-radius: var(--exp-radius-control);
  color: var(--exp-brand-violet); background: var(--exp-surface-panel); cursor: pointer; text-align: center;
  transition: background-color var(--exp-transition), border-color var(--exp-transition), color var(--exp-transition);
  overflow-wrap: anywhere; max-width: 100%;
}
.looga-experience .looga-ui-button[data-variant="primary"], .looga-experience .exp-button[data-variant="primary"] {
  min-height: var(--exp-primary-height); color: var(--exp-text-inverse); background: var(--exp-brand-orangeAction); border-color: var(--exp-brand-orangeAction);
}
.looga-experience :is(.looga-ui-button,.exp-button)[data-variant="primary"]:not(:disabled):hover { background: var(--exp-brand-orangeHover); border-color: var(--exp-brand-orangeHover); }
.looga-experience :is(.looga-ui-button,.exp-button)[data-variant="primary"]:not(:disabled):active { background: var(--exp-brand-orangeActive); border-color: var(--exp-brand-orangeActive); }
.looga-experience :is(.looga-ui-button,.exp-button,.exp-icon-button):not([data-variant="primary"]):not(:disabled):hover { background: var(--exp-brand-violetTint); }
.looga-experience :is(.looga-ui-button,.exp-button,.exp-icon-button):not([data-variant="primary"]):not(:disabled):active { border-color: var(--exp-brand-violet); }
.looga-experience :is(.looga-ui-button,.exp-button,.exp-icon-button):disabled { color: var(--exp-text-disabled); background: var(--exp-surface-disabled); border-color: var(--exp-border-control); cursor: not-allowed; }
.looga-experience .looga-ui-spinner, .looga-experience .exp-spinner { width: 16px; height: 16px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; flex: none; }
.looga-experience .exp-icon-button { width: var(--exp-touch); padding: 0; flex: none; font-size: 1.25rem; }
.looga-experience .exp-link { color: var(--exp-brand-violet); text-decoration: underline; text-underline-offset: .18em; }
.looga-experience :is(button,a,input,select,summary,[tabindex]):focus-visible { outline: ${t.size.focusRing}px solid var(--exp-focus); outline-offset: ${t.size.focusOffset}px; }
.looga-experience .exp-field { display: grid; gap: var(--exp-space-1); min-width: 0; }
.looga-experience .exp-field label, .looga-experience .exp-field legend { ${typeStyle(t.typography.scale.label)} }
.looga-experience :is(.exp-input,.exp-select) { width: 100%; min-height: var(--exp-control-height); font: inherit; color: var(--exp-text-primary); background: var(--exp-surface-panel); border: 1px solid var(--exp-border-control); border-radius: var(--exp-radius-control); padding: var(--exp-space-2) var(--exp-space-3); }
.looga-experience :is(.exp-input,.exp-select)::placeholder { color: var(--exp-text-secondary); opacity: 1; }
.looga-experience :is(.exp-input,.exp-select)[aria-invalid="true"] { border-color: var(--exp-status-danger-text); }
.looga-experience :is(.exp-input,.exp-select):disabled { color: var(--exp-text-disabled); background: var(--exp-surface-disabled); }
.looga-experience .exp-help { ${typeStyle(t.typography.scale.caption)} color: var(--exp-text-secondary); }
.looga-experience .exp-error { color: var(--exp-status-danger-text); }
.looga-experience .exp-chip-list { display: flex; flex-wrap: nowrap; align-items: center; gap: var(--exp-space-2); min-width: 0; overflow-x: auto; padding: var(--exp-space-1); }
.looga-experience .exp-chip { flex: 0 0 auto; position: relative; }
.looga-experience .exp-chip input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }
.looga-experience .exp-chip span { min-height: var(--exp-touch); display: flex; align-items: center; justify-content: center; gap: var(--exp-space-1); padding: var(--exp-space-2) var(--exp-space-3); border: 1px solid var(--exp-border-control); border-radius: var(--exp-radius-pill); color: var(--exp-text-primary); background: var(--exp-surface-panel); ${typeStyle(t.typography.scale.label)} }
.looga-experience .exp-chip input:checked + span { border-color: var(--exp-brand-violet); color: var(--exp-brand-violet); background: var(--exp-brand-violetTint); }
.looga-experience .exp-chip input:checked + span::before { content: "✓"; }
.looga-experience .exp-chip input:focus-visible + span { outline: 2px solid var(--exp-focus); outline-offset: 2px; }
.looga-experience .exp-chip input:disabled + span { color: var(--exp-text-disabled); background: var(--exp-surface-disabled); }
.looga-experience :is(.exp-badge,.looga-ui-status) { --exp-state-ink: var(--exp-status-neutral-text); --exp-state-bg: var(--exp-status-neutral-background); color: var(--exp-state-ink); background: var(--exp-state-bg); }
.looga-experience :is(.exp-badge,.looga-ui-status)[data-tone="success"] { --exp-state-ink: var(--exp-status-success-text); --exp-state-bg: var(--exp-status-success-background); }
.looga-experience :is(.exp-badge,.looga-ui-status)[data-tone="warning"] { --exp-state-ink: var(--exp-status-warning-text); --exp-state-bg: var(--exp-status-warning-background); }
.looga-experience :is(.exp-badge,.looga-ui-status)[data-tone="danger"], .looga-experience .looga-ui-status[data-tone="error"] { --exp-state-ink: var(--exp-status-danger-text); --exp-state-bg: var(--exp-status-danger-background); }
.looga-experience :is(.exp-badge,.looga-ui-status)[data-tone="info"] { --exp-state-ink: var(--exp-status-info-text); --exp-state-bg: var(--exp-status-info-background); }
.looga-experience .exp-badge { display: inline-flex; align-items: center; padding: var(--exp-space-1) var(--exp-space-2); border-radius: var(--exp-radius-small); ${typeStyle(t.typography.scale.caption)} }
.looga-experience .looga-ui-status { display: flex; align-items: flex-start; gap: var(--exp-space-2); padding: var(--exp-space-3); border-radius: var(--exp-radius-control); }
.looga-experience .looga-ui-status-icon { flex: none; font-weight: 700; }
.looga-experience .looga-ui-skeleton { background: var(--exp-surface-subtle); border-radius: var(--exp-radius-small); min-height: 12px; max-width: 100%; }
.looga-experience .looga-ui-empty { text-align: center; align-items: center; }
.looga-experience .exp-details { border: 1px solid var(--exp-border-subtle); border-radius: var(--exp-radius-control); padding: 0 var(--exp-space-3); }
.looga-experience .exp-details summary { min-height: var(--exp-touch); padding: var(--exp-space-2) 0; cursor: pointer; font-weight: 600; }
.looga-experience .exp-details p { padding: 0 0 var(--exp-space-3); }
.looga-experience .exp-popover, .looga-experience .looga-ui-dialog { color: var(--exp-text-primary); background: var(--exp-surface-panel); border: 1px solid var(--exp-border-control); border-radius: var(--exp-radius-card); padding: var(--exp-space-5); max-width: min(400px,calc(100% - 32px)); max-height: calc(100% - 32px); overflow: auto; box-shadow: ${t.shadow.overlay}; }
.looga-experience .looga-ui-dialog::backdrop { background: rgba(38,27,49,.55); }
.looga-experience .looga-ui-dialog-header { display: flex; align-items: center; justify-content: space-between; gap: var(--exp-space-3); margin-bottom: var(--exp-space-4); }
@media (min-width: ${t.layout.breakpoints.tablet}px) {
  .looga-experience .exp-container { padding-inline: var(--exp-space-6); }
  .looga-experience .exp-grid { grid-template-columns: repeat(2,minmax(0,1fr)); gap: var(--exp-space-6); }
  .looga-experience .exp-hero { padding: var(--exp-space-10); }
}
@media (min-width: ${t.layout.breakpoints.desktop}px) {
  .looga-experience .exp-container { padding-inline: var(--exp-space-8); }
  .looga-experience .exp-display { ${typeStyle(t.typography.scale.display.desktop)} }
  .looga-experience h1, .looga-experience .exp-h1 { ${typeStyle(t.typography.scale.h1.desktop)} }
  .looga-experience h2, .looga-experience .exp-h2 { ${typeStyle(t.typography.scale.h2.desktop)} }
  .looga-experience h3, .looga-experience .exp-h3 { ${typeStyle(t.typography.scale.h3.desktop)} }
}
@media (prefers-reduced-motion: reduce) {
  .looga-experience *, .looga-experience *::before, .looga-experience *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
}
`;
