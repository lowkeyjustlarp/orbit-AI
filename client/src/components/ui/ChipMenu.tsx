import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

export interface ChipMenuItem<T extends string> {
  id: T;
  label: string;
  description?: string;
  icon?: LucideIcon;
  /** Shown instead of an icon (used for personas) */
  emoji?: string;
}

interface Props<T extends string> {
  value: T;
  items: ChipMenuItem<T>[];
  onChange: (value: T) => void;
  title: string;
  disabled?: boolean;
  /** "accent" = highlighted chip, "subtle" = quieter chip */
  tone?: "accent" | "subtle";
  /** Hide the label on small screens to save space. */
  compactOnMobile?: boolean;
}

/** A small chip that opens an upward dropdown list (used in the message composer). */
export function ChipMenu<T extends string>({ value, items, onChange, title, disabled, tone = "accent", compactOnMobile }: Props<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = items.find((i) => i.id === value) ?? items[0];
  const renderIcon = (item: ChipMenuItem<T>, className: string) =>
    item.icon ? <item.icon className={className} /> : <span className="text-[13px] leading-none">{item.emoji ?? "•"}</span>;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`${title}: ${current.label}`}
        className={cn(
          "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50",
          tone === "accent"
            ? "border-accent/25 bg-accent/10 text-accent hover:bg-accent/15"
            : "border-line bg-surface-2/50 text-muted hover:text-fg",
        )}
      >
        {renderIcon(current, "size-3.5")}
        <span className={cn(compactOnMobile && "hidden sm:inline")}>{current.label}</span>
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div role="listbox" aria-label={title} className="animate-fade-up absolute bottom-full left-0 z-30 mb-2 max-h-[60dvh] w-64 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-2xl">
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-medium tracking-wider text-subtle uppercase">{title}</p>
          {items.map((item) => {
            const selected = item.id === value;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                }}
                className={cn("flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-2", selected && "bg-surface-2")}
              >
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                  {renderIcon(item, cn("size-4", selected ? "text-accent" : "text-muted"))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-fg">{item.label}</span>
                  {item.description && <span className="block truncate text-xs text-subtle">{item.description}</span>}
                </span>
                {selected && <Check className="mt-0.5 size-4 text-accent" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
