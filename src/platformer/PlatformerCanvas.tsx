import React, { useEffect, useRef } from 'react';
import { getOutfitById } from './achievements';
import { platformerAudio } from './audio';
import { COURSES, T } from './levels';
import {
  BounceSpring,
  CannonLauncher,
  CoinItem,
  CourseDefinition,
  CourseSummaryData,
  CourseTheme,
  EnemyUnit,
  GameState,
  KeyItem,
  LiveStatsDelta,
  MovingPlatform,
  OutfitId,
  PlatformerHud,
  PowerUpItem,
  SawBlade,
  StaticBlock,
  StorySignpost,
} from './types';

export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 560;

export interface TouchControlState {
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
}

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  gravity: boolean;
}

interface PopCoinEffect {
  x: number;
  y: number;
  vy: number;
  life: number;
}

interface CannonBall {
  x: number;
  y: number;
  vx: number;
  radius: number;
  life: number;
}

interface BossRuntime {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  jumpTimer: number;
  shotTimer: number;
  summonedPhase2: boolean;
  onGround: boolean;
  active: boolean;
  defeated: boolean;
  arenaMinX: number;
  arenaMaxX: number;
}

interface BossSpark {
  x: number;
  y: number;
  vx: number;
  radius: number;
  life: number;
}

interface WorldRuntime {
  course: CourseDefinition;
  blocks: StaticBlock[];
  movingPlatforms: MovingPlatform[];
  springs: BounceSpring[];
  saws: SawBlade[];
  cannons: CannonLauncher[];
  cannonballs: CannonBall[];
  keys: KeyItem[];
  coins: CoinItem[];
  powerUps: PowerUpItem[];
  enemies: EnemyUnit[];
  popups: FloatingPopup[];
  particles: DebrisParticle[];
  popCoins: PopCoinEffect[];
  boss: BossRuntime | null;
  bossSparks: BossSpark[];
  activeSignpost: StorySignpost | null;
  hasKey: boolean;
  player: {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    onGround: boolean;
    wallDir: -1 | 0 | 1;
    wallCoyoteTimer: number;
    lastWallDir: -1 | 0 | 1;
    coyoteTimer: number;
    jumpBufferTimer: number;
    isSuper: boolean;
    invulnTimer: number;
    stompCombo: number;
    walkAnim: number;
    standingPlatformId: number | null;
  };
  cameraX: number;
  score: number;
  coinsCollected: number;
  lives: number;
  deathsInStage: number;
  elapsed: number;
  checkpointReached: boolean;
  clearingTimer: number;
  nextEntityId: number;
}

interface PlatformerCanvasProps {
  gameState: GameState;
  courseIndex: number;
  firstTerrain: CourseTheme;
  outfit: OutfitId;
  bestScore: number;
  runNonce: number;
  carriedScore: number;
  carriedCoins: number;
  carriedLives: number;
  carriedSuper: boolean;
  touchControlsRef: React.MutableRefObject<TouchControlState>;
  onHudUpdate: (hud: PlatformerHud) => void;
  onLiveStatsDelta: (delta: LiveStatsDelta) => void;
  onCourseClear: (summary: CourseSummaryData) => void;
  onGameOver: (finalScore: number) => void;
  onPauseRequest: () => void;
  onRestartRequest: () => void;
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function isSolidBlock(b: StaticBlock): boolean {
  return !(b.kind === 'crumble' && b.crumbleState === 'fallen');
}

function buildWorld(
  courseIdx: number,
  firstTerrain: CourseTheme,
  score: number,
  coinsCount: number,
  lives: number,
  isSuper: boolean
): WorldRuntime {
  const rawCourse = COURSES[Math.max(0, Math.min(COURSES.length - 1, courseIdx))];
  const course: CourseDefinition =
    rawCourse.index === 0 ? { ...rawCourse, theme: firstTerrain } : rawCourse;
  let idCounter = 1;

  const blocks: StaticBlock[] = course.blocks.map((b) => ({
    ...b,
    id: idCounter++,
    bumpOffset: 0,
    crumbleState: b.kind === 'crumble' ? 'idle' : undefined,
    crumbleTimer: 0,
  }));

  const movingPlatforms: MovingPlatform[] = course.movingPlatforms.map((mp) => ({
    ...mp,
    id: idCounter++,
    progress: 0,
    dir: 1,
    vx: 0,
    vy: 0,
  }));

  const springs: BounceSpring[] = course.springs.map((s) => ({
    ...s,
    compressTimer: 0,
  }));

  const saws: SawBlade[] = course.saws.map((s) => ({
    ...s,
    progress: 0,
    dir: 1,
    angle: 0,
  }));

  const cannons: CannonLauncher[] = course.cannons.map((c) => ({
    ...c,
    timer: 0.7,
  }));

  const keys: KeyItem[] = course.keys.map((k) => ({
    x: k.x,
    y: k.y,
    collected: false,
  }));

  const coins: CoinItem[] = course.coins.map((c) => ({
    id: idCounter++,
    x: c.x,
    y: c.y,
    collected: false,
  }));

  const enemies: EnemyUnit[] = course.enemies.map((e) => ({
    id: idCounter++,
    kind: e.kind,
    x: e.x,
    y: e.y,
    w: e.kind === 'hopper' ? 30 : 32,
    h: e.kind === 'hopper' ? 30 : 28,
    vx: e.vx ?? -105,
    vy: 0,
    alive: true,
    squashTimer: 0,
    hopTimer: 0.6 + Math.random() * 0.7,
    onGround: false,
  }));

  const boss: BossRuntime | null = course.boss
    ? {
        x: course.boss.x,
        y: course.boss.y,
        w: 56,
        h: 60,
        vx: -135,
        vy: 0,
        hp: course.boss.maxHp,
        maxHp: course.boss.maxHp,
        invulnTimer: 0,
        jumpTimer: 1.5,
        shotTimer: 1.9,
        summonedPhase2: false,
        onGround: false,
        active: false,
        defeated: false,
        arenaMinX: course.boss.arenaMinX,
        arenaMaxX: course.boss.arenaMaxX,
      }
    : null;

  const h = isSuper ? 46 : 34;
  return {
    course,
    blocks,
    movingPlatforms,
    springs,
    saws,
    cannons,
    cannonballs: [],
    keys,
    coins,
    powerUps: [],
    enemies,
    popups: [],
    particles: [],
    popCoins: [],
    boss,
    bossSparks: [],
    activeSignpost: null,
    hasKey: false,
    player: {
      x: course.spawnX,
      y: course.spawnY,
      w: isSuper ? 30 : 28,
      h,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      wallDir: 0,
      wallCoyoteTimer: 0,
      lastWallDir: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      isSuper,
      invulnTimer: 0,
      stompCombo: 0,
      walkAnim: 0,
      standingPlatformId: null,
    },
    cameraX: 0,
    score,
    coinsCollected: coinsCount,
    lives,
    deathsInStage: 0,
    elapsed: 0,
    checkpointReached: false,
    clearingTimer: 0,
    nextEntityId: idCounter,
  };
}

export const PlatformerCanvas: React.FC<PlatformerCanvasProps> = ({
  gameState,
  courseIndex,
  firstTerrain,
  outfit,
  bestScore,
  runNonce,
  carriedScore,
  carriedCoins,
  carriedLives,
  carriedSuper,
  touchControlsRef,
  onHudUpdate,
  onLiveStatsDelta,
  onCourseClear,
  onGameOver,
  onPauseRequest,
  onRestartRequest,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldRuntime>(
    buildWorld(courseIndex, firstTerrain, carriedScore, carriedCoins, carriedLives, carriedSuper)
  );
  const keysRef = useRef<Set<string>>(new Set());
  const prevJumpPressedRef = useRef<boolean>(false);

  const propsRef = useRef({
    gameState,
    courseIndex,
    outfit,
    bestScore,
    carriedScore,
    carriedCoins,
    carriedLives,
    carriedSuper,
    onHudUpdate,
    onLiveStatsDelta,
    onCourseClear,
    onGameOver,
    onPauseRequest,
    onRestartRequest,
  });
  propsRef.current = {
    gameState,
    courseIndex,
    outfit,
    bestScore,
    carriedScore,
    carriedCoins,
    carriedLives,
    carriedSuper,
    onHudUpdate,
    onLiveStatsDelta,
    onCourseClear,
    onGameOver,
    onPauseRequest,
    onRestartRequest,
  };

  const emitHud = (w: WorldRuntime) => {
    propsRef.current.onHudUpdate({
      courseIndex: w.course.index,
      actNumber: w.course.actNumber,
      stageNumber: w.course.stageNumber,
      courseName: w.course.name,
      score: w.score,
      bestScore: Math.max(propsRef.current.bestScore, w.score),
      coins: w.coinsCollected,
      lives: w.lives,
      isSuper: w.player.isSuper,
      hasKey: w.hasKey,
      elapsedSeconds: Math.floor(w.elapsed),
      checkpointReached: w.checkpointReached,
      bossHp: w.boss && w.boss.active && !w.boss.defeated ? w.boss.hp : null,
      bossMaxHp: w.boss && w.boss.active && !w.boss.defeated ? w.boss.maxHp : null,
    });
  };

  useEffect(() => {
    const w = buildWorld(
      courseIndex,
      firstTerrain,
      carriedScore,
      carriedCoins,
      carriedLives,
      carriedSuper
    );
    worldRef.current = w;
    emitHud(w);
  }, [runNonce, courseIndex, firstTerrain]);

  useEffect(() => {
    if (gameState !== 'PLAYING') {
      keysRef.current.clear();
      prevJumpPressedRef.current = false;
    }
  }, [gameState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (propsRef.current.gameState === 'PLAYING' || propsRef.current.gameState === 'PAUSED') {
          e.preventDefault();
          propsRef.current.onPauseRequest();
        }
        return;
      }

      if (e.code === 'KeyR') {
        if (propsRef.current.gameState === 'PLAYING' || propsRef.current.gameState === 'PAUSED') {
          e.preventDefault();
          propsRef.current.onRestartRequest();
        }
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
        propsRef.current.gameState === 'PLAYING'
      ) {
        e.preventDefault();
      }

      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const addPopup = (w: WorldRuntime, x: number, y: number, text: string, color = '#FEF08A') => {
      w.popups.push({
        x,
        y,
        vy: -48,
        text,
        color,
        life: 0.85,
        maxLife: 0.85,
      });
    };

    const spawnBurst = (
      w: WorldRuntime,
      x: number,
      y: number,
      color: string,
      count: number,
      gravity = true
    ) => {
      for (let i = 0; i < count; i++) {
        w.particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 260,
          vy: -130 - Math.random() * 200,
          size: 4 + Math.random() * 4,
          color,
          life: 0.45 + Math.random() * 0.25,
          gravity,
        });
      }
    };

    const hurtOrLoseLife = (w: WorldRuntime, instantPit: boolean) => {
      const p = w.player;
      if (!instantPit && p.invulnTimer > 0) return;

      if (!instantPit && p.isSuper) {
        p.isSuper = false;
        p.h = 34;
        p.w = 28;
        p.y += 12;
        p.invulnTimer = 1.6;
        p.vy = -260;
        platformerAudio.playHurt();
        spawnBurst(w, p.x + p.w / 2, p.y + p.h / 2, '#FCA5A5', 10);
        return;
      }

      w.lives -= 1;
      w.deathsInStage += 1;
      platformerAudio.playHurt();
      spawnBurst(w, p.x + p.w / 2, p.y + p.h / 2, '#EF4444', 16);

      if (w.lives <= 0) {
        platformerAudio.playGameOver();
        emitHud(w);
        propsRef.current.onGameOver(w.score);
        return;
      }

      p.isSuper = false;
      p.w = 28;
      p.h = 34;
      p.vx = 0;
      p.vy = 0;
      p.invulnTimer = 1.5;
      p.x = w.checkpointReached ? w.course.checkpointX : w.course.spawnX;
      p.y = w.checkpointReached ? w.course.checkpointY - T * 2 : w.course.spawnY;
      w.bossSparks = [];
      w.cannonballs = [];
      // Restore any fallen crumbling blocks on respawn
      for (const b of w.blocks) {
        if (b.kind === 'crumble') {
          b.crumbleState = 'idle';
          b.crumbleTimer = 0;
        }
      }
      w.cameraX = Math.max(0, Math.min(w.course.width - VIEW_WIDTH, p.x - VIEW_WIDTH * 0.35));
      emitHud(w);
    };

    const awardCoin = (w: WorldRuntime, x: number, y: number) => {
      w.coinsCollected += 1;
      w.score += 100;
      propsRef.current.onLiveStatsDelta({ coins: 1 });
      if (w.coinsCollected % 25 === 0) {
        w.lives = Math.min(9, w.lives + 1);
        platformerAudio.playPowerUp();
        addPopup(w, x, y - 18, '+1 LIFE (25 COINS)', '#6EE7B7');
      } else {
        platformerAudio.playCoin();
        addPopup(w, x, y, '+100', '#FDE047');
      }
    };

    const triggerBlockHit = (w: WorldRuntime, block: StaticBlock) => {
      block.bumpOffset = -8;
      const centerX = block.x + block.w / 2;

      for (const e of w.enemies) {
        if (
          e.alive &&
          e.x + e.w > block.x &&
          e.x < block.x + block.w &&
          Math.abs(e.y + e.h - block.y) < 12
        ) {
          e.alive = false;
          e.squashTimer = 0.35;
          w.score += 200;
          propsRef.current.onLiveStatsDelta({ stomps: 1 });
          platformerAudio.playStomp();
          addPopup(w, e.x + e.w / 2, e.y, '+200', '#FDE047');
        }
      }

      if (block.kind === 'question') {
        if (block.reward === 'mushroom' || block.reward === 'one_up') {
          block.kind = 'used';
          platformerAudio.playPowerUp();
          w.powerUps.push({
            id: w.nextEntityId++,
            x: block.x + 6,
            y: block.y - 28,
            w: 28,
            h: 28,
            vx: 120,
            vy: -140,
            kind: block.reward,
            active: true,
          });
        } else {
          const hitsLeft = (block.hitsLeft ?? 1) - 1;
          block.hitsLeft = hitsLeft;
          if (hitsLeft <= 0) {
            block.kind = 'used';
          }
          w.popCoins.push({
            x: centerX,
            y: block.y - 10,
            vy: -320,
            life: 0.42,
          });
          awardCoin(w, centerX, block.y - 22);
        }
      } else if (block.kind === 'brick') {
        if (w.player.isSuper) {
          platformerAudio.playBrickBreak();
          w.score += 50;
          spawnBurst(w, centerX, block.y + block.h / 2, '#B45309', 10);
          w.blocks = w.blocks.filter((b) => b.id !== block.id);
        } else {
          platformerAudio.playBump();
        }
      } else {
        platformerAudio.playBump();
      }
    };

    const tryUnlockGates = (w: WorldRuntime, hitGate: StaticBlock) => {
      if (w.hasKey) {
        w.hasKey = false;
        w.score += 500;
        platformerAudio.playPowerUp();
        for (const b of w.blocks) {
          if (b.kind === 'gate') {
            spawnBurst(w, b.x + b.w / 2, b.y + b.h / 2, '#FBBF24', 10);
          }
        }
        w.blocks = w.blocks.filter((b) => b.kind !== 'gate');
        propsRef.current.onLiveStatsDelta({ gates: 1 });
        addPopup(w, hitGate.x, hitGate.y - 16, 'GATE UNLOCKED +500', '#6EE7B7');
      } else {
        platformerAudio.playBump();
        addPopup(w, hitGate.x, hitGate.y - 14, 'LOCKED · NEED KEY', '#FCA5A5');
      }
    };

    const stepPhysics = (dt: number) => {
      const w = worldRef.current;
      const p = w.player;

      if (w.clearingTimer > 0) {
        w.clearingTimer -= dt;
        if (p.y + p.h < w.course.flagY) {
          p.y = Math.min(w.course.flagY - p.h, p.y + 220 * dt);
        }
        if (w.clearingTimer <= 0) {
          const timeBonus = Math.max(0, Math.round((145 - w.elapsed) * 15));
          const finalCourseScore = w.score + timeBonus;
          w.score = finalCourseScore;
          emitHud(w);
          propsRef.current.onCourseClear({
            courseIndex: w.course.index,
            courseName: w.course.name,
            storyClearNote: w.course.storyClearNote,
            score: finalCourseScore,
            coinsCollected: w.coinsCollected,
            livesRemaining: w.lives,
            deathsInStage: w.deathsInStage,
            timeBonus,
            elapsedSeconds: Math.floor(w.elapsed),
            hasNextCourse: w.course.index < COURSES.length - 1,
          });
        }
        return;
      }

      w.elapsed += dt;
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

      // Update crumbling blocks
      for (const b of w.blocks) {
        if (b.kind !== 'crumble') continue;
        if (b.crumbleState === 'shaking') {
          b.crumbleTimer = (b.crumbleTimer ?? 0) - dt;
          if ((b.crumbleTimer ?? 0) <= 0) {
            b.crumbleState = 'fallen';
            b.crumbleTimer = 2.8;
            spawnBurst(w, b.x + b.w / 2, b.y + b.h / 2, '#94A3B8', 6);
          }
        } else if (b.crumbleState === 'fallen') {
          b.crumbleTimer = (b.crumbleTimer ?? 0) - dt;
          if ((b.crumbleTimer ?? 0) <= 0) {
            b.crumbleState = 'idle';
            b.crumbleTimer = 0;
          }
        }
      }

      // Update moving platforms
      for (const mp of w.movingPlatforms) {
        const prevX = mp.x;
        const prevY = mp.y;
        const dx = mp.endX - mp.startX;
        const dy = mp.endY - mp.startY;
        const dist = Math.hypot(dx, dy) || 1;
        mp.progress += (mp.speed / dist) * mp.dir * dt;
        if (mp.progress >= 1) {
          mp.progress = 1;
          mp.dir = -1;
        } else if (mp.progress <= 0) {
          mp.progress = 0;
          mp.dir = 1;
        }
        mp.x = mp.startX + dx * mp.progress;
        mp.y = mp.startY + dy * mp.progress;
        mp.vx = (mp.x - prevX) / dt;
        mp.vy = (mp.y - prevY) / dt;

        if (p.onGround && p.standingPlatformId === mp.id) {
          p.x += mp.x - prevX;
          p.y += mp.y - prevY;
        }
      }

      // Update saw blades
      for (const s of w.saws) {
        s.angle += 10 * dt;
        const dx = s.endX - s.startX;
        const dy = s.endY - s.startY;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > 1) {
          s.progress += (s.speed / dist) * s.dir * dt;
          if (s.progress >= 1) {
            s.progress = 1;
            s.dir = -1;
          } else if (s.progress <= 0) {
            s.progress = 0;
            s.dir = 1;
          }
          s.x = s.startX + dx * s.progress;
          s.y = s.startY + dy * s.progress;
        }
      }

      // Update cannons
      for (const c of w.cannons) {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.timer = c.interval;
          if (Math.abs(c.x - (w.cameraX + VIEW_WIDTH / 2)) < VIEW_WIDTH * 0.85) {
            w.cannonballs.push({
              x: c.x + (c.dir === 1 ? 36 : 4),
              y: c.y + 18,
              vx: c.dir * c.speed,
              radius: 12,
              life: 4.5,
            });
          }
        }
      }

      const keys = keysRef.current;
      const touch = touchControlsRef.current;
      const moveLeft = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
      const moveRight = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
      const jumpHeld =
        keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW') || touch.jump;
      const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint;

      const jumpJustPressed = jumpHeld && !prevJumpPressedRef.current;
      prevJumpPressedRef.current = jumpHeld;

      if (jumpJustPressed) {
        p.jumpBufferTimer = 0.12;
      } else if (p.jumpBufferTimer > 0) {
        p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      }

      if (p.onGround) {
        p.coyoteTimer = 0.11;
        p.stompCombo = 0;
      } else if (p.coyoteTimer > 0) {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (p.wallDir !== 0 && !p.onGround) {
        p.wallCoyoteTimer = 0.14;
        p.lastWallDir = p.wallDir;
      } else if (p.wallCoyoteTimer > 0) {
        p.wallCoyoteTimer = Math.max(0, p.wallCoyoteTimer - dt);
      }

      const maxSpeed = sprint ? 355 : 275;
      const accel = p.onGround ? 1900 : 1280;
      let targetDir = 0;
      if (moveLeft) targetDir -= 1;
      if (moveRight) targetDir += 1;

      if (targetDir !== 0) {
        p.facing = targetDir > 0 ? 1 : -1;
        p.vx += targetDir * accel * dt;
        if (Math.abs(p.vx) > maxSpeed) {
          p.vx = Math.sign(p.vx) * maxSpeed;
        }
      } else {
        const friction = p.onGround ? 1850 : 420;
        if (Math.abs(p.vx) <= friction * dt) {
          p.vx = 0;
        } else {
          p.vx -= Math.sign(p.vx) * friction * dt;
        }
      }

      if (p.onGround && Math.abs(p.vx) > 20) {
        p.walkAnim += Math.abs(p.vx) * dt * 0.055;
      } else {
        p.walkAnim = 0;
      }

      // Ground Jump OR Wall-Kick!
      if (p.jumpBufferTimer > 0) {
        if (p.coyoteTimer > 0) {
          p.vy = -585;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.standingPlatformId = null;
          platformerAudio.playJump();
        } else if (p.wallCoyoteTimer > 0 && p.lastWallDir !== 0) {
          p.vx = -p.lastWallDir * 295;
          p.vy = -530;
          p.facing = (-p.lastWallDir) as 1 | -1;
          p.wallCoyoteTimer = 0;
          p.jumpBufferTimer = 0;
          platformerAudio.playJump();
          spawnBurst(w, p.x + (p.lastWallDir === 1 ? p.w : 0), p.y + p.h / 2, '#E2E8F0', 5);
        }
      }

      const gravity = p.vy < 0 && jumpHeld ? 1040 : 1820;
      p.vy = Math.min(820, p.vy + gravity * dt);

      // Wall-slide cap when pressing into wall while falling
      if (!p.onGround && p.wallDir !== 0 && targetDir === p.wallDir && p.vy > 135) {
        p.vy = 135;
      }

      // Horizontal movement & collision
      p.x += p.vx * dt;
      if (p.x < 0) {
        p.x = 0;
        p.vx = 0;
      } else if (p.x + p.w > w.course.width) {
        p.x = w.course.width - p.w;
        p.vx = 0;
      }

      if (w.boss && !w.boss.defeated) {
        const barrierX = w.boss.arenaMaxX + 46;
        if (p.x + p.w > barrierX) {
          p.x = barrierX - p.w;
          p.vx = 0;
        }
      }

      p.wallDir = 0;
      for (const b of [...w.blocks]) {
        if (!isSolidBlock(b)) continue;
        if (rectsOverlap(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) {
          if (b.kind === 'gate') {
            if (p.vx > 0) p.x = b.x - p.w;
            else if (p.vx < 0) p.x = b.x + b.w;
            p.vx = 0;
            tryUnlockGates(w, b);
            continue;
          }
          if (p.vx > 0) {
            p.x = b.x - p.w;
            p.vx = 0;
            if (b.kind === 'stone' || b.kind === 'pipe') p.wallDir = 1;
          } else if (p.vx < 0) {
            p.x = b.x + b.w;
            p.vx = 0;
            if (b.kind === 'stone' || b.kind === 'pipe') p.wallDir = -1;
          }
        }
      }

      // Check subtle wall proximity if pressing directly against wall with vx === 0
      if (!p.onGround && p.wallDir === 0) {
        for (const b of w.blocks) {
          if (!isSolidBlock(b) || (b.kind !== 'stone' && b.kind !== 'pipe')) continue;
          if (p.y + p.h > b.y + 4 && p.y < b.y + b.h - 4) {
            if (Math.abs(p.x + p.w - b.x) <= 2) p.wallDir = 1;
            else if (Math.abs(p.x - (b.x + b.w)) <= 2) p.wallDir = -1;
          }
        }
      }

      // Vertical movement & collision
      const prevBottom = p.y + p.h;
      p.y += p.vy * dt;
      p.onGround = false;
      p.standingPlatformId = null;

      for (const b of [...w.blocks]) {
        if (!isSolidBlock(b)) continue;
        if (rectsOverlap(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) {
          if (p.vy >= 0) {
            p.y = b.y - p.h;
            p.vy = 0;
            p.onGround = true;
            if (b.kind === 'crumble' && b.crumbleState === 'idle') {
              b.crumbleState = 'shaking';
              b.crumbleTimer = 0.42;
            }
          } else {
            p.y = b.y + b.h;
            p.vy = 40;
            triggerBlockHit(w, b);
          }
        }
      }

      for (const mp of w.movingPlatforms) {
        if (
          p.vy >= 0 &&
          p.x + p.w > mp.x + 2 &&
          p.x < mp.x + mp.w - 2 &&
          prevBottom <= mp.y + 10 &&
          p.y + p.h >= mp.y
        ) {
          p.y = mp.y - p.h;
          p.vy = 0;
          p.onGround = true;
          p.standingPlatformId = mp.id;
        }
      }

      for (const sp of w.springs) {
        if (sp.compressTimer > 0) sp.compressTimer = Math.max(0, sp.compressTimer - dt);
        if (p.vy >= 0 && rectsOverlap(p.x, p.y, p.w, p.h, sp.x, sp.y, sp.w, sp.h)) {
          p.y = sp.y - p.h;
          p.vy = -760;
          p.onGround = false;
          sp.compressTimer = 0.25;
          platformerAudio.playSpring();
        }
      }

      for (const b of w.blocks) {
        if (b.bumpOffset < 0) {
          b.bumpOffset = Math.min(0, b.bumpOffset + 65 * dt);
        }
      }

      // Keys
      for (const k of w.keys) {
        if (k.collected) continue;
        if (rectsOverlap(p.x, p.y, p.w, p.h, k.x - 14, k.y - 14, 28, 28)) {
          k.collected = true;
          w.hasKey = true;
          w.score += 300;
          platformerAudio.playPowerUp();
          addPopup(w, k.x, k.y - 16, 'KEY ACQUIRED!', '#FDE047');
        }
      }

      // Coins
      for (const c of w.coins) {
        if (c.collected) continue;
        if (rectsOverlap(p.x, p.y, p.w, p.h, c.x - 11, c.y - 11, 22, 22)) {
          c.collected = true;
          awardCoin(w, c.x, c.y - 12);
        }
      }

      // Power-ups (Mushroom & 1-UP)
      for (const pu of w.powerUps) {
        if (!pu.active) continue;
        pu.vy = Math.min(720, pu.vy + 1300 * dt);
        pu.x += pu.vx * dt;
        for (const b of w.blocks) {
          if (!isSolidBlock(b)) continue;
          if (rectsOverlap(pu.x, pu.y, pu.w, pu.h, b.x, b.y, b.w, b.h)) {
            if (pu.vx > 0) pu.x = b.x - pu.w;
            else pu.x = b.x + b.w;
            pu.vx *= -1;
          }
        }
        pu.y += pu.vy * dt;
        for (const b of w.blocks) {
          if (!isSolidBlock(b)) continue;
          if (rectsOverlap(pu.x, pu.y, pu.w, pu.h, b.x, b.y, b.w, b.h)) {
            if (pu.vy >= 0) {
              pu.y = b.y - pu.h;
              pu.vy = 0;
            }
          }
        }
        if (pu.y > w.course.height + 60) pu.active = false;

        if (rectsOverlap(p.x, p.y, p.w, p.h, pu.x, pu.y, pu.w, pu.h)) {
          pu.active = false;
          platformerAudio.playPowerUp();
          if (pu.kind === 'one_up') {
            w.lives = Math.min(9, w.lives + 1);
            w.score += 1000;
            addPopup(w, pu.x + pu.w / 2, pu.y, '+1 LIFE', '#6EE7B7');
          } else {
            w.score += 500;
            addPopup(w, pu.x + pu.w / 2, pu.y, 'SUPER!', '#34D399');
            if (!p.isSuper) {
              p.isSuper = true;
              p.y -= 12;
              p.h = 46;
              p.w = 30;
            }
          }
        }
      }

      // Saw blade collision
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      for (const s of w.saws) {
        if (Math.hypot(pcx - s.x, pcy - s.y) < s.radius + 11) {
          hurtOrLoseLife(w, false);
          return;
        }
      }

      // Cannonballs (stompable mid-air!)
      for (let i = w.cannonballs.length - 1; i >= 0; i--) {
        const cb = w.cannonballs[i];
        cb.x += cb.vx * dt;
        cb.life -= dt;
        if (cb.life <= 0) {
          w.cannonballs.splice(i, 1);
          continue;
        }

        if (
          rectsOverlap(
            p.x,
            p.y,
            p.w,
            p.h,
            cb.x - cb.radius,
            cb.y - cb.radius,
            cb.radius * 2,
            cb.radius * 2
          )
        ) {
          const isStomp = p.vy > 0 && p.y + p.h - p.vy * dt <= cb.y + 6;
          if (isStomp) {
            w.cannonballs.splice(i, 1);
            p.vy = jumpHeld ? -580 : -460;
            w.score += 200;
            propsRef.current.onLiveStatsDelta({ stomps: 1 });
            platformerAudio.playStomp();
            spawnBurst(w, cb.x, cb.y, '#94A3B8', 8);
            addPopup(w, cb.x, cb.y - 12, '+200', '#FDE047');
          } else {
            w.cannonballs.splice(i, 1);
            hurtOrLoseLife(w, false);
            return;
          }
        }
      }

      // Enemies
      for (const e of w.enemies) {
        if (!e.alive) {
          if (e.squashTimer > 0) e.squashTimer = Math.max(0, e.squashTimer - dt);
          continue;
        }

        if (e.kind === 'hopper') {
          e.hopTimer -= dt;
          if (e.onGround && e.hopTimer <= 0) {
            e.vy = -440;
            e.onGround = false;
            e.hopTimer = 1.15 + Math.random() * 0.45;
          }
        }

        e.vy = Math.min(720, e.vy + 1400 * dt);
        e.x += e.vx * dt;
        for (const b of w.blocks) {
          if (!isSolidBlock(b)) continue;
          if (rectsOverlap(e.x, e.y, e.w, e.h, b.x, b.y, b.w, b.h)) {
            if (e.vx > 0) e.x = b.x - e.w;
            else e.x = b.x + b.w;
            e.vx *= -1;
          }
        }

        e.y += e.vy * dt;
        e.onGround = false;
        for (const b of w.blocks) {
          if (!isSolidBlock(b)) continue;
          if (rectsOverlap(e.x, e.y, e.w, e.h, b.x, b.y, b.w, b.h)) {
            if (e.vy >= 0) {
              e.y = b.y - e.h;
              e.vy = 0;
              e.onGround = true;
            }
          }
        }

        if (e.y > w.course.height + 60) {
          e.alive = false;
          continue;
        }

        if (rectsOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h)) {
          const isStomp =
            e.kind !== 'spiny' && p.vy > 0 && p.y + p.h - p.vy * dt <= e.y + e.h * 0.55;
          if (isStomp) {
            e.alive = false;
            e.squashTimer = 0.35;
            p.stompCombo += 1;
            const pts = 200 * Math.pow(2, Math.min(3, p.stompCombo - 1));
            w.score += pts;
            p.vy = jumpHeld ? -480 : -340;
            propsRef.current.onLiveStatsDelta({ stomps: 1 });
            platformerAudio.playStomp();
            addPopup(w, e.x + e.w / 2, e.y - 8, `+${pts}`, '#FDE047');
            spawnBurst(w, e.x + e.w / 2, e.y + e.h / 2, '#FCA5A5', 6);
          } else {
            hurtOrLoseLife(w, false);
            return;
          }
        }
      }

      // Clockwork Baron Boss logic (Hardened 6-HP)
      if (w.boss && !w.boss.defeated) {
        const b = w.boss;
        if (!b.active && p.x >= b.arenaMinX - 60) {
          b.active = true;
          addPopup(w, b.x + b.w / 2, b.y - 24, 'CLOCKWORK BARON', '#FCA5A5');
        }

        if (b.active) {
          if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);

          const enraged = b.hp <= 3;
          const speedMag = enraged ? 185 : 130;
          b.vx = Math.sign(b.vx || -1) * speedMag;

          if (enraged && !b.summonedPhase2) {
            b.summonedPhase2 = true;
            w.enemies.push({
              id: w.nextEntityId++,
              kind: 'spiny',
              x: b.arenaMinX + 40,
              y: 10 * T,
              w: 32,
              h: 28,
              vx: 120,
              vy: 0,
              alive: true,
              squashTimer: 0,
              hopTimer: 1,
              onGround: false,
            });
            addPopup(w, b.x + b.w / 2, b.y - 36, 'PHASE 2!', '#FCA5A5');
          }

          b.jumpTimer -= dt;
          if (b.onGround && b.jumpTimer <= 0) {
            b.vy = enraged ? -540 : -460;
            b.onGround = false;
            b.jumpTimer = enraged ? 1.3 : 1.9;
          }

          b.shotTimer -= dt;
          if (b.shotTimer <= 0) {
            b.shotTimer = enraged ? 1.5 : 2.2;
            const dirToPlayer = p.x < b.x ? -1 : 1;
            w.bossSparks.push({
              x: b.x + b.w / 2,
              y: b.y + b.h - 16,
              vx: dirToPlayer * (enraged ? 270 : 215),
              radius: 9,
              life: 4.5,
            });
            if (enraged) {
              w.bossSparks.push({
                x: b.x + b.w / 2,
                y: b.y + b.h - 16,
                vx: -dirToPlayer * 235,
                radius: 9,
                life: 4.5,
              });
            }
            platformerAudio.playBump();
          }

          b.vy = Math.min(720, b.vy + 1350 * dt);
          b.x += b.vx * dt;
          if (b.x < b.arenaMinX) {
            b.x = b.arenaMinX;
            b.vx = Math.abs(b.vx);
          } else if (b.x + b.w > b.arenaMaxX) {
            b.x = b.arenaMaxX - b.w;
            b.vx = -Math.abs(b.vx);
          }

          b.y += b.vy * dt;
          b.onGround = false;
          for (const blk of w.blocks) {
            if (!isSolidBlock(blk)) continue;
            if (rectsOverlap(b.x, b.y, b.w, b.h, blk.x, blk.y, blk.w, blk.h)) {
              if (b.vy >= 0) {
                b.y = blk.y - b.h;
                b.vy = 0;
                b.onGround = true;
              }
            }
          }

          if (rectsOverlap(p.x, p.y, p.w, p.h, b.x, b.y, b.w, b.h)) {
            const isStomp = p.vy > 0 && p.y + p.h - p.vy * dt <= b.y + b.h * 0.45;
            if (isStomp && b.invulnTimer <= 0) {
              b.hp -= 1;
              b.invulnTimer = 0.8;
              p.vy = -520;
              w.score += 500;
              platformerAudio.playStomp();
              spawnBurst(w, b.x + b.w / 2, b.y + 12, '#FBBF24', 14);
              addPopup(w, b.x + b.w / 2, b.y - 16, '+500', '#FDE047');

              if (b.hp <= 0) {
                b.defeated = true;
                w.bossSparks = [];
                w.score += 2000;
                propsRef.current.onLiveStatsDelta({ bossDefeats: 1 });
                platformerAudio.playPowerUp();
                spawnBurst(w, b.x + b.w / 2, b.y + b.h / 2, '#F59E0B', 28);
                addPopup(w, b.x + b.w / 2, b.y - 24, 'BARON DEFEATED! +2000', '#6EE7B7');
              }
            } else if (b.invulnTimer <= 0) {
              hurtOrLoseLife(w, false);
              return;
            }
          }
        }
      }

      for (let i = w.bossSparks.length - 1; i >= 0; i--) {
        const spk = w.bossSparks[i];
        spk.x += spk.vx * dt;
        spk.life -= dt;
        if (spk.life <= 0) {
          w.bossSparks.splice(i, 1);
          continue;
        }
        if (
          rectsOverlap(
            p.x,
            p.y,
            p.w,
            p.h,
            spk.x - spk.radius,
            spk.y - spk.radius,
            spk.radius * 2,
            spk.radius * 2
          )
        ) {
          w.bossSparks.splice(i, 1);
          hurtOrLoseLife(w, false);
          return;
        }
      }

      // Signpost proximity
      w.activeSignpost = null;
      for (const sp of w.course.signposts) {
        if (Math.abs(p.x + p.w / 2 - sp.x) < 84 && Math.abs(p.y + p.h - sp.y) < 110) {
          w.activeSignpost = sp;
          break;
        }
      }

      // Hazards & Pit Fall
      for (const hz of w.course.hazards) {
        if (rectsOverlap(p.x, p.y, p.w, p.h, hz.x, hz.y + 6, hz.w, hz.h)) {
          hurtOrLoseLife(w, true);
          return;
        }
      }
      if (p.y > w.course.height + 40) {
        hurtOrLoseLife(w, true);
        return;
      }

      // Checkpoint Flag
      if (
        !w.checkpointReached &&
        Math.abs(p.x + p.w / 2 - w.course.checkpointX) < 32 &&
        Math.abs(p.y + p.h - w.course.checkpointY) < 90
      ) {
        w.checkpointReached = true;
        w.score += 250;
        platformerAudio.playCheckpoint();
        addPopup(w, w.course.checkpointX, w.course.checkpointY - 70, 'CHECKPOINT', '#6EE7B7');
      }

      // Goal Flagpole
      if (p.x + p.w >= w.course.flagX - 8) {
        const heightFactor = Math.max(100, Math.round((w.course.flagY - p.y) * 3));
        w.score += heightFactor;
        p.vx = 0;
        p.vy = 0;
        w.clearingTimer = 1.15;
        platformerAudio.playCourseClear();
        addPopup(w, w.course.flagX, p.y - 16, `+${heightFactor}`, '#FDE047');
      }

      for (let i = w.popups.length - 1; i >= 0; i--) {
        const pop = w.popups[i];
        pop.y += pop.vy * dt;
        pop.life -= dt;
        if (pop.life <= 0) w.popups.splice(i, 1);
      }

      for (let i = w.popCoins.length - 1; i >= 0; i--) {
        const pc = w.popCoins[i];
        pc.vy += 1200 * dt;
        pc.y += pc.vy * dt;
        pc.life -= dt;
        if (pc.life <= 0) w.popCoins.splice(i, 1);
      }

      for (let i = w.particles.length - 1; i >= 0; i--) {
        const pt = w.particles[i];
        if (pt.gravity) pt.vy += 900 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) w.particles.splice(i, 1);
      }

      const targetCam = p.x - VIEW_WIDTH * 0.36;
      const clampedCam = Math.max(0, Math.min(w.course.width - VIEW_WIDTH, targetCam));
      w.cameraX += (clampedCam - w.cameraX) * (1 - Math.exp(-10 * dt));
    };

    const drawWorld = (w: WorldRuntime) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(320, Math.round(rect.width * dpr));
      const ch = Math.max(200, Math.round(rect.height * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      ctx.save();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const scale = Math.min(canvas.width / VIEW_WIDTH, canvas.height / VIEW_HEIGHT);
      const offX = (canvas.width - VIEW_WIDTH * scale) / 2;
      const offY = (canvas.height - VIEW_HEIGHT * scale) / 2;

      ctx.translate(offX, offY);
      ctx.scale(scale, scale);

      ctx.beginPath();
      ctx.rect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.clip();

      if (w.course.theme === 'meadow') {
        const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
        grad.addColorStop(0, '#38BDF8');
        grad.addColorStop(1, '#E0F2FE');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 6; i++) {
          const cx = ((i * 260 - w.cameraX * 0.2) % (VIEW_WIDTH + 220)) - 80;
          const cy = 75 + (i % 3) * 42;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
          ctx.arc(cx + 46, cy, 22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#86EFAC';
        for (let i = 0; i < 6; i++) {
          const hx = ((i * 310 - w.cameraX * 0.35) % (VIEW_WIDTH + 320)) - 120;
          ctx.beginPath();
          ctx.arc(hx, VIEW_HEIGHT - 60, 130, Math.PI, 0);
          ctx.fill();
        }
      } else if (w.course.theme === 'cavern') {
        const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
        grad.addColorStop(0, '#090D16');
        grad.addColorStop(1, '#1E293B');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

        ctx.fillStyle = '#141D2F';
        for (let i = 0; i < 8; i++) {
          const px = ((i * 190 - w.cameraX * 0.25) % (VIEW_WIDTH + 200)) - 60;
          ctx.fillRect(px, 0, 48, VIEW_HEIGHT);
        }
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
        grad.addColorStop(0, '#1E293B');
        grad.addColorStop(0.6, '#475569');
        grad.addColorStop(1, '#94A3B8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

        ctx.fillStyle = 'rgba(248,250,252,0.22)';
        for (let i = 0; i < 6; i++) {
          const cx = ((i * 250 - w.cameraX * 0.22) % (VIEW_WIDTH + 220)) - 80;
          const cy = 90 + (i % 3) * 48;
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.arc(cx + 26, cy - 6, 30, 0, Math.PI * 2);
          ctx.arc(cx + 52, cy, 24, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(-w.cameraX, 0);

      for (const hz of w.course.hazards) {
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
        ctx.fillStyle = '#F97316';
        for (let lx = hz.x; lx < hz.x + hz.w; lx += 24) {
          const wave = Math.sin(w.elapsed * 5 + lx * 0.1) * 3;
          ctx.fillRect(lx + 2, hz.y + wave, 14, 6);
        }
      }

      // Signposts
      for (const sp of w.course.signposts) {
        ctx.fillStyle = '#78350F';
        ctx.fillRect(sp.x - 3, sp.y - 38, 6, 38);
        ctx.fillStyle = '#D97706';
        ctx.fillRect(sp.x - 16, sp.y - 44, 32, 20);
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2;
        ctx.strokeRect(sp.x - 16, sp.y - 44, 32, 20);
        ctx.fillStyle = '#FFFBEB';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('i', sp.x, sp.y - 30);
      }

      // Blocks
      for (const b of w.blocks) {
        if (b.x + b.w < w.cameraX - 40 || b.x > w.cameraX + VIEW_WIDTH + 40) continue;
        const shakeX =
          b.kind === 'crumble' && b.crumbleState === 'shaking' ? Math.sin(w.elapsed * 55) * 3 : 0;
        const by = b.y + b.bumpOffset;

        if (b.kind === 'crumble') {
          if (b.crumbleState === 'fallen') {
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(b.x + 2, by + 2, b.w - 4, 14);
            ctx.restore();
            continue;
          }
          ctx.fillStyle = b.crumbleState === 'shaking' ? '#D97706' : '#92400E';
          ctx.fillRect(b.x + shakeX, by, b.w, 18);
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + shakeX + 1, by + 1, b.w - 2, 16);
          ctx.beginPath();
          ctx.moveTo(b.x + shakeX + 12, by + 2);
          ctx.lineTo(b.x + shakeX + 18, by + 16);
          ctx.moveTo(b.x + shakeX + 28, by + 2);
          ctx.lineTo(b.x + shakeX + 24, by + 16);
          ctx.stroke();
          continue;
        }

        if (b.kind === 'gate') {
          ctx.fillStyle = '#B45309';
          ctx.fillRect(b.x, by, b.w, b.h);
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(b.x + 2, by + 2, b.w - 4, b.h - 4);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2, by + b.h / 2 - 2, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(b.x + b.w / 2 - 2, by + b.h / 2, 4, 9);
          continue;
        }

        if (b.kind === 'ground') {
          if (w.course.theme === 'meadow') {
            ctx.fillStyle = '#78350F';
            ctx.fillRect(b.x, by, b.w, b.h);
            ctx.fillStyle = '#16A34A';
            ctx.fillRect(b.x, by, b.w, 12);
          } else if (w.course.theme === 'cavern') {
            ctx.fillStyle = '#334155';
            ctx.fillRect(b.x, by, b.w, b.h);
            ctx.fillStyle = '#475569';
            ctx.fillRect(b.x, by, b.w, 10);
          } else {
            ctx.fillStyle = '#CBD5E1';
            ctx.fillRect(b.x, by, b.w, b.h);
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(b.x, by, b.w, 10);
          }
        } else if (b.kind === 'pipe') {
          ctx.fillStyle = '#15803D';
          ctx.fillRect(b.x + 4, by + 14, b.w - 8, b.h - 14);
          ctx.fillStyle = '#22C55E';
          ctx.fillRect(b.x + 10, by + 14, 12, b.h - 14);
          ctx.fillStyle = '#16A34A';
          ctx.fillRect(b.x, by, b.w, 16);
          ctx.strokeStyle = '#052E16';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x, by, b.w, 16);
        } else if (b.kind === 'brick') {
          ctx.fillStyle = w.course.theme === 'cavern' ? '#64748B' : '#B45309';
          ctx.fillRect(b.x, by, b.w, b.h);
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + 1, by + 1, b.w - 2, b.h - 2);
          ctx.beginPath();
          ctx.moveTo(b.x, by + b.h / 2);
          ctx.lineTo(b.x + b.w, by + b.h / 2);
          ctx.moveTo(b.x + b.w / 2, by);
          ctx.lineTo(b.x + b.w / 2, by + b.h / 2);
          ctx.stroke();
        } else if (b.kind === 'question') {
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(b.x, by, b.w, b.h);
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(b.x + 1, by + 1, b.w - 2, b.h - 2);
          ctx.fillStyle = '#FFFBEB';
          ctx.font = '700 22px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', b.x + b.w / 2, by + b.h / 2 + 1);
        } else if (b.kind === 'used') {
          ctx.fillStyle = '#78716C';
          ctx.fillRect(b.x, by, b.w, b.h);
          ctx.strokeStyle = '#292524';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + 1, by + 1, b.w - 2, b.h - 2);
        } else {
          ctx.fillStyle = w.course.theme === 'citadel' ? '#E2E8F0' : '#64748B';
          ctx.fillRect(b.x, by, b.w, b.h);
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x + 1, by + 1, b.w - 2, b.h - 2);
        }
      }

      // Cannons
      for (const c of w.cannons) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(c.x, c.y, 40, 40);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x + 1, c.y + 1, 38, 38);
        ctx.fillStyle = '#0F172A';
        const barrelX = c.dir === -1 ? c.x - 6 : c.x + 22;
        ctx.fillRect(barrelX, c.y + 10, 24, 16);
      }

      // Cannonballs
      for (const cb of w.cannonballs) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(cb.x, cb.y, cb.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Saw Blades
      for (const s of w.saws) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const rad = i % 2 === 0 ? s.radius : s.radius * 0.68;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Moving Platforms
      for (const mp of w.movingPlatforms) {
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.strokeRect(mp.x, mp.y, mp.w, mp.h);
      }

      // Springs
      for (const sp of w.springs) {
        const squash = sp.compressTimer > 0 ? 6 : 0;
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(sp.x + 6, sp.y + 6 + squash, sp.w - 12, sp.h - 6 - squash);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(sp.x, sp.y + squash, sp.w, 7);
      }

      // Keys
      for (const k of w.keys) {
        if (k.collected) continue;
        const bob = Math.sin(w.elapsed * 4) * 4;
        ctx.save();
        ctx.translate(k.x, k.y + bob);
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-5, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(1, -2.5, 14, 5);
        ctx.fillRect(9, 2.5, 3, 5);
        ctx.fillRect(13, 2.5, 3, 5);
        ctx.restore();
      }

      // Checkpoint Flag
      ctx.fillStyle = '#475569';
      ctx.fillRect(w.course.checkpointX - 2, w.course.checkpointY - 64, 4, 64);
      ctx.fillStyle = w.checkpointReached ? '#10B981' : '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(w.course.checkpointX + 2, w.course.checkpointY - 62);
      ctx.lineTo(w.course.checkpointX + 28, w.course.checkpointY - 50);
      ctx.lineTo(w.course.checkpointX + 2, w.course.checkpointY - 38);
      ctx.closePath();
      ctx.fill();

      // Boss Barrier
      if (w.boss && !w.boss.defeated) {
        const bx = w.boss.arenaMaxX + 46;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.fillRect(bx, 180, 10, w.course.flagY - 180);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(bx + 3, 180, 4, w.course.flagY - 180);
      }

      // Goal Flagpole
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(w.course.flagX - 3, w.course.flagY - 220, 6, 220);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(w.course.flagX, w.course.flagY - 224, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(w.course.flagX + 3, w.course.flagY - 216);
      ctx.lineTo(w.course.flagX + 50, w.course.flagY - 196);
      ctx.lineTo(w.course.flagX + 3, w.course.flagY - 176);
      ctx.closePath();
      ctx.fill();

      // Coins
      const spinWidth = 0.5 + 0.5 * Math.abs(Math.cos(w.elapsed * 5));
      for (const c of w.coins) {
        if (c.collected) continue;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(Math.max(0.25, spinWidth), 1);
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#A16207';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const pc of w.popCoins) {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#A16207';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pc.x, pc.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      for (const pu of w.powerUps) {
        if (!pu.active) continue;
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(pu.x + 7, pu.y + 14, 14, 14);
        ctx.fillStyle = pu.kind === 'one_up' ? '#10B981' : '#DC2626';
        ctx.beginPath();
        ctx.arc(pu.x + 14, pu.y + 14, 14, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pu.x + 9, pu.y + 8, 3, 0, Math.PI * 2);
        ctx.arc(pu.x + 19, pu.y + 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemies
      for (const e of w.enemies) {
        if (!e.alive && e.squashTimer <= 0) continue;
        if (!e.alive) {
          ctx.fillStyle = e.kind === 'hopper' ? '#7C3AED' : '#991B1B';
          ctx.fillRect(e.x, e.y + e.h - 8, e.w, 8);
          continue;
        }
        if (e.kind === 'spiny') {
          // Spiked shell (un-stompable)
          ctx.fillStyle = '#B91C1C';
          ctx.beginPath();
          ctx.arc(e.x + e.w / 2, e.y + e.h * 0.65, e.w / 2, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          for (let sx = 4; sx <= e.w - 8; sx += 8) {
            ctx.beginPath();
            ctx.moveTo(e.x + sx, e.y + 10);
            ctx.lineTo(e.x + sx + 4, e.y);
            ctx.lineTo(e.x + sx + 8, e.y + 10);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(e.x + 4, e.y + e.h - 6, 8, 6);
          ctx.fillRect(e.x + e.w - 12, e.y + e.h - 6, 8, 6);
        } else if (e.kind === 'beetle') {
          ctx.fillStyle = '#991B1B';
          ctx.beginPath();
          ctx.arc(e.x + e.w / 2, e.y + e.h * 0.58, e.w / 2, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#FDE68A';
          ctx.fillRect(e.x + 4, e.y + e.h * 0.58, e.w - 8, e.h * 0.25);
          ctx.fillStyle = '#0F172A';
          const footOffset = Math.sin(w.elapsed * 14) * 3;
          ctx.fillRect(e.x + 4 + footOffset, e.y + e.h - 6, 8, 6);
          ctx.fillRect(e.x + e.w - 12 - footOffset, e.y + e.h - 6, 8, 6);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(e.x + 8, e.y + 10, 5, 5);
          ctx.fillRect(e.x + e.w - 13, e.y + 10, 5, 5);
        } else {
          ctx.fillStyle = '#6D28D9';
          ctx.beginPath();
          ctx.roundRect(e.x, e.y, e.w, e.h - 4, 8);
          ctx.fill();
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(e.x + 6, e.y + 8, 5, 6);
          ctx.fillRect(e.x + e.w - 11, e.y + 8, 5, 6);
        }
      }

      // Clockwork Baron Boss
      if (w.boss && !w.boss.defeated) {
        const b = w.boss;
        const flash = b.invulnTimer > 0 && Math.floor(w.elapsed * 18) % 2 === 0;
        if (!flash) {
          ctx.save();
          ctx.fillStyle = b.hp <= 3 ? '#9F1239' : '#334155';
          ctx.beginPath();
          ctx.roundRect(b.x, b.y + 14, b.w, b.h - 20, 8);
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(b.x + 8, b.y + 14);
          ctx.lineTo(b.x + 14, b.y);
          ctx.lineTo(b.x + 28, b.y + 10);
          ctx.lineTo(b.x + 42, b.y);
          ctx.lineTo(b.x + 48, b.y + 14);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#FDE047';
          ctx.fillRect(b.x + 12, b.y + 24, 10, 7);
          ctx.fillRect(b.x + 34, b.y + 24, 10, 7);

          ctx.fillStyle = '#0F172A';
          ctx.fillRect(b.x + 4, b.y + b.h - 8, 18, 8);
          ctx.fillRect(b.x + b.w - 22, b.y + b.h - 8, 18, 8);
          ctx.restore();
        }
      }

      for (const spk of w.bossSparks) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(spk.x, spk.y, spk.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(spk.x, spk.y, spk.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hero (Redcap)
      const p = w.player;
      const blinkHide = p.invulnTimer > 0 && Math.floor(w.elapsed * 16) % 2 === 0;
      if (!blinkHide) {
        ctx.save();
        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
        const legSwing = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.walkAnim) * 4 : 0;

        ctx.fillStyle = '#451A03';
        ctx.fillRect(-10 + legSwing, p.h / 2 - 7, 8, 7);
        ctx.fillRect(2 - legSwing, p.h / 2 - 7, 8, 7);

        const outfitTheme = getOutfitById(propsRef.current.outfit);
        ctx.fillStyle = p.isSuper ? outfitTheme.tunicColor : outfitTheme.tunicColor;
        ctx.fillRect(-p.w / 2 + 2, -2, p.w - 4, p.h / 2 - 4);
        if (p.isSuper) {
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(-p.w / 2 + 2, 2, p.w - 4, 3);
        }

        ctx.fillStyle = '#FED7AA';
        ctx.beginPath();
        ctx.roundRect(-p.w / 2 + 3, -p.h / 2 + 7, p.w - 6, 16, 4);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        const eyeX = p.facing === 1 ? 4 : -7;
        ctx.fillRect(eyeX, -p.h / 2 + 12, 3, 5);

        ctx.fillStyle = outfitTheme.capColor;
        ctx.beginPath();
        ctx.roundRect(-p.w / 2, -p.h / 2, p.w, 11, 5);
        ctx.fill();
        ctx.fillStyle = p.isSuper ? '#F59E0B' : outfitTheme.brimColor;
        ctx.fillRect(p.facing === 1 ? 0 : -p.w / 2 - 2, -p.h / 2 + 7, p.w / 2 + 2, 4);
        ctx.restore();
      }

      for (const pt of w.particles) {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
      }

      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const pop of w.popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      if (w.activeSignpost && propsRef.current.gameState === 'PLAYING') {
        const msg = `${w.activeSignpost.speaker}: "${w.activeSignpost.message}"`;
        ctx.save();
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        const textWidth = Math.min(VIEW_WIDTH - 80, ctx.measureText(msg).width + 36);
        const bx = (VIEW_WIDTH - textWidth) / 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(bx, 18, textWidth, 38, 8);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(msg, VIEW_WIDTH / 2, 37, textWidth - 24);
        ctx.restore();
      }

      if (w.boss && w.boss.active && !w.boss.defeated && propsRef.current.gameState === 'PLAYING') {
        ctx.save();
        const barW = 240;
        const bx = (VIEW_WIDTH - barW) / 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(bx - 14, 16, barW + 28, 38, 8);
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`CLOCKWORK BARON  HP ${w.boss.hp}/${w.boss.maxHp}`, VIEW_WIDTH / 2, 31);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx, 38, barW, 8);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(bx, 38, barW * (w.boss.hp / w.boss.maxHp), 8);
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (propsRef.current.gameState === 'PLAYING') {
        stepPhysics(dt);
        hudTimer += dt;
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          emitHud(worldRef.current);
        }
      } else if (propsRef.current.gameState === 'TITLE_MENU') {
        worldRef.current.elapsed += dt;
      }

      drawWorld(worldRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" />;
};
