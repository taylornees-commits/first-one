import type { ButtonHTMLAttributes, FormEvent, ReactNode } from "react";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "gold";
}) {
  const styles = {
    primary: "bg-ink-4 text-white hover:bg-ink-3 border border-white/10",
    gold: "bg-gold text-ink hover:bg-gold-2 font-semibold",
    ghost: "bg-transparent text-white/80 hover:bg-white/10 border border-transparent",
    danger: "bg-red-900/40 text-red-100 hover:bg-red-900/70 border border-red-500/30",
  }[variant];
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm disabled:opacity-40 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-white/50">
        {label}
      </span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-md border border-white/10 bg-ink-2 px-2.5 py-1.5 text-sm text-white outline-none focus:border-gold/60";

export function Modal({
  title,
  children,
  onClose,
  onSubmit,
  submitLabel = "Save",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onSubmit?: (e: FormEvent) => void;
  submitLabel?: string;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <form
        className="w-full max-w-lg rounded-xl border border-white/10 bg-ink-2 p-5 shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.(e);
        }}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-paper">{title}</h2>
          <button type="button" className="text-white/50 hover:text-white" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="space-y-3">{children}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {onSubmit && (
            <Button type="submit" variant="gold">
              {submitLabel}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export function TradeBadge({ trade }: { trade: string }) {
  const map: Record<string, string> = {
    electrical: "bg-blue-500/20 text-blue-200 border-blue-400/30",
    mechanical: "bg-emerald-500/20 text-emerald-200 border-emerald-400/30",
    controls: "bg-purple-500/20 text-purple-200 border-purple-400/30",
  };
  return (
    <span
      className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${map[trade] ?? "bg-white/10"}`}
    >
      {trade}
    </span>
  );
}
