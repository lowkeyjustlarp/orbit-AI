import { useId } from "react";
import { cn } from "../lib/utils";

export function LogoMark({ className }: { className?: string }) {
  // Unique gradient id per instance (duplicate ids break when one copy is hidden).
  const gradientId = `nx-logo-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--nx-accent)" />
          <stop offset="1" stopColor="var(--nx-accent-2)" />
        </linearGradient>
      </defs>
      {/* A little planet with a tilted orbit and a moon going around it */}
      <g transform="rotate(-24 32 32)">
        <path d="M5 32 A27 10 0 0 1 59 32" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        <circle cx="32" cy="32" r="12" fill={`url(#${gradientId})`} />
        <path d="M5 32 A27 10 0 0 0 59 32" fill="none" stroke={`url(#${gradientId})`} strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx="54" cy="19" r="4" fill="var(--nx-accent)" className="nx-logo-moon" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <LogoMark />
      {!compact && (
        <span className="nx-display nx-wordmark text-[15px] font-semibold whitespace-nowrap">
          <span className="nx-display-scale">
            <span className="tracking-[0.18em]">ORBIT</span> <span className="nx-gradient-text tracking-[0.18em]">AI</span>
          </span>
        </span>
      )}
    </div>
  );
}
