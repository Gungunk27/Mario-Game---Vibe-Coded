export type GameState =
  | 'TITLE_MENU'
  | 'CHAPTER_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER'
  | 'VICTORY';

export type CourseTheme = 'meadow' | 'cavern' | 'citadel';

export type BlockKind =
  | 'ground'
  | 'brick'
  | 'question'
  | 'used'
  | 'pipe'
  | 'stone'
  | 'crumble'
  | 'gate';

export interface StaticBlock {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: BlockKind;
  reward?: 'coin' | 'mushroom' | 'multi_coin' | 'one_up';
  hitsLeft?: number;
  bumpOffset: number;
  crumbleState?: 'idle' | 'shaking' | 'fallen';
  crumbleTimer?: number;
}

export interface MovingPlatform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  progress: number;
  dir: 1 | -1;
  vx: number;
  vy: number;
}

export interface BounceSpring {
  x: number;
  y: number;
  w: number;
  h: number;
  compressTimer: number;
}

export interface SawBlade {
  x: number;
  y: number;
  radius: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  progress: number;
  dir: 1 | -1;
  angle: number;
}

export interface CannonLauncher {
  x: number;
  y: number;
  dir: -1 | 1;
  interval: number;
  timer: number;
  speed: number;
}

export interface KeyItem {
  x: number;
  y: number;
  collected: boolean;
}

export interface CoinItem {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

export interface PowerUpItem {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  kind: 'mushroom' | 'one_up';
  active: boolean;
}

export type EnemyKind = 'beetle' | 'hopper' | 'spiny';

export interface EnemyUnit {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  alive: boolean;
  squashTimer: number;
  hopTimer: number;
  onGround: boolean;
}

export interface HazardPool {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StorySignpost {
  x: number;
  y: number;
  speaker: string;
  message: string;
}

export interface BossConfig {
  x: number;
  y: number;
  arenaMinX: number;
  arenaMaxX: number;
  maxHp: number;
}

export interface CourseDefinition {
  index: number;
  actNumber: 1 | 2 | 3;
  stageNumber: 1 | 2;
  actTitle: string;
  name: string;
  subtitle: string;
  storyIntro: string;
  storyClearNote: string;
  theme: CourseTheme;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  checkpointX: number;
  checkpointY: number;
  flagX: number;
  flagY: number;
  blocks: Omit<StaticBlock, 'id' | 'bumpOffset'>[];
  movingPlatforms: Omit<MovingPlatform, 'id' | 'progress' | 'dir' | 'vx' | 'vy'>[];
  springs: Omit<BounceSpring, 'compressTimer'>[];
  saws: Omit<SawBlade, 'progress' | 'dir' | 'angle'>[];
  cannons: Omit<CannonLauncher, 'timer'>[];
  keys: { x: number; y: number }[];
  coins: { x: number; y: number }[];
  enemies: { kind: EnemyKind; x: number; y: number; vx?: number }[];
  hazards: HazardPool[];
  signposts: StorySignpost[];
  boss?: BossConfig;
}

export interface PlatformerHud {
  courseIndex: number;
  actNumber: number;
  stageNumber: number;
  courseName: string;
  score: number;
  bestScore: number;
  coins: number;
  lives: number;
  isSuper: boolean;
  hasKey: boolean;
  elapsedSeconds: number;
  checkpointReached: boolean;
  bossHp: number | null;
  bossMaxHp: number | null;
}

export type OutfitId = 'crimson' | 'emerald' | 'cobalt' | 'gilded' | 'shadow';

export interface CourseSummaryData {
  courseIndex: number;
  courseName: string;
  storyClearNote: string;
  score: number;
  coinsCollected: number;
  livesRemaining: number;
  deathsInStage: number;
  timeBonus: number;
  elapsedSeconds: number;
  hasNextCourse: boolean;
}

export interface LiveStatsDelta {
  coins?: number;
  stomps?: number;
  gates?: number;
  bossDefeats?: number;
}

export interface StoredPlatformerStats {
  bestScore: number;
  coursesCleared: number;
  highestUnlockedIndex: number;
  savedStageScore: number;
  savedStageCoins: number;
  muted: boolean;
  totalCoinsCollected: number;
  enemiesStomped: number;
  gatesUnlocked: number;
  bossDefeats: number;
  flawlessClears: number;
  clearedCourseIndices: number[];
  fastestStageSeconds: Record<number, number>;
  selectedOutfit: OutfitId;
}
