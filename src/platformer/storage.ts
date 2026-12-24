import { OutfitId, StoredPlatformerStats } from './types';

const KEY = 'redcap_run_stats_v2';

const VALID_OUTFITS = new Set<OutfitId>(['crimson', 'emerald', 'cobalt', 'gilded', 'shadow']);

export function createDefaultPlatformerStats(muted = false): StoredPlatformerStats {
  return {
    bestScore: 0,
    coursesCleared: 0,
    highestUnlockedIndex: 0,
    savedStageScore: 0,
    savedStageCoins: 0,
    muted,
    totalCoinsCollected: 0,
    enemiesStomped: 0,
    gatesUnlocked: 0,
    bossDefeats: 0,
    flawlessClears: 0,
    clearedCourseIndices: [],
    fastestStageSeconds: {},
    selectedOutfit: 'crimson',
  };
}

export function loadPlatformerStats(): StoredPlatformerStats {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return createDefaultPlatformerStats(false);
    const parsed = JSON.parse(raw) as Partial<StoredPlatformerStats>;
    const fastest: Record<number, number> = {};
    if (parsed.fastestStageSeconds && typeof parsed.fastestStageSeconds === 'object') {
      for (const [k, v] of Object.entries(parsed.fastestStageSeconds)) {
        const idx = Number(k);
        if (Number.isFinite(idx) && typeof v === 'number' && v > 0) {
          fastest[idx] = v;
        }
      }
    }
    const outfit =
      typeof parsed.selectedOutfit === 'string' &&
      VALID_OUTFITS.has(parsed.selectedOutfit as OutfitId)
        ? (parsed.selectedOutfit as OutfitId)
        : 'crimson';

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
      totalCoinsCollected:
        typeof parsed.totalCoinsCollected === 'number' ? parsed.totalCoinsCollected : 0,
      enemiesStomped:
        typeof parsed.enemiesStomped === 'number' ? parsed.enemiesStomped : 0,
      gatesUnlocked:
        typeof parsed.gatesUnlocked === 'number' ? parsed.gatesUnlocked : 0,
      bossDefeats: typeof parsed.bossDefeats === 'number' ? parsed.bossDefeats : 0,
      flawlessClears:
        typeof parsed.flawlessClears === 'number' ? parsed.flawlessClears : 0,
      clearedCourseIndices: Array.isArray(parsed.clearedCourseIndices)
        ? parsed.clearedCourseIndices.filter((n): n is number => typeof n === 'number')
        : [],
      fastestStageSeconds: fastest,
      selectedOutfit: outfit,
    };
  } catch {
    return createDefaultPlatformerStats(false);
  }
}

export function savePlatformerStats(stats: StoredPlatformerStats): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage restriction
  }
}

export function clearPlatformerStats(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Ignore storage restriction
  }
}
