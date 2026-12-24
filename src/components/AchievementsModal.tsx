import { useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Lock,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementCategory,
  OUTFITS,
  countUnlockedAchievements,
} from '../platformer/achievements';
import { COURSES } from '../platformer/levels';
import { OutfitId, StoredPlatformerStats } from '../platformer/types';

interface AchievementsModalProps {
  stats: StoredPlatformerStats;
  onSelectOutfit: (id: OutfitId) => void;
  onClose: () => void;
}

const CATEGORY_TABS: { id: 'all' | AchievementCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'story', label: 'Story & Boss' },
  { id: 'coins', label: 'Coins' },
  { id: 'speedrun', label: 'Speedrun' },
  { id: 'action', label: 'Action' },
];

function getCategoryIcon(category: AchievementCategory, unlocked: boolean) {
  const colorClass = unlocked ? 'text-amber-400' : 'text-slate-500';
  switch (category) {
    case 'story':
      return <Shield className={`h-4 w-4 ${colorClass}`} aria-hidden="true" />;
    case 'coins':
      return <Coins className={`h-4 w-4 ${colorClass}`} aria-hidden="true" />;
    case 'speedrun':
      return <Timer className={`h-4 w-4 ${colorClass}`} aria-hidden="true" />;
    case 'action':
      return <Zap className={`h-4 w-4 ${colorClass}`} aria-hidden="true" />;
  }
}

export function AchievementsModal({
  stats,
  onSelectOutfit,
  onClose,
}: AchievementsModalProps) {
  const [activeTab, setActiveTab] = useState<'milestones' | 'outfits'>('milestones');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AchievementCategory>('all');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unlockedCount = countUnlockedAchievements(stats);
  const unlockedOutfitsCount = OUTFITS.filter((o) => o.isUnlocked(stats)).length;

  const filteredAchievements =
    categoryFilter === 'all'
      ? ACHIEVEMENTS
      : ACHIEVEMENTS.filter((a) => a.category === categoryFilter);

  const stageTimesEntries = COURSES.map((c) => ({
    label: `${c.actNumber}-${c.stageNumber}`,
    name: c.name,
    time: stats.fastestStageSeconds[c.index] ?? null,
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#111A2E] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {unlockedCount}/{ACHIEVEMENTS.length} Milestones · {unlockedOutfitsCount}/
                {OUTFITS.length} Outfits
              </span>
            </div>
            <h2
              id="achievements-modal-title"
              className="mt-1 font-display text-2xl font-bold text-white"
            >
              Achievements & Unlockables
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close achievements"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Summary Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-800 bg-[#0B1324]/70 px-6 py-3.5 text-xs font-mono-tabular">
          <div>
            <div className="text-slate-400">Lifetime Coins</div>
            <div className="mt-0.5 text-base font-bold text-amber-300">
              {stats.totalCoinsCollected}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Baron Defeats</div>
            <div className="mt-0.5 text-base font-bold text-white">{stats.bossDefeats}</div>
          </div>
          <div>
            <div className="text-slate-400">Stomps</div>
            <div className="mt-0.5 text-base font-bold text-white">{stats.enemiesStomped}</div>
          </div>
          <div>
            <div className="text-slate-400">Flawless Clears</div>
            <div className="mt-0.5 text-base font-bold text-emerald-400">
              {stats.flawlessClears}
            </div>
          </div>
        </div>

        {/* Primary Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-3">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0A1120] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('milestones')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeTab === 'milestones'
                  ? 'bg-slate-800 text-amber-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Milestones</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('outfits')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                activeTab === 'outfits'
                  ? 'bg-slate-800 text-amber-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Outfits</span>
            </button>
          </div>

          {activeTab === 'milestones' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORY_TABS.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      active
                        ? 'bg-slate-700/80 text-white'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === 'milestones' ? (
            <div className="space-y-5">
              {(categoryFilter === 'all' || categoryFilter === 'speedrun') && (
                <div>
                  <div className="mb-2 text-xs font-medium text-slate-400">
                    Fastest Stage Clear Times
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-lg border border-slate-800 bg-[#0A1120] p-2.5 font-mono-tabular">
                    {stageTimesEntries.map((entry) => (
                      <div key={entry.label} className="text-center">
                        <div className="text-[11px] text-slate-500">Stage {entry.label}</div>
                        <div
                          className={`mt-0.5 text-sm font-semibold ${
                            entry.time !== null ? 'text-amber-300' : 'text-slate-600'
                          }`}
                        >
                          {entry.time !== null ? `${entry.time}s` : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredAchievements.map((ach) => {
                  const progress = ach.getProgress(stats);
                  const pct = Math.min(100, Math.round((progress.current / progress.target) * 100));

                  return (
                    <div
                      key={ach.id}
                      className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                        progress.unlocked
                          ? 'border-amber-500/45 bg-amber-500/[0.06]'
                          : 'border-slate-800 bg-[#0A1120]/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                                progress.unlocked
                                  ? 'border-amber-500/40 bg-amber-500/15'
                                  : 'border-slate-800 bg-slate-900'
                              }`}
                            >
                              {getCategoryIcon(ach.category, progress.unlocked)}
                            </span>
                            <div>
                              <h3
                                className={`text-sm font-semibold ${
                                  progress.unlocked ? 'text-white' : 'text-slate-300'
                                }`}
                              >
                                {ach.title}
                              </h3>
                              <p className="text-xs text-slate-400">{ach.description}</p>
                            </div>
                          </div>

                          {progress.unlocked ? (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-400">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Done</span>
                            </span>
                          ) : (
                            <Lock
                              className="h-3.5 w-3.5 shrink-0 text-slate-600"
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        {ach.rewardLabel && (
                          <div className="mt-2.5 text-[11px] font-medium text-amber-300/90">
                            Reward: {ach.rewardLabel}
                          </div>
                        )}
                      </div>

                      <div className="mt-3.5">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
                          <span>
                            {progress.detailText ?? `${progress.current} / ${progress.target}`}
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full transition-all duration-300 ${
                              progress.unlocked ? 'bg-emerald-400' : 'bg-amber-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {OUTFITS.map((outfit) => {
                const unlocked = outfit.isUnlocked(stats);
                const equipped = stats.selectedOutfit === outfit.id;

                return (
                  <div
                    key={outfit.id}
                    className={`flex items-center justify-between gap-4 rounded-lg border p-4 transition-colors ${
                      equipped
                        ? 'border-amber-500/60 bg-amber-500/[0.08]'
                        : unlocked
                        ? 'border-slate-700 bg-[#0A1120]/90'
                        : 'border-slate-800 bg-[#0A1120]/50 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Crisp miniature Redcap sprite swatch */}
                      <div
                        className="relative flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900"
                        aria-hidden="true"
                      >
                        <div
                          className="h-3 w-7 rounded-t-md"
                          style={{ backgroundColor: outfit.capColor }}
                        />
                        <div
                          className="h-1 w-8 rounded-r-sm"
                          style={{ backgroundColor: outfit.brimColor }}
                        />
                        <div className="h-2.5 w-5 rounded-b-sm bg-[#FED7AA]" />
                        <div
                          className="h-3.5 w-6 rounded-sm"
                          style={{ backgroundColor: outfit.tunicColor }}
                        />
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white truncate">{outfit.name}</h3>
                        <p className="mt-0.5 text-xs text-slate-400">{outfit.description}</p>
                        {!unlocked && (
                          <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{outfit.unlockRequirement}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked || equipped}
                      onClick={() => onSelectOutfit(outfit.id)}
                      className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        equipped
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : unlocked
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'bg-slate-800/70 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? 'Equipped' : unlocked ? 'Equip' : 'Locked'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-slate-800 bg-[#0B1324] px-6 py-3.5">
          <span className="text-xs text-slate-400">
            Outfits apply immediately to Redcap during gameplay.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-amber-500 px-5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
