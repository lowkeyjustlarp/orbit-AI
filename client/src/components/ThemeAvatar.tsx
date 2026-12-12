import { useId } from "react";
import type { ThemeId } from "../types";
import { cn } from "../lib/utils";
import { LogoMark } from "./Logo";

// The assistant's avatar changes with the theme. All drawings are original SVGs
// that use the current accent colors.

function Gradient({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="var(--nx-accent)" />
        <stop offset="1" stopColor="var(--nx-accent-2)" />
      </linearGradient>
    </defs>
  );
}

/** Pixel robot for Arcade: drawn from a tiny 8x8 grid. */
const ROBOT = ["...##...", "...##...", ".######.", "##.##.##", "########", ".#....#.", ".######.", "#.#..#.#"];

export function ThemeAvatar({ theme, className }: { theme: ThemeId; className?: string }) {
  const gid = `av-${useId().replace(/:/g, "")}`;
  const stroke = `url(#${gid})`;
  const base = cn("size-8", className);

  switch (theme) {
    case "hacker":
      return (
        <svg viewBox="0 0 64 64" className={base} aria-hidden="true">
          <Gradient id={gid} />
          <rect x="6" y="10" width="52" height="44" rx="5" fill="none" stroke={stroke} strokeWidth="3.5" />
          <path d="M17 26l9 7-9 7" fill="none" stroke={stroke} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="31" y="38" width="15" height="4" fill="var(--nx-accent)">
            <animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite" calcMode="discrete" />
          </rect>
        </svg>
      );
    case "sakura":
      return (
        <svg viewBox="0 0 64 64" className={base} aria-hidden="true">
          <Gradient id={gid} />
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx="32" cy="17" rx="9" ry="13" fill={stroke} opacity="0.85" transform={`rotate(${r} 32 32)`} />
          ))}
          <circle cx="32" cy="32" r="10" fill="#fff" />
          <circle cx="28.5" cy="31" r="1.6" fill="#4a2541" />
          <circle cx="35.5" cy="31" r="1.6" fill="#4a2541" />
          <path d="M29.5 35q2.5 2.2 5 0" fill="none" stroke="#4a2541" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="26" cy="34.5" r="1.8" fill="#ff8fbf" opacity="0.7" />
          <circle cx="38" cy="34.5" r="1.8" fill="#ff8fbf" opacity="0.7" />
        </svg>
      );
    case "synthwave":
    case "vapor":
      return (
        <svg viewBox="0 0 64 64" className={base} aria-hidden="true">
          <Gradient id={gid} />
          <clipPath id={`${gid}-c`}>
            <path d="M0 0h64v20H0zM0 23h64v6H0zM0 32h64v5H0zM0 40h64v4H0zM0 47h64v3H0z" />
          </clipPath>
          <circle cx="32" cy="30" r="22" fill={stroke} clipPath={`url(#${gid}-c)`} />
          <path d="M4 54h56M10 59h44" stroke="var(--nx-accent-2)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "cyberpunk":
      return (
        <svg viewBox="0 0 64 64" className={base} aria-hidden="true">
          <Gradient id={gid} />
          <path d="M14 8h28l10 10v38H22L12 46V10z" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="23" y="22" width="18" height="18" fill="var(--nx-accent)" opacity="0.9" />
          <path d="M28 8V3M36 8V3M28 61v-5M36 61v-5M52 28h5M52 36h5M7 28h5M7 36h5" stroke="var(--nx-accent-2)" strokeWidth="3" />
        </svg>
      );
    case "noir":
      return (
        <svg viewBox="0 0 64 64" className={base} aria-hidden="true">
          <Gradient id={gid} />
          <path d="M5 32q27-26 54 0-27 26-54 0z" fill="none" stroke={stroke} strokeWidth="3" />
          <circle cx="32" cy="32" r="9" fill="none" stroke={stroke} strokeWidth="3" />
          <circle cx="32" cy="32" r="3.5" fill="var(--nx-accent)">
            <animate attributeName="r" values="3.5;2.2;3.5" dur="5s" repeatCount="indefinite" />
          </circle>
          <path d="M32 6v6M32 52v6" stroke="var(--nx-accent-2)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "arcade":
      return (
        <svg viewBox="0 0 8 8" className={cn(base, "[image-rendering:pixelated]")} shapeRendering="crispEdges" aria-hidden="true">
          {ROBOT.flatMap((row, y) =>
            [...row].map((cell, x) =>
              cell === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={y < 2 ? "var(--nx-accent-2)" : "var(--nx-accent)"} /> : null,
            ),
          )}
        </svg>
      );
    case "lofi":
      return (
        <svg viewBox="0 0 64 64" className={base} aria-hidden="true">
          <Gradient id={gid} />
          <path d="M12 28h34v14a14 14 0 0 1-14 14h-6a14 14 0 0 1-14-14z" fill={stroke} />
          <path d="M46 32h4a7 7 0 0 1 0 14h-5" fill="none" stroke="var(--nx-accent)" strokeWidth="3.5" />
          {[20, 29, 38].map((x, i) => (
            <path key={x} d={`M${x} 22q-4-5 0-9t0-9`} fill="none" stroke="var(--nx-muted)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7">
              <animate attributeName="opacity" values="0.2;0.8;0.2" dur="3s" begin={`${i * 0.6}s`} repeatCount="indefinite" />
            </path>
          ))}
        </svg>
      );
    default:
      return <LogoMark className={className} />;
  }
}
