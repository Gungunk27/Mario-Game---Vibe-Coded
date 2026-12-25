import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { AchievementsModal } from './components/AchievementsModal';
import { ResetGameModal } from './components/ResetGameModal';
import { ACHIEVEMENTS, countUnlockedAchievements } from './platformer/achievements';
import { platformerAudio } from './platformer/audio';
import { COURSES } from './platformer/levels';
import { PlatformerCanvas, TouchControlState } from './platformer/PlatformerCanvas';
import {
  clearPlatformerStats,
  createDefaultPlatformerStats,
  loadPlatformerStats,
  savePlatformerStats,
} from './platformer/storage';
import {
  CourseSummaryData,
  CourseTheme,
  GameState,
  LiveStatsDelta,
  OutfitId,
  PlatformerHud,
  StoredPlatformerStats,
} from './platformer/types';

const STAGE_STARTING_LIVES = 3;

function getNextStageLives(livesRemaining: number): number {
  return Math.min(9, Math.max(STAGE_STARTING_LIVES, livesRemaining + 1));
}

const TERRAIN_OPTIONS: { id: CourseTheme; label: string }[] = [
  { id: 'meadow', label: 'Sunlit Meadow' },
  { id: 'cavern', label: 'Basalt Cavern' },
  { id: 'citadel', label: 'Cloudline Citadel' },
];

export default function App() {
  const [stats, setStats] = useState<StoredPlatformerStats>(() => {
    const loaded = loadPlatformerStats();
    platformerAudio.setMuted(loaded.muted);
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [firstTerrain, setFirstTerrain] = useState<CourseTheme>('meadow');
  const [selectedStartCourse, setSelectedStartCourse] = useState<number>(() =>
    Math.min(COURSES.length - 1, Math.max(0, stats.highestUnlockedIndex))
  );
  const [courseIndex, setCourseIndex] = useState<number>(() =>
    Math.min(COURSES.length - 1, Math.max(0, stats.highestUnlockedIndex))
  );
  const [runNonce, setRunNonce] = useState<number>(0);

  const [carriedScore, setCarriedScore] = useState<number>(() =>
    stats.highestUnlockedIndex > 0 ? stats.savedStageScore : 0
  );
  const [carriedCoins, setCarriedCoins] = useState<number>(() =>
    stats.highestUnlockedIndex > 0 ? stats.savedStageCoins : 0
  );
  const [carriedLives, setCarriedLives] = useState<number>(STAGE_STARTING_LIVES);
  const [carriedSuper, setCarriedSuper] = useState<boolean>(false);

  const [hud, setHud] = useState<PlatformerHud>(() => {
    const startIdx = Math.min(COURSES.length - 1, Math.max(0, stats.highestUnlockedIndex));
    const startCourse = COURSES[startIdx];
    return {
      courseIndex: startIdx,
      actNumber: startCourse.actNumber,
      stageNumber: startCourse.stageNumber,
      courseName: startCourse.name,
      score: 0,
      bestScore: stats.bestScore,
      coins: 0,
      lives: 3,
      isSuper: false,
      elapsedSeconds: 0,
      checkpointReached: false,
      hasKey: false,
      bossHp: null,
      bossMaxHp: null,
    };
  });

  const [summary, setSummary] = useState<CourseSummaryData | null>(null);
  const [finalGameOverScore, setFinalGameOverScore] = useState<number>(0);
  const [showAchievements, setShowAchievements] = useState<boolean>(false);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [achievementToast, setAchievementToast] = useState<string | null>(null);

  const unlockedIdsRef = useRef<Set<string>>(
    new Set(ACHIEVEMENTS.filter((a) => a.getProgress(stats).unlocked).map((a) => a.id))
  );

  const touchControlsRef = useRef<TouchControlState>({
    left: false,
    right: false,
    jump: false,
    sprint: false,
  });

  useEffect(() => {
    platformerAudio.setMuted(stats.muted);
  }, [stats.muted]);

  // Trigger a brief toast whenever a new achievement unlocks
  useEffect(() => {
    const prevIds = unlockedIdsRef.current;
    const newlyUnlocked: string[] = [];
    const currentIds = new Set<string>();
    for (const ach of ACHIEVEMENTS) {
      if (ach.getProgress(stats).unlocked) {
        currentIds.add(ach.id);
        if (!prevIds.has(ach.id)) {
          newlyUnlocked.push(ach.title);
        }
      }
    }
    unlockedIdsRef.current = currentIds;
    if (newlyUnlocked.length > 0) {
      const label =
        newlyUnlocked.length === 1
          ? `Achievement Unlocked: ${newlyUnlocked[0]}`
          : `${newlyUnlocked.length} Achievements Unlocked`;
      setAchievementToast(label);
      const timer = window.setTimeout(() => setAchievementToast(null), 3400);
      return () => window.clearTimeout(timer);
    }
  }, [stats]);

  const toggleMute = useCallback(() => {
    setStats((prev) => {
      const next = { ...prev, muted: !prev.muted };
      platformerAudio.setMuted(next.muted);
      savePlatformerStats(next);
      return next;
    });
  }, []);

  const handleSelectOutfit = useCallback((outfitId: OutfitId) => {
    setStats((prev) => {
      const next = { ...prev, selectedOutfit: outfitId };
      savePlatformerStats(next);
      return next;
    });
  }, []);

  const handleLiveStatsDelta = useCallback((delta: LiveStatsDelta) => {
    setStats((prev) => {
      const next: StoredPlatformerStats = {
        ...prev,
        totalCoinsCollected: prev.totalCoinsCollected + (delta.coins ?? 0),
        enemiesStomped: prev.enemiesStomped + (delta.stomps ?? 0),
        gatesUnlocked: prev.gatesUnlocked + (delta.gates ?? 0),
        bossDefeats: prev.bossDefeats + (delta.bossDefeats ?? 0),
      };
      savePlatformerStats(next);
      return next;
    });
  }, []);

  const resetStoryProgress = useCallback(() => {
    setStats((prev) => {
      const next: StoredPlatformerStats = {
        ...prev,
        highestUnlockedIndex: 0,
        savedStageScore: 0,
        savedStageCoins: 0,
      };
      savePlatformerStats(next);
      return next;
    });
    setSelectedStartCourse(0);
    setCourseIndex(0);
    setCarriedScore(0);
    setCarriedCoins(0);
    setCarriedLives(STAGE_STARTING_LIVES);
    setCarriedSuper(false);
    setSummary(null);
    setShowResetModal(false);
    setRunNonce((n) => n + 1);
    setGameState('TITLE_MENU');
  }, []);

  const fullResetGame = useCallback(() => {
    clearPlatformerStats();
    unlockedIdsRef.current = new Set();
    setStats((prev) => {
      const fresh = createDefaultPlatformerStats(prev.muted);
      savePlatformerStats(fresh);
      return fresh;
    });
    setSelectedStartCourse(0);
    setCourseIndex(0);
    setFirstTerrain('meadow');
    setCarriedScore(0);
    setCarriedCoins(0);
    setCarriedLives(STAGE_STARTING_LIVES);
    setCarriedSuper(false);
    setSummary(null);
    setAchievementToast(null);
    setShowResetModal(false);
    setRunNonce((n) => n + 1);
    setGameState('TITLE_MENU');
  }, []);

  const prepareChapterIntro = useCallback(
    (
      idx: number,
      resetProgress: boolean,
      nextScore = 0,
      nextCoins = 0,
      nextLives = STAGE_STARTING_LIVES,
      nextSuper = false
    ) => {
      const safeIdx = Math.min(idx, stats.highestUnlockedIndex);
      setCourseIndex(safeIdx);
      setCarriedScore(resetProgress ? 0 : nextScore);
      setCarriedCoins(resetProgress ? 0 : nextCoins);
      setCarriedLives(resetProgress ? STAGE_STARTING_LIVES : nextLives);
      setCarriedSuper(resetProgress ? false : nextSuper);
      setSummary(null);
      setRunNonce((n) => n + 1);
      setGameState('CHAPTER_INTRO');
    },
    [stats.highestUnlockedIndex]
  );

  const restartCurrentStage = useCallback(() => {
    setCarriedLives(STAGE_STARTING_LIVES);
    setCarriedSuper(false);
    setSummary(null);
    setRunNonce((n) => n + 1);
    setGameState('PLAYING');
  }, []);

  const beginPlayingCurrent = useCallback(() => {
    setGameState('PLAYING');
  }, []);

  useEffect(() => {
    if (showAchievements || showResetModal) return;
    if (gameState !== 'CHAPTER_INTRO' && gameState !== 'GAME_OVER') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (gameState === 'CHAPTER_INTRO') {
          beginPlayingCurrent();
        } else {
          restartCurrentStage();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, showAchievements, showResetModal, beginPlayingCurrent, restartCurrentStage]);

  const openAchievements = useCallback(() => {
    setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev));
    setShowAchievements(true);
  }, []);

  const handlePauseToggle = useCallback(() => {
    if (showAchievements || showResetModal) return;
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, [showAchievements, showResetModal]);

  const handleCourseClear = useCallback((data: CourseSummaryData) => {
    setSummary(data);
    setStats((prev) => {
      const nextUnlocked = Math.min(
        COURSES.length - 1,
        Math.max(prev.highestUnlockedIndex, data.courseIndex + 1)
      );
      const isAdvancingSavedFrontier = data.courseIndex + 1 >= prev.highestUnlockedIndex;
      const clearedSet = new Set(prev.clearedCourseIndices);
      clearedSet.add(data.courseIndex);
      const prevFastest = prev.fastestStageSeconds[data.courseIndex];
      const nextFastest = { ...prev.fastestStageSeconds };
      if (
        data.elapsedSeconds > 0 &&
        (prevFastest === undefined || data.elapsedSeconds < prevFastest)
      ) {
        nextFastest[data.courseIndex] = data.elapsedSeconds;
      }

      const next: StoredPlatformerStats = {
        ...prev,
        bestScore: Math.max(prev.bestScore, data.score),
        coursesCleared: prev.coursesCleared + 1,
        highestUnlockedIndex: nextUnlocked,
        savedStageScore: data.hasNextCourse
          ? isAdvancingSavedFrontier
            ? data.score
            : prev.savedStageScore
          : 0,
        savedStageCoins: data.hasNextCourse
          ? isAdvancingSavedFrontier
            ? data.coinsCollected
            : prev.savedStageCoins
          : 0,
        flawlessClears: prev.flawlessClears + (data.deathsInStage === 0 ? 1 : 0),
        clearedCourseIndices: Array.from(clearedSet).sort((a, b) => a - b),
        fastestStageSeconds: nextFastest,
      };
      savePlatformerStats(next);
      return next;
    });
    setSelectedStartCourse(Math.min(COURSES.length - 1, data.courseIndex + 1));

    if (data.hasNextCourse) {
      setGameState('ROUND_SUMMARY');
    } else {
      setGameState('VICTORY');
    }
  }, []);

  const handleGameOver = useCallback((score: number) => {
    setFinalGameOverScore(score);
    setStats((prev) => {
      const next: StoredPlatformerStats = {
        ...prev,
        bestScore: Math.max(prev.bestScore, score),
      };
      savePlatformerStats(next);
      return next;
    });
    setGameState('GAME_OVER');
  }, []);

  const currentCourse = COURSES[courseIndex] ?? COURSES[0];
  const isPlayableState = gameState === 'PLAYING' || gameState === 'PAUSED';
  const unlockedAchievementCount = countUnlockedAchievements(stats);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#0F172A] text-slate-100">
      {/* Top Bar: 3-zone contract */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-800 bg-[#0B1324] px-6">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Redcap Run
        </span>

        <div className="hidden md:flex items-center gap-3 text-sm text-slate-300 font-mono-tabular whitespace-nowrap">
          {gameState !== 'TITLE_MENU' ? (
            <>
              <span>
                Stage {hud.actNumber}-{hud.stageNumber}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>Score {hud.score.toLocaleString()}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>Coins {hud.coins}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>Lives {hud.lives}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>Time {hud.elapsedSeconds}s</span>
            </>
          ) : (
            <>
              <span>Best Score {stats.bestScore.toLocaleString()}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>
                Chapter {stats.highestUnlockedIndex + 1}/{COURSES.length} Unlocked
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isPlayableState && (
            <>
              <button
                type="button"
                onClick={restartCurrentStage}
                aria-label="Restart stage"
                title="Restart stage (R)"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={openAchievements}
            aria-label="Open achievements and unlockables"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">Achievements</span>
            <span className="font-mono-tabular text-amber-300">
              {unlockedAchievementCount}/{ACHIEVEMENTS.length}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={stats.muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {stats.muted ? (
              <>
                <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Sound</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Canvas Stage */}
      <main className="relative flex-1 min-h-0 w-full bg-[#0F172A]">
        <PlatformerCanvas
          gameState={gameState}
          courseIndex={courseIndex}
          firstTerrain={firstTerrain}
          outfit={stats.selectedOutfit}
          bestScore={stats.bestScore}
          runNonce={runNonce}
          carriedScore={carriedScore}
          carriedCoins={carriedCoins}
          carriedLives={carriedLives}
          carriedSuper={carriedSuper}
          touchControlsRef={touchControlsRef}
          onHudUpdate={setHud}
          onLiveStatsDelta={handleLiveStatsDelta}
          onCourseClear={handleCourseClear}
          onGameOver={handleGameOver}
          onPauseRequest={handlePauseToggle}
          onRestartRequest={restartCurrentStage}
        />

        {/* Subtle Achievement Toast */}
        {achievementToast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 rounded-lg border border-amber-500/60 bg-[#0B1324]/95 px-4 py-2 text-xs font-semibold text-amber-300 shadow-xl backdrop-blur-sm whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-2">
              <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>{achievementToast}</span>
            </span>
          </div>
        )}

        {/* TITLE MENU */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-[2px] overflow-y-auto">
            <div className="w-full max-w-3xl rounded-xl border border-slate-700/80 bg-[#111A2E] p-6 sm:p-7 shadow-2xl">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-amber-400">
                  Sequential Story Campaign · 3 Acts · 6 Stages
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Redcap Run: The Three Sunshards
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Follow Redcap’s journey in order from Stage 1-1 to the Citadel Summit. Clear each
                  stage to unlock the next chapter and confront the Clockwork Baron.
                </p>
              </div>

              {/* First Stage Terrain Customization */}
              <div className="mt-5">
                <p className="mb-2 text-xs font-medium text-slate-400">
                  Stage 1-1 Starting Terrain
                </p>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#0A1120] p-1">
                  {TERRAIN_OPTIONS.map((t) => {
                    const active = firstTerrain === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFirstTerrain(t.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          active
                            ? 'bg-slate-800 text-amber-300 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Strictly Locked Sequential Story Timeline */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-400">
                    Story Timeline (Pass each stage to unlock the next)
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowResetModal(true)}
                    className="text-xs font-medium text-slate-400 hover:text-rose-300 transition-colors whitespace-nowrap"
                  >
                    Reset Game
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-[#0A1120] p-2">
                  {COURSES.map((c) => {
                    const isUnlocked = c.index <= stats.highestUnlockedIndex;
                    const isCleared = c.index < stats.highestUnlockedIndex;
                    const active = selectedStartCourse === c.index;

                    return (
                      <button
                        key={c.index}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => {
                          if (!isUnlocked) return;
                          setSelectedStartCourse(c.index);
                          setCourseIndex(c.index);
                          setRunNonce((n) => n + 1);
                        }}
                        className={`rounded-md px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          !isUnlocked
                            ? 'cursor-not-allowed opacity-45 bg-slate-900/40 text-slate-500'
                            : active
                            ? 'bg-slate-800 text-white shadow-sm ring-1 ring-amber-500/60'
                            : 'text-slate-300 hover:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                          <span className={isUnlocked ? 'text-amber-400' : 'text-slate-500'}>
                            Stage {c.actNumber}-{c.stageNumber}
                            {c.boss ? ' · Boss' : ''}
                          </span>
                          {!isUnlocked ? (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>Locked</span>
                            </span>
                          ) : isCleared ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Cleared</span>
                            </span>
                          ) : (
                            <span className="text-amber-300">Current</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold whitespace-nowrap truncate">
                          {c.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Controls Reference */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-800 pt-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-200">Run & Sprint</div>
                  <div className="mt-0.5 text-slate-400">A / D or Arrows + Shift</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-200">Jump & Wall-Kick</div>
                  <div className="mt-0.5 text-slate-400">Space / W / Up on walls</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-200">Stomp & Bounce</div>
                  <div className="mt-0.5 text-slate-400">Bounce off cannonballs</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-200">Retry & Pause</div>
                  <div className="mt-0.5 text-slate-400">R to restart · P to pause</div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
                <div className="text-xs text-slate-400 font-mono-tabular">
                  {stats.bestScore > 0 ? (
                    <span>
                      Best Score {stats.bestScore.toLocaleString()} · Every 25 coins = +1 Life
                    </span>
                  ) : (
                    <span>Clear each stage for +1 Life · Collect 25 coins or 1-UPs for extra lives.</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const resumeSaved =
                      selectedStartCourse > 0 &&
                      selectedStartCourse === stats.highestUnlockedIndex;
                    prepareChapterIntro(
                      selectedStartCourse,
                      !resumeSaved,
                      resumeSaved ? stats.savedStageScore : 0,
                      resumeSaved ? stats.savedStageCoins : 0,
                      STAGE_STARTING_LIVES,
                      false
                    );
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  {selectedStartCourse > 0
                    ? `Continue Stage ${COURSES[selectedStartCourse].actNumber}-${COURSES[selectedStartCourse].stageNumber}`
                    : 'Start Story'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CHAPTER STORY INTERLUDE */}
        {gameState === 'CHAPTER_INTRO' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#111A2E] p-7 shadow-2xl">
              <div className="text-xs font-semibold text-amber-400">
                {currentCourse.actTitle} · Stage {currentCourse.actNumber}-
                {currentCourse.stageNumber}
              </div>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">
                {currentCourse.name}
              </h2>
              <p className="mt-4 border-t border-slate-800 pt-4 text-sm sm:text-base text-slate-200 leading-relaxed">
                {currentCourse.storyIntro}
              </p>

              <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-800 pt-5">
                <span className="text-xs text-slate-400">
                  Press Enter or Space to begin
                </span>
                <button
                  type="button"
                  onClick={beginPlayingCurrent}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  Begin Stage
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PAUSE MODAL */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-sm rounded-xl border border-slate-700/80 bg-[#111A2E] p-6 shadow-2xl">
              <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
              <p className="mt-1 text-sm text-slate-400 font-mono-tabular">
                Stage {hud.actNumber}-{hud.stageNumber} · {hud.courseName}
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={restartCurrentStage}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Restart Stage (3 Lives)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('TITLE_MENU')}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-slate-800 bg-transparent px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Main Menu
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetModal(true)}
                  className="inline-flex min-h-[38px] w-full items-center justify-center rounded-lg px-4 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                >
                  Reset Progress
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE CLEARED MODAL */}
        {gameState === 'ROUND_SUMMARY' && summary && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111A2E] p-7 shadow-2xl">
              <div className="text-xs font-semibold text-emerald-400">
                Progress Saved · Stage {COURSES[summary.courseIndex + 1]?.actNumber}-
                {COURSES[summary.courseIndex + 1]?.stageNumber} Unlocked
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {summary.courseName} Complete
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {summary.storyClearNote}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-800 py-4 font-mono-tabular">
                <div>
                  <div className="text-xs text-slate-400">Total Score</div>
                  <div className="mt-0.5 text-xl font-bold text-white">
                    {summary.score.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Time Bonus</div>
                  <div className="mt-0.5 text-xl font-bold text-amber-400">
                    +{summary.timeBonus.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Next Stage Lives</div>
                  <div className="mt-0.5 text-lg font-semibold text-emerald-400">
                    {getNextStageLives(summary.livesRemaining)} Lives{' '}
                    <span className="text-xs text-slate-400">
                      ({summary.livesRemaining >= STAGE_STARTING_LIVES ? '+1 Bonus' : 'Replenished'})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Coins / Time</div>
                  <div className="mt-0.5 text-lg font-semibold text-slate-200">
                    {summary.coinsCollected} · {summary.elapsedSeconds}s
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = summary.courseIndex + 1;
                    const nextLives = getNextStageLives(summary.livesRemaining);
                    setCourseIndex(nextIdx);
                    setCarriedScore(summary.score);
                    setCarriedCoins(summary.coinsCollected);
                    setCarriedLives(nextLives);
                    setCarriedSuper(hud.isSuper);
                    setSummary(null);
                    setRunNonce((n) => n + 1);
                    setGameState('CHAPTER_INTRO');
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  Continue Story
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VICTORY & GAME OVER MODALS */}
        {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111A2E] p-7 shadow-2xl">
              <div className="text-xs font-semibold text-amber-400">
                {gameState === 'VICTORY'
                  ? 'Beacon Star Restored'
                  : `Stage ${currentCourse.actNumber}-${currentCourse.stageNumber} Saved`}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {gameState === 'VICTORY' ? 'Oakhaven Saved' : 'Out of Lives'}
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                {gameState === 'VICTORY' && summary
                  ? summary.storyClearNote
                  : `Your unlock up to Stage ${currentCourse.actNumber}-${currentCourse.stageNumber} is saved. Retry this stage right away with ${STAGE_STARTING_LIVES} fresh lives.`}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-800 py-4 font-mono-tabular">
                <div>
                  <div className="text-xs text-slate-400">
                    {gameState === 'VICTORY' ? 'Final Score' : 'Stage Score'}
                  </div>
                  <div className="mt-0.5 text-xl font-bold text-white">
                    {(gameState === 'VICTORY' && summary
                      ? summary.score
                      : finalGameOverScore
                    ).toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Best Record</div>
                  <div className="mt-0.5 text-xl font-bold text-amber-400">
                    {stats.bestScore.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    gameState === 'VICTORY'
                      ? prepareChapterIntro(0, true)
                      : restartCurrentStage()
                  }
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  {gameState === 'VICTORY'
                    ? 'Play From Stage 1-1'
                    : `Retry Stage (${STAGE_STARTING_LIVES} Lives)`}
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('TITLE_MENU')}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Main Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Status & Touch Controls Bar */}
      <footer className="flex h-14 shrink-0 items-center justify-between gap-4 border-t border-slate-800 bg-[#0B1324] px-4 sm:px-6 text-xs">
        <div className="flex items-center gap-3 font-mono-tabular text-slate-300 whitespace-nowrap">
          <span className="md:hidden text-white">
            {hud.actNumber}-{hud.stageNumber} · {hud.score.toLocaleString()} · L{hud.lives}
          </span>
          <span className="hidden md:inline text-slate-300">
            {hud.courseName} · {hud.isSuper ? 'Super Form' : 'Standard Form'}
          </span>
          {hud.checkpointReached && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-emerald-400">Checkpoint Active</span>
            </>
          )}
          {hud.hasKey && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-300">Gold Key Held</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={() => {
              touchControlsRef.current.left = true;
            }}
            onPointerUp={() => {
              touchControlsRef.current.left = false;
            }}
            onPointerLeave={() => {
              touchControlsRef.current.left = false;
            }}
            className="inline-flex h-10 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 active:bg-slate-700 select-none"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={() => {
              touchControlsRef.current.right = true;
            }}
            onPointerUp={() => {
              touchControlsRef.current.right = false;
            }}
            onPointerLeave={() => {
              touchControlsRef.current.right = false;
            }}
            className="inline-flex h-10 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 active:bg-slate-700 select-none"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={() => {
              touchControlsRef.current.jump = true;
            }}
            onPointerUp={() => {
              touchControlsRef.current.jump = false;
            }}
            onPointerLeave={() => {
              touchControlsRef.current.jump = false;
            }}
            className="inline-flex h-10 px-4 items-center justify-center gap-1 rounded-lg bg-amber-500 text-slate-950 font-semibold active:bg-amber-400 select-none"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
            <span>Jump</span>
          </button>
        </div>
      </footer>

      {showAchievements && (
        <AchievementsModal
          stats={stats}
          onSelectOutfit={handleSelectOutfit}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {showResetModal && (
        <ResetGameModal
          onResetStoryOnly={resetStoryProgress}
          onFullReset={fullResetGame}
          onClose={() => setShowResetModal(false)}
        />
      )}

      <Analytics />
    </div>
  );
}
