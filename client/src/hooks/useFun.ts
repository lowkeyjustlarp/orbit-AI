import { useCallback, useEffect, useRef, useState } from "react";
import { storage } from "../lib/storage";
import { ACHIEVEMENTS, currentSeason, updateStreak } from "../lib/fun";

/**
 * Achievements, counters and the daily visit streak.
 * `notify` shows a toast when a new achievement is earned.
 */
export function useFun(notify: (message: string) => void, onEarned?: () => void) {
  const [achievements, setAchievements] = useState<Record<string, number>>(() => storage.loadAchievements());
  const achievementsRef = useRef(achievements);
  const stats = useRef(storage.loadStats());
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const earnedRef = useRef(onEarned);
  earnedRef.current = onEarned;

  // Visit streak: counted once per day when the app opens.
  const [{ streak, firstVisitToday }] = useState(() => {
    const result = updateStreak(storage.loadStreak());
    storage.saveStreak(result.streak);
    return result;
  });

  const achieve = useCallback((id: string) => {
    if (achievementsRef.current[id]) return;
    const info = ACHIEVEMENTS.find((a) => a.id === id);
    if (!info) return;
    const next = { ...achievementsRef.current, [id]: Date.now() };
    achievementsRef.current = next;
    setAchievements(next);
    storage.saveAchievements(next);
    notifyRef.current(`🏆 Achievement unlocked: ${info.emoji} ${info.title}`);
    earnedRef.current?.();
  }, []);

  /** Adds to a counter and returns the new value. */
  const bumpStat = useCallback((name: string, by = 1) => {
    stats.current = { ...stats.current, [name]: (stats.current[name] ?? 0) + by };
    storage.saveStats(stats.current);
    return stats.current[name];
  }, []);

  useEffect(() => {
    if (streak.count >= 7) achieve("streak-7");
    if (currentSeason()) achieve("festive");
  }, [achieve, streak.count]);

  return { achievements, achieve, bumpStat, streak, firstVisitToday };
}
