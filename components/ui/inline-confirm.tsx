"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** An in-page "Are you sure?" step, used instead of the browser's confirm pop-up. Cancel gets focus so Enter is safe. */
export function InlineConfirm({
  message,
  confirmLabel,
  busyLabel,
  tone = "danger",
  busy = false,
  error,
  onConfirm,
  onCancel,
  className
}: {
  message: string;
  confirmLabel: string;
  busyLabel?: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
}) {
  return (
    <div
      role="alertdialog"
      aria-label={message}
      className={cn("rounded-md border p-3", tone === "danger" ? "border-coral/40 bg-coral/10" : "border-line bg-panel", className)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onCancel();
      }}
    >
      <p className="text-sm leading-5 text-ink">{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant={tone} onClick={onConfirm} disabled={busy}>
          {busy && busyLabel ? busyLabel : confirmLabel}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={busy} autoFocus>
          Cancel
        </Button>
      </div>
      {error ? <p className="mt-2 text-xs leading-5 text-coral">{error}</p> : null}
    </div>
  );
}
