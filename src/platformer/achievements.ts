import { OutfitId, StoredPlatformerStats } from './types';

export type AchievementCategory = 'story' | 'coins' | 'speedrun' | 'action';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  rewardLabel?: string;
  getProgress: (stats: StoredPlatformerStats) => {
    current: number;
    target: number;
    unlocked: boolean;
    detailText?: string;
  };
}

export interface OutfitDefinition {
  id: OutfitId;
  name: string;
  description: string;
  capColor: string;
  brimColor: string;
  tunicColor: string;
  unlockRequirement: string;
  isUnlocked: (stats: StoredPlatformerStats) => boolean;
}

function getBestStageTime(stats: StoredPlatformerStats): number | null {
  const times = Object.values(stats.fastestStageSeconds).filter(
    (t): t is number => typeof t === 'number' && t > 0
  );
  if (times.length === 0) return null;
  return Math.min(...times);
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // Story & Boss
  {
    id: 'first_clear',
    title: 'First Footsteps',
    description: 'Clear Stage 1-1 (Sunlit Meadow).',
    category: 'story',
    getProgress: (s) => {
      const done = s.clearedCourseIndices.includes(0) || s.highestUnlockedIndex >= 1;
      return { current: done ? 1 : 0, target: 1, unlocked: done };
    },
  },
  {
    id: 'act_two',
    title: 'Into the Depths',
    description: 'Unlock Act II by reaching Stage 2-1.',
    category: 'story',
    getProgress: (s) => {
      const done = s.highestUnlockedIndex >= 2;
      return { current: done ? 1 : 0, target: 1, unlocked: done };
    },
  },
  {
    id: 'baron_slayer',
    title: 'Clockwork Breaker',
    description: 'Defeat the Clockwork Baron in Stage 3-2.',
    category: 'story',
    rewardLabel: 'Unlocks Sunshard Gilded outfit',
    getProgress: (s) => ({
      current: Math.min(1, s.bossDefeats),
      target: 1,
      unlocked: s.bossDefeats >= 1,
    }),
  },
  {
    id: 'campaign_complete',
    title: 'Sunshard Legend',
    description: 'Clear all 6 stages of the story campaign.',
    category: 'story',
    getProgress: (s) => {
      const count = new Set(s.clearedCourseIndices).size;
      return {
        current: Math.min(6, count),
        target: 6,
        unlocked: count >= 6,
      };
    },
  },

  // Coin Collector Tiers
  {
    id: 'coins_25',
    title: 'Coin Runner',
    description: 'Collect 25 lifetime coins across your runs.',
    category: 'coins',
    getProgress: (s) => ({
      current: Math.min(25, s.totalCoinsCollected),
      target: 25,
      unlocked: s.totalCoinsCollected >= 25,
    }),
  },
  {
    id: 'coins_75',
    title: 'Orchard Hoarder',
    description: 'Collect 75 lifetime coins across your runs.',
    category: 'coins',
    rewardLabel: 'Unlocks Orchard Ranger outfit',
    getProgress: (s) => ({
      current: Math.min(75, s.totalCoinsCollected),
      target: 75,
      unlocked: s.totalCoinsCollected >= 75,
    }),
  },
  {
    id: 'coins_200',
    title: 'Treasure Sovereign',
    description: 'Collect 200 lifetime coins across your runs.',
    category: 'coins',
    getProgress: (s) => ({
      current: Math.min(200, s.totalCoinsCollected),
      target: 200,
      unlocked: s.totalCoinsCollected >= 200,
    }),
  },

  // Speedrun & Mastery
  {
    id: 'speed_60',
    title: 'Quick Foot',
    description: 'Clear any stage in under 60 seconds.',
    category: 'speedrun',
    getProgress: (s) => {
      const best = getBestStageTime(s);
      const unlocked = best !== null && best < 60;
      return {
        current: unlocked ? 1 : 0,
        target: 1,
        unlocked,
        detailText: best !== null ? `Best: ${best}s` : 'No clear time yet',
      };
    },
  },
  {
    id: 'speed_40',
    title: 'Lightning Run',
    description: 'Clear any stage in under 40 seconds.',
    category: 'speedrun',
    rewardLabel: 'Unlocks Cobalt Striker outfit',
    getProgress: (s) => {
      const best = getBestStageTime(s);
      const unlocked = best !== null && best < 40;
      return {
        current: unlocked ? 1 : 0,
        target: 1,
        unlocked,
        detailText: best !== null ? `Best: ${best}s` : 'No clear time yet',
      };
    },
  },
  {
    id: 'flawless_clear',
    title: 'Untouched',
    description: 'Clear any stage without losing a single life.',
    category: 'speedrun',
    getProgress: (s) => ({
      current: Math.min(1, s.flawlessClears),
      target: 1,
      unlocked: s.flawlessClears >= 1,
    }),
  },

  // Action & Exploration
  {
    id: 'stomp_15',
    title: 'Stomp Specialist',
    description: 'Stomp 15 enemies or mid-air cannonballs.',
    category: 'action',
    getProgress: (s) => ({
      current: Math.min(15, s.enemiesStomped),
      target: 15,
      unlocked: s.enemiesStomped >= 15,
    }),
  },
  {
    id: 'keymaster',
    title: 'Keymaster',
    description: 'Unlock 2 locked Shrine or Foundry gates.',
    category: 'action',
    getProgress: (s) => ({
      current: Math.min(2, s.gatesUnlocked),
      target: 2,
      unlocked: s.gatesUnlocked >= 2,
    }),
  },
];

export function countUnlockedAchievements(stats: StoredPlatformerStats): number {
  return ACHIEVEMENTS.filter((a) => a.getProgress(stats).unlocked).length;
}

export const OUTFITS: OutfitDefinition[] = [
  {
    id: 'crimson',
    name: 'Classic Redcap',
    description: 'Redcap’s signature scarlet cap and sky-blue tunic.',
    capColor: '#DC2626',
    brimColor: '#991B1B',
    tunicColor: '#2563EB',
    unlockRequirement: 'Unlocked by default',
    isUnlocked: () => true,
  },
  {
    id: 'emerald',
    name: 'Orchard Ranger',
    description: 'Forest green hood inspired by Whispering Orchard.',
    capColor: '#059669',
    brimColor: '#065F46',
    tunicColor: '#0F766E',
    unlockRequirement: 'Earn Orchard Hoarder (75 coins)',
    isUnlocked: (s) => s.totalCoinsCollected >= 75,
  },
  {
    id: 'cobalt',
    name: 'Cobalt Striker',
    description: 'Streamlined storm-blue gear for speedrunners.',
    capColor: '#2563EB',
    brimColor: '#1E3A8A',
    tunicColor: '#4F46E5',
    unlockRequirement: 'Earn Lightning Run (<40s clear)',
    isUnlocked: (s) => {
      const best = getBestStageTime(s);
      return best !== null && best < 40;
    },
  },
  {
    id: 'gilded',
    name: 'Sunshard Gilded',
    description: 'Golden armor forged from defeating the Clockwork Baron.',
    capColor: '#F59E0B',
    brimColor: '#B45309',
    tunicColor: '#B91C1C',
    unlockRequirement: 'Defeat the Clockwork Baron',
    isUnlocked: (s) => s.bossDefeats >= 1,
  },
  {
    id: 'shadow',
    name: 'Citadel Shadow',
    description: 'Obsidian cloak reserved for seasoned Sunshard masters.',
    capColor: '#475569',
    brimColor: '#1E293B',
    tunicColor: '#7C3AED',
    unlockRequirement: 'Unlock 8 achievements',
    isUnlocked: (s) => countUnlockedAchievements(s) >= 8,
  },
];

export function getOutfitById(id: OutfitId): OutfitDefinition {
  return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
}
