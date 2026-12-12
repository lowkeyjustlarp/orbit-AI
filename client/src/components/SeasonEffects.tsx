import { useMemo } from "react";
import type { Season } from "../lib/fun";

/** Light holiday decorations: snow for Christmas, fireworks for New Year, bats for Halloween. */
export function SeasonEffects({ season }: { season: Season }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: -((i * 1.7) % 12),
        duration: 9 + ((i * 3) % 9),
        size: 8 + ((i * 5) % 10),
      })),
    [],
  );
  if (!season) return null;
  if (season === "newyear") {
    const colors = ["#f472b6", "#fde047", "#60a5fa", "#4ade80", "#c084fc"];
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className="fx-firework"
            style={{ left: `${12 + i * 15}%`, top: `${12 + ((i * 23) % 35)}%`, color: colors[i % colors.length], animationDelay: `${i * 0.45}s` }}
          />
        ))}
      </div>
    );
  }
  const symbol = season === "christmas" ? "❄" : "🦇";
  return (
    <div className="fx-snow" aria-hidden="true">
      {flakes.map((f, i) => (
        <i key={i} style={{ left: `${f.left}%`, fontSize: season === "halloween" ? f.size + 4 : f.size, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, opacity: season === "halloween" ? 0.35 : 0.75 }}>
          {symbol}
        </i>
      ))}
    </div>
  );
}
