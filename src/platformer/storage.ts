import { StoredPlatformerStats } from './types';

const KEY = 'redcap_run_stats_v2';

const DEFAULTS: StoredPlatformerStats = {
  bestScore: 0,
  coursesCleared: 0,
  highestUnlockedIndex: 0,
  savedStageScore: 0,
  savedStageCoins: 0,
  muted: false,
};

export function loadPlatformerStats(): StoredPlatformerStats {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<StoredPlatformerStats>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      coursesCleared: typeof parsed.coursesCleared === 'number' ? parsed.coursesCleared : 0,
      highestUnlockedIndex:
        typeof parsed.highestUnlockedIndex === 'number' ? parsed.highestUnlockedIndex : 0,
      savedStageScore:
        typeof parsed.savedStageScore === 'number' ? parsed.savedStageScore : 0,
      savedStageCoins:
        typeof parsed.savedStageCoins === 'number' ? parsed.savedStageCoins : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePlatformerStats(stats: StoredPlatformerStats): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage restriction
  }
}
