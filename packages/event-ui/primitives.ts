// Shared UI factory: each host supplies its own React runtime.
// Type-only alias resolves to the consuming application's @types/react.
import type * as React from "@looga/react-types";

type Runtime = Pick<typeof React, "createElement" | "useRef" | "useEffect" | "useId">;
type Variant = "primary" | "secondary" | "tertiary";
type Tone = "success" | "warning" | "error" | "info";
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  loadingLabel?: string;
};
type DialogProps = {
  open: boolean;
  presentation?: "center" | "sheet";
  onClose: () => void;
  title: string;
  children: React.ReactNode;
};

export function createEventUi(runtime: Runtime) {
  const h = runtime.createElement;

  function Button({ variant = "primary", loading = false, loadingLabel = "Chargement…",
    disabled, children, className, type = "button", ...rest }: ButtonProps) {
    return h("button", {
      ...rest, type, disabled: disabled || loading, "aria-busy": loading || undefined,
      "data-variant": variant,
      className: ["looga-ui-button", className].filter(Boolean).join(" "),
    }, loading ? h("span", { className: "looga-ui-spinner", "aria-hidden": true }) : null,
    loading ? loadingLabel : children);
  }

  function Skeleton({ width = "100%", height = 16 }: { width?: string | number; height?: string | number }) {
    return h("div", { className: "looga-ui-skeleton", "aria-hidden": true, style: { width, height } });
  }

  function StatusMessage({ tone, title, children }: { tone: Tone; title: string; children?: React.ReactNode }) {
    const glyph: Record<Tone, string> = { success: "✓", warning: "!", error: "×", info: "i" };
    return h("div", { className: "looga-ui-status", "data-tone": tone,
      role: tone === "error" ? "alert" : "status" },
      h("span", { className: "looga-ui-status-icon", "aria-hidden": true }, glyph[tone]),
      h("div", { style: { minWidth: 0 } }, h("strong", null, title),
        children == null ? null : h("p", null, children)));
  }

  function EmptyState({ title, description, action }: {
    title: string; description?: string; action?: React.ReactNode;
  }) {
    return h("section", { className: "looga-ui-card looga-ui-empty" },
      h("h2", { style: { fontSize: 20, fontWeight: 700 } }, title),
      description ? h("p", null, description) : null, action);
  }

  function Dialog({ open, onClose, title, children, presentation = "center" }: DialogProps) {
    const ref = runtime.useRef<HTMLDialogElement>(null);
    const titleId = runtime.useId();
    runtime.useEffect(() => {
      const dialog = ref.current;
      if (!dialog) return;
      if (open && !dialog.open) dialog.showModal();
      else if (!open && dialog.open) dialog.close();
    }, [open]);
    return h("dialog", {
      ref, className: "looga-ui-dialog", "data-presentation": presentation, "aria-labelledby": titleId,
      onCancel: (event: React.SyntheticEvent<HTMLDialogElement>) => {
        event.preventDefault();
        onClose();
      },
    }, h("header", { className: "looga-ui-dialog-header" },
      h("h2", { id: titleId }, title),
      h(Button, { variant: "secondary", onClick: onClose, "aria-label": "Fermer" }, "×")),
    children);
  }
  return { Button, Skeleton, StatusMessage, EmptyState, Dialog };
}
