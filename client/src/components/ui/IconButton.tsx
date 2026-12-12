import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../../lib/utils";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  size?: "sm" | "md";
  active?: boolean;
}

/** Square icon-only button. `label` is used for the tooltip and screen readers. */
export const IconButton = forwardRef<HTMLButtonElement, Props>(function IconButton(
  { label, children, size = "md", active, className, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg text-muted transition-colors",
        "hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-40",
        size === "sm" ? "size-7" : "size-9",
        active && "bg-surface-2 text-fg",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
