import { audioEngine } from './audioEngine';
import { getLevelConfig, ZEN_LEVEL_CONFIG } from './levels';
import {
  applyGravityAndRefill,
  buildInitialBoard,
  createTile,
  findBestHint,
  findMatches,
  getMostAbundantColor,
  isAdjacent,
  isValidSwap,
  pickBeeTarget,
  posKey,
  shuffleBoardTiles,
} from './matchEngine';
import {
  BoardLayout,
  cellCenter,
  computeBoardLayout,
  drawBoardBackdrop,
  drawHintBridge,
  drawMarshmallow,
  drawMochiTile,
  drawVFXLayer,
} from './mochiRenderer';
import {
  BeamEffect,
  BoosterType,
  Cell,
  FloatingText,
  FlyingOrb,
  GameHUDState,
  GameMode,
  GameStatus,
  GridPos,
  HintMove,
  HomingBeeEffect,
  LevelConfig,
  LevelGoalProgress,
  MascotMood,
  MOCHI_PALETTES,
  MochiColor,
  Particle,
  ShockwaveEffect,
  SpecialType,
  Tile,
} from './types';

type EnginePhase =
  | 'idle'
  | 'swapping'
  | 'invalid_swap'
  | 'resolving'
  | 'waiting_bees'
  | 'falling'
  | 'bonus_party'
  | 'ended';

interface SwapAnim {
  a: GridPos;
  b: GridPos;
  tileA: Tile;
  tileB: Tile;
  t: number;
  duration: number;
  returning: boolean;
}

const COMBO_CALLOUTS = [
  '',
  '好软糯! ✨',
  '超解压! 🍬',
  '甜度爆表! 💖',
  '软糯暴击! 💥',
  '奇迹连消!! 🌈',
  '神仙手感!!! 🌟',
];

const MASCOT_QUOTES: Record<MascotMood, string[]> = {
  idle: ['揉一揉小团子，烦恼全消掉~', '四个连一起能召唤奶油火箭哦！', '试试拼2×2田字，有小蜜蜂帮忙~', '软软糯糯的，今天也要开心呀！'],
  happy: ['咔嚓~ 好解压的声音！', '手感太丝滑啦！继续冲！', '哇哦，小团子们都在给你鼓掌~'],
  excited: ['连消大爆发！！太厉害啦！', '全屏都在冒粉色泡泡啦！✨', '这就是消消乐大师的实力吗！'],
  fever: ['FEVER狂热时刻！得分翻倍×2！🌈', '满屏星光，超级治愈大暴走！'],
  worried: ['步数不多啦，看看有没有大特效！', '加油加油！也可以用底部小道具哦~'],
  victory: ['耶！！完美通关，给你戴小皇冠👑', '太棒啦！所有团子都被治愈啦！'],
};

const STORAGE_BEST_PREFIX = 'mochi_pop_best_';
const STORAGE_UNLOCKED_KEY = 'mochi_pop_unlocked_level';
const STORAGE_STARS_KEY = 'mochi_pop_stars_map';

export function loadUnlockedLevel(): number {
  try {
    const raw = localStorage.getItem(STORAGE_UNLOCKED_KEY);
    return Math.max(1, parseInt(raw || '1', 10) || 1);
  } catch {
    return 1;
  }
}

export function loadStarsMap(): Record<number, number> {
  try {
    const raw = localStorage.getItem(STORAGE_STARS_KEY);
    return raw ? (JSON.parse(raw) as Record<number, number>) : {};
  } catch {
    return {};
  }
}

function saveProgress(levelId: number, score: number, stars: number): void {
  try {
    const bestKey = STORAGE_BEST_PREFIX + levelId;
    const prevBest = parseInt(localStorage.getItem(bestKey) || '0', 10) || 0;
    if (score > prevBest) {
      localStorage.setItem(bestKey, String(score));
    }
    if (levelId > 0) {
      const unlocked = loadUnlockedLevel();
      if (levelId + 1 > unlocked) {
        localStorage.setItem(STORAGE_UNLOCKED_KEY, String(levelId + 1));
      }
      const starsMap = loadStarsMap();
      starsMap[levelId] = Math.max(starsMap[levelId] || 0, stars);
      localStorage.setItem(STORAGE_STARS_KEY, JSON.stringify(starsMap));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadBestScore(levelId: number): number {
  try {
    return parseInt(localStorage.getItem(STORAGE_BEST_PREFIX + levelId) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

export class MochiGameController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHUDUpdate: (hud: GameHUDState) => void;

  private mode: GameMode = 'levels';
  private config: LevelConfig = getLevelConfig(1);
  private grid: Cell[][] = [];
  private layout: BoardLayout = computeBoardLayout(360, 360, 7, 7);
  private cssWidth = 360;
  private cssHeight = 360;

  private phase: EnginePhase = 'idle';
  private status: GameStatus = 'playing';
  private score = 0;
  private bestScore = 0;
  private movesLeft = 20;
  private goals: LevelGoalProgress[] = [];
  private combo = 0;
  private maxCombo = 0;
  private totalPopped = 0;

  private feverProgress = 0;
  private feverActive = false;
  private feverTurnsLeft = 0;

  private boosters: Record<BoosterType, number> = {
    hammer: 2,
    rainbow: 1,
    shuffle: 2,
  };
  private activeBooster: BoosterType | null = null;

  private mascotMood: MascotMood = 'idle';
  private mascotMessage = MASCOT_QUOTES.idle[0];
  private mascotMoodTimer = 0;

  private selectedCell: GridPos | null = null;
  private dragStartCell: GridPos | null = null;
  private dragStartPx: { x: number; y: number } | null = null;

  private swapAnim: SwapAnim | null = null;
  private phaseTimer = 0;
  private idleTimer = 0;
  private currentHint: HintMove | null = null;
  private lastSwapPositions: GridPos[] = [];
  private lastSwapDir: 'h' | 'v' | undefined;

  private bonusBlastsLeft = 0;
  private bonusTimer = 0;

  // VFX state
  private particles: Particle[] = [];
  private beams: BeamEffect[] = [];
  private shockwaves: ShockwaveEffect[] = [];
  private flyingOrbs: FlyingOrb[] = [];
  private homingBees: HomingBeeEffect[] = [];
  private floatingTexts: FloatingText[] = [];

  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private elapsedTime = 0;
  private rafId: number | null = null;
  private lastFrameTs = 0;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement, onHUDUpdate: (hud: GameHUDState) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context');
    }
    this.ctx = ctx;
    this.onHUDUpdate = onHUDUpdate;

    this.bindEvents();
    this.resize();
    this.startLevel(1, 'levels');
    this.startLoop();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.cssWidth = rect.width;
    this.cssHeight = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout = computeBoardLayout(
      this.cssWidth,
      this.cssHeight,
      this.config.rows,
      this.config.cols,
      12
    );
  }

  public startLevel(levelId: number, mode: GameMode = 'levels'): void {
    this.mode = mode;
    this.config = mode === 'zen' ? ZEN_LEVEL_CONFIG : getLevelConfig(levelId);
    this.grid = buildInitialBoard(this.config);
    this.layout = computeBoardLayout(
      this.cssWidth,
      this.cssHeight,
      this.config.rows,
      this.config.cols,
      12
    );

    this.score = 0;
    this.bestScore = loadBestScore(this.config.id);
    this.movesLeft = this.config.moves;
    this.goals = this.config.goals.map((g) => ({ ...g, current: 0 }));
    this.combo = 0;
    this.maxCombo = 0;
    this.totalPopped = 0;
    this.feverProgress = 0;
    this.feverActive = false;
    this.feverTurnsLeft = 0;
    audioEngine.setFeverMode(false);

    this.status = 'playing';
    this.phase = 'idle';
    this.selectedCell = null;
    this.dragStartCell = null;
    this.dragStartPx = null;
    this.swapAnim = null;
    this.activeBooster = null;
    this.idleTimer = 0;
    this.currentHint = null;
    this.particles = [];
    this.beams = [];
    this.shockwaves = [];
    this.flyingOrbs = [];
    this.homingBees = [];
    this.floatingTexts = [];
    this.shakeIntensity = 0;
    this.hitstopTimer = 0;

    // Give fresh minimum boosters each session if depleted
    this.boosters = {
      hammer: Math.max(2, this.boosters.hammer),
      rainbow: Math.max(1, this.boosters.rainbow),
      shuffle: Math.max(2, this.boosters.shuffle),
    };

    this.setMascot('idle', this.config.tip || MASCOT_QUOTES.idle[0], 5);
    this.emitHUD();
  }

  public toggleBooster(type: BoosterType): void {
    audioEngine.unlock();
    if (this.status !== 'playing' || this.phase !== 'idle') return;
    if (this.boosters[type] <= 0) {
      audioEngine.playInvalid();
      return;
    }

    if (type === 'shuffle') {
      this.boosters.shuffle--;
      this.activeBooster = null;
      audioEngine.playSpecialCreate('rainbow');
      shuffleBoardTiles(this.grid, this.config.colorCount);
      this.spawnText(
        this.cssWidth / 2,
        this.cssHeight / 2,
        '团子大旋风! 🌀',
        '焕然一新~',
        '#FFFFFF',
        '#7C5CFF',
        1.18
      );
      this.shakeIntensity = 6;
      this.idleTimer = 0;
      this.currentHint = null;
      this.emitHUD();
      return;
    }

    audioEngine.playButton();
    this.activeBooster = this.activeBooster === type ? null : type;
    this.selectedCell = null;
    if (this.activeBooster === 'hammer') {
      this.setMascot('happy', '点击任意团子或障碍物，一锤敲碎它！🔨', 4);
    } else if (this.activeBooster === 'rainbow') {
      this.setMascot('happy', '点击任意普通团子，把它变成彩虹大福！🌈', 4);
    }
    this.emitHUD();
  }

  public addExtraMoves(count = 5): void {
    if (this.status !== 'lost') return;
    audioEngine.playFever();
    this.movesLeft += count;
    this.status = 'playing';
    this.phase = 'idle';
    this.setMascot('excited', `免费续杯 +${count} 步！冲鸭！✨`, 3.5);
    this.spawnText(
      this.cssWidth / 2,
      this.cssHeight / 2,
      `+${count} 步续命! 💖`,
      '继续治愈闯关~',
      '#FFF3A1',
      '#FF4D88',
      1.25
    );
    this.emitHUD();
  }

  private setMascot(mood: MascotMood, customText?: string, duration = 2.6): void {
    this.mascotMood = mood;
    const pool = MASCOT_QUOTES[mood];
    this.mascotMessage = customText ?? pool[Math.floor(Math.random() * pool.length)];
    this.mascotMoodTimer = duration;
  }

  private getStarsEarned(): number {
    const [s1, s2, s3] = this.config.starScores;
    if (this.score >= s3) return 3;
    if (this.score >= s2) return 2;
    if (this.score >= s1 || this.status === 'won') return 1;
    return 0;
  }

  private emitHUD(): void {
    this.onHUDUpdate({
      mode: this.mode,
      levelId: this.config.id,
      levelTitle: this.config.title,
      levelSubtitle: this.config.subtitle,
      levelTip: this.config.tip,
      score: this.score,
      bestScore: Math.max(this.score, this.bestScore),
      starScores: this.config.starScores,
      movesLeft: this.movesLeft,
      maxMoves: this.config.moves,
      goals: this.goals.map((g) => ({ ...g })),
      combo: this.combo,
      maxCombo: this.maxCombo,
      feverProgress: Math.min(100, Math.round(this.feverProgress)),
      feverActive: this.feverActive,
      feverTurnsLeft: this.feverTurnsLeft,
      status: this.status,
      mascotMood: this.mascotMood,
      mascotMessage: this.mascotMessage,
      boosters: { ...this.boosters },
      activeBooster: this.activeBooster,
      starsEarned: this.getStarsEarned(),
      totalPopped: this.totalPopped,
    });
  }

  // ==================== INPUT EVENTS ====================

  private handlePointerDown = (e: PointerEvent): void => {
    audioEngine.unlock();
    if (this.status !== 'playing' || this.phase !== 'idle') return;

    const pt = this.clientToCanvas(e.clientX, e.clientY);
    const pos = this.pixelToGrid(pt.x, pt.y);
    if (!pos) {
      this.selectedCell = null;
      return;
    }

    const cell = this.grid[pos.row][pos.col];
    if (!cell.active) return;

    this.idleTimer = 0;
    this.currentHint = null;

    // Handle active booster click
    if (this.activeBooster === 'hammer') {
      if (cell.tile || cell.marshmallow > 0 || cell.wafer > 0) {
        this.applyHammerBooster(pos);
      }
      return;
    }
    if (this.activeBooster === 'rainbow') {
      if (cell.tile && cell.marshmallow === 0 && cell.tile.special !== 'rainbow') {
        this.applyRainbowBooster(pos);
      } else {
        audioEngine.playInvalid();
      }
      return;
    }

    if (cell.marshmallow > 0 || !cell.tile) return;

    // Tap squish feedback
    this.kickSpring(cell.tile, 5.2, -5.2);

    // If clicking the same selected special tile -> One-tap activate!
    if (
      this.selectedCell &&
      this.selectedCell.row === pos.row &&
      this.selectedCell.col === pos.col
    ) {
      if (cell.tile.special !== 'none') {
        this.selectedCell = null;
        this.activateSingleSpecialMove(pos);
        return;
      }
      this.selectedCell = null;
      return;
    }

    // If clicking an adjacent cell to currently selected cell -> Swap!
    if (this.selectedCell && isAdjacent(this.selectedCell, pos)) {
      const from = this.selectedCell;
      this.selectedCell = null;
      this.trySwap(from, pos);
      return;
    }

    // Otherwise select & begin potential drag
    audioEngine.playSelect();
    this.selectedCell = pos;
    this.dragStartCell = pos;
    this.dragStartPx = pt;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragStartCell || !this.dragStartPx) return;
    if (this.status !== 'playing' || this.phase !== 'idle') return;

    const pt = this.clientToCanvas(e.clientX, e.clientY);
    const dx = pt.x - this.dragStartPx.x;
    const dy = pt.y - this.dragStartPx.y;
    const threshold = Math.max(16, this.layout.cellSize * 0.3);

    if (Math.hypot(dx, dy) >= threshold) {
      let dr = 0;
      let dc = 0;
      if (Math.abs(dx) > Math.abs(dy)) {
        dc = dx > 0 ? 1 : -1;
      } else {
        dr = dy > 0 ? 1 : -1;
      }
      const target: GridPos = {
        row: this.dragStartCell.row + dr,
        col: this.dragStartCell.col + dc,
      };
      const from = this.dragStartCell;
      this.dragStartCell = null;
      this.dragStartPx = null;
      this.selectedCell = null;

      if (
        target.row >= 0 &&
        target.row < this.config.rows &&
        target.col >= 0 &&
        target.col < this.config.cols
      ) {
        const destCell = this.grid[target.row][target.col];
        if (destCell.active && destCell.marshmallow === 0 && destCell.tile) {
          this.trySwap(from, target);
        }
      }
    }
  };

  private handlePointerUp = (): void => {
    this.dragStartCell = null;
    this.dragStartPx = null;
  };

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  private unbindEvents(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private clientToCanvas(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private pixelToGrid(px: number, py: number): GridPos | null {
    const col = Math.floor((px - this.layout.boardX) / this.layout.cellSize);
    const row = Math.floor((py - this.layout.boardY) / this.layout.cellSize);
    if (row < 0 || row >= this.config.rows || col < 0 || col >= this.config.cols) {
      return null;
    }
    return { row, col };
  }

  // ==================== BOOSTERS ====================

  private applyHammerBooster(pos: GridPos): void {
    this.boosters.hammer--;
    this.activeBooster = null;
    this.combo = 1;
    const center = cellCenter(pos, this.layout);
    audioEngine.playBomb();
    this.shakeIntensity = 8;
    this.spawnShockwave(center.x, center.y, this.layout.cellSize * 1.4, '#FFD166', 5);
    this.spawnText(center.x, center.y - 10, '咚! 软锤一击 🔨', undefined, '#FFF59D', '#E85D75', 1.05);

    const cell = this.grid[pos.row][pos.col];
    if (cell.marshmallow > 0) {
      this.hitMarshmallow(pos);
    } else if (cell.tile) {
      this.popCellSet([pos], new Map(), new Set());
    } else if (cell.wafer > 0) {
      this.hitWafer(pos);
    }

    this.afterActionTransition();
  }

  private applyRainbowBooster(pos: GridPos): void {
    const cell = this.grid[pos.row][pos.col];
    if (!cell.tile) return;
    this.boosters.rainbow--;
    this.activeBooster = null;
    cell.tile.special = 'rainbow';
    this.kickSpring(cell.tile, -8, 8);
    const center = cellCenter(pos, this.layout);
    audioEngine.playSpecialCreate('rainbow');
    this.spawnBurstParticles(center.x, center.y, '#FFB3D9', 20, true);
    this.spawnShockwave(center.x, center.y, this.layout.cellSize * 1.3, '#B892FF', 4);
    this.spawnText(center.x, center.y - 12, '彩虹大福诞生! 🌈', undefined, '#FFFFFF', '#A855F7', 1.05);
    this.emitHUD();
  }

  // ==================== SWAP & TURN FLOW ====================

  private trySwap(a: GridPos, b: GridPos): void {
    const cellA = this.grid[a.row][a.col];
    const cellB = this.grid[b.row][b.col];
    if (!cellA.tile || !cellB.tile) return;

    audioEngine.playSwap();
    this.lastSwapPositions = [b, a];
    this.lastSwapDir = a.row === b.row ? 'h' : 'v';

    const valid = isValidSwap(this.grid, a, b);
    this.swapAnim = {
      a,
      b,
      tileA: cellA.tile,
      tileB: cellB.tile,
      t: 0,
      duration: 0.16,
      returning: false,
    };
    this.phase = valid ? 'swapping' : 'invalid_swap';
  }

  private activateSingleSpecialMove(pos: GridPos): void {
    const cell = this.grid[pos.row][pos.col];
    if (!cell.tile || cell.tile.special === 'none') return;

    this.consumeMove();
    this.combo = 1;
    const sp = cell.tile.special;
    if (sp === 'rainbow') {
      const targetColor = getMostAbundantColor(this.grid);
      this.triggerRainbowCombo(pos, pos, targetColor, 'none');
    } else {
      this.popCellSet([pos], new Map(), new Set());
    }
    this.afterActionTransition();
  }

  private consumeMove(): void {
    if (this.mode === 'levels') {
      this.movesLeft = Math.max(0, this.movesLeft - 1);
    }
    if (this.feverActive) {
      this.feverTurnsLeft--;
      if (this.feverTurnsLeft <= 0) {
        this.feverActive = false;
        this.feverProgress = 0;
        audioEngine.setFeverMode(false);
      }
    }
    this.emitHUD();
  }

  private completeValidSwap(a: GridPos, b: GridPos): void {
    const cellA = this.grid[a.row][a.col];
    const cellB = this.grid[b.row][b.col];
    const tmp = cellA.tile;
    cellA.tile = cellB.tile;
    cellB.tile = tmp;

    if (cellA.tile) {
      cellA.tile.x = a.col;
      cellA.tile.y = a.row;
    }
    if (cellB.tile) {
      cellB.tile.x = b.col;
      cellB.tile.y = b.row;
    }

    this.consumeMove();
    this.combo = 0;

    const tA = cellA.tile;
    const tB = cellB.tile;

    // Check Special + Special or Rainbow + Regular swaps!
    if (tA && tB) {
      if (tA.special === 'rainbow' || tB.special === 'rainbow') {
        const rainbowPos = tA.special === 'rainbow' ? a : b;
        const otherPos = tA.special === 'rainbow' ? b : a;
        const otherTile = tA.special === 'rainbow' ? tB : tA;
        this.combo = 1;
        this.triggerRainbowCombo(rainbowPos, otherPos, otherTile.color, otherTile.special);
        this.afterActionTransition();
        return;
      }

      if (tA.special !== 'none' && tB.special !== 'none') {
        this.combo = 1;
        this.triggerSpecialPairCombo(a, b, tA, tB);
        this.afterActionTransition();
        return;
      }
    }

    // Standard Match-3+ resolution
    this.resolveBoardMatches();
  }

  // ==================== SPECIAL COMBOS ====================

  private triggerRainbowCombo(
    rainbowPos: GridPos,
    otherPos: GridPos,
    targetColor: MochiColor,
    otherSpecial: SpecialType
  ): void {
    audioEngine.playRainbow();
    this.shakeIntensity = 12;
    this.hitstopTimer = 0.05;

    const rCenter = cellCenter(rainbowPos, this.layout);
    this.spawnShockwave(rCenter.x, rCenter.y, this.layout.boardWidth * 0.85, '#FFFFFF', 7);

    // Clear the rainbow tile itself first
    const rCell = this.grid[rainbowPos.row][rainbowPos.col];
    if (rCell.tile) {
      this.spawnBurstParticles(rCenter.x, rCenter.y, '#FFB3D9', 26, true);
      rCell.tile = null;
      this.hitWafer(rainbowPos);
    }

    // Rainbow + Rainbow = FULL BOARD CLEAR!!
    if (otherSpecial === 'rainbow') {
      const oCell = this.grid[otherPos.row][otherPos.col];
      oCell.tile = null;
      this.hitWafer(otherPos);

      this.spawnText(
        this.cssWidth / 2,
        this.cssHeight / 2,
        '全屏彩虹星爆!! 🌈✨',
        '超级无敌解压！',
        '#FFF8B8',
        '#EC4899',
        1.38
      );
      this.setMascot('excited', '天哪！！双彩虹全屏大爆发！！太震撼啦！🌈', 3.5);
      this.shakeIntensity = 18;

      const allPositions: GridPos[] = [];
      for (let r = 0; r < this.config.rows; r++) {
        for (let c = 0; c < this.config.cols; c++) {
          const cell = this.grid[r][c];
          if (!cell.active) continue;
          if (cell.marshmallow > 0) {
            this.hitMarshmallow({ row: r, col: c });
          } else if (cell.tile) {
            allPositions.push({ row: r, col: c });
            const tc = cellCenter({ row: r, col: c }, this.layout);
            this.beams.push({
              x1: rCenter.x,
              y1: rCenter.y,
              x2: tc.x,
              y2: tc.y,
              color: '#FFB3D9',
              width: 10,
              life: 0.38,
              maxLife: 0.38,
              rainbow: true,
            });
          } else if (cell.wafer > 0) {
            this.hitWafer({ row: r, col: c });
          }
        }
      }
      this.addScore(1000);
      this.popCellSet(allPositions, new Map(), new Set());
      return;
    }

    // Rainbow + Bee = 6 Homing Bees Swarm!
    if (otherSpecial === 'bee') {
      const oCell = this.grid[otherPos.row][otherPos.col];
      oCell.tile = null;
      this.hitWafer(otherPos);
      this.spawnText(
        this.cssWidth / 2,
        this.cssHeight * 0.45,
        '彩虹蜂群出击! 🐝🌈',
        '6只寻宝蜜蜂精准打击！',
        '#FFF59D',
        '#FF6B9D',
        1.25
      );
      this.setMascot('excited', '哇！一大群小蜜蜂飞去帮你完成目标啦！🐝', 3);
      const used = new Set<string>();
      for (let i = 0; i < 6; i++) {
        this.launchHomingBee(otherPos, (i % this.config.colorCount) as MochiColor, 'none', used);
      }
      this.addScore(600);
      return;
    }

    // Find all matching color tiles
    const matchingPositions: GridPos[] = [];
    const chosenColor =
      otherSpecial === 'none' ? targetColor : getMostAbundantColor(this.grid, targetColor);

    for (let r = 0; r < this.config.rows; r++) {
      for (let c = 0; c < this.config.cols; c++) {
        const cell = this.grid[r][c];
        if (cell.active && cell.tile && cell.tile.special !== 'rainbow' && cell.tile.color === chosenColor) {
          matchingPositions.push({ row: r, col: c });
        }
      }
    }

    // If Rainbow + Rocket or Bomb -> Upgrade all matching tiles before popping!
    if (otherSpecial === 'lineH' || otherSpecial === 'lineV' || otherSpecial === 'bomb') {
      const oCell = this.grid[otherPos.row][otherPos.col];
      if (oCell.tile) matchingPositions.push(otherPos);

      for (let i = 0; i < matchingPositions.length; i++) {
        const p = matchingPositions[i];
        const cell = this.grid[p.row][p.col];
        if (cell.tile) {
          cell.tile.special =
            otherSpecial === 'bomb' ? 'bomb' : i % 2 === 0 ? 'lineH' : 'lineV';
        }
      }
      this.spawnText(
        this.cssWidth / 2,
        this.cssHeight * 0.45,
        otherSpecial === 'bomb' ? '彩虹爆浆连环炸!! 💥🌈' : '彩虹满屏火箭雨!! 🚀🌈',
        '超级特效组合！',
        '#FFF59D',
        '#EC4899',
        1.32
      );
      this.setMascot('excited', '满屏都是特效团子！！太解压了吧！！✨', 3.4);
      this.addScore(800);
    } else {
      const pal = MOCHI_PALETTES[chosenColor];
      this.spawnText(
        this.cssWidth / 2,
        this.cssHeight * 0.46,
        `彩虹消除 · ${pal.shortName}! 🌈`,
        undefined,
        '#FFFFFF',
        pal.bodyDark,
        1.18
      );
      this.addScore(400);
    }

    // Draw dazzling rainbow zaps to every target
    for (const p of matchingPositions) {
      const tc = cellCenter(p, this.layout);
      this.beams.push({
        x1: rCenter.x,
        y1: rCenter.y,
        x2: tc.x,
        y2: tc.y,
        color: MOCHI_PALETTES[chosenColor].body,
        width: 11,
        life: 0.34,
        maxLife: 0.34,
        rainbow: true,
      });
    }

    this.popCellSet(matchingPositions, new Map(), new Set());
  }

  private triggerSpecialPairCombo(a: GridPos, b: GridPos, tA: Tile, tB: Tile): void {
    const sA = tA.special;
    const sB = tB.special;
    const center = cellCenter(b, this.layout);

    // Clear both combo origin tiles cleanly so they don't re-trigger individually
    this.grid[a.row][a.col].tile = null;
    this.grid[b.row][b.col].tile = null;
    this.hitWafer(a);
    this.hitWafer(b);
    this.addScore(500);

    const isLine = (s: SpecialType) => s === 'lineH' || s === 'lineV';
    const positions: GridPos[] = [];
    const seen = new Set<string>();
    const addPos = (r: number, c: number) => {
      if (r < 0 || r >= this.config.rows || c < 0 || c >= this.config.cols) return;
      const cell = this.grid[r][c];
      if (!cell.active) return;
      const k = posKey(r, c);
      if (seen.has(k)) return;
      seen.add(k);
      if (cell.marshmallow > 0) {
        this.hitMarshmallow({ row: r, col: c });
      } else {
        positions.push({ row: r, col: c });
      }
    };

    if (sA === 'bomb' && sB === 'bomb') {
      // 5x5 SUPERNOVA!
      audioEngine.playBomb();
      this.shakeIntensity = 16;
      this.hitstopTimer = 0.05;
      this.spawnShockwave(center.x, center.y, this.layout.cellSize * 3.1, '#FF85A1', 8);
      this.spawnText(center.x, center.y - 16, '超级爆浆5×5!! 💥', '震撼清屏！', '#FFF59D', '#FF3B7F', 1.32);
      this.setMascot('excited', '好大一声软糯暴击！！5×5直接清空啦！💥', 3);
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) addPos(b.row + dr, b.col + dc);
      }
    } else if ((isLine(sA) && sB === 'bomb') || (sA === 'bomb' && isLine(sB))) {
      // MEGA 3-ROW + 3-COL CROSS BEAM!
      audioEngine.playBomb();
      audioEngine.playRocket();
      this.shakeIntensity = 15;
      this.hitstopTimer = 0.045;
      this.spawnText(center.x, center.y - 16, '巨无霸十字激光!! 🚀💥', '3行+3列全扫光！', '#FFF59D', '#FF5286', 1.3);
      this.setMascot('excited', '三倍粗奶油激光发射！！太爽啦！！🚀', 3);

      for (let d = -1; d <= 1; d++) {
        const rr = b.row + d;
        const cc = b.col + d;
        if (rr >= 0 && rr < this.config.rows) {
          this.beams.push({
            x1: this.layout.boardX,
            y1: this.layout.boardY + (rr + 0.5) * this.layout.cellSize,
            x2: this.layout.boardX + this.layout.boardWidth,
            y2: this.layout.boardY + (rr + 0.5) * this.layout.cellSize,
            color: '#FF9BB8',
            width: this.layout.cellSize * 0.65,
            life: 0.34,
            maxLife: 0.34,
            rainbow: true,
          });
          for (let c = 0; c < this.config.cols; c++) addPos(rr, c);
        }
        if (cc >= 0 && cc < this.config.cols) {
          this.beams.push({
            x1: this.layout.boardX + (cc + 0.5) * this.layout.cellSize,
            y1: this.layout.boardY,
            x2: this.layout.boardX + (cc + 0.5) * this.layout.cellSize,
            y2: this.layout.boardY + this.layout.boardHeight,
            color: '#FFD166',
            width: this.layout.cellSize * 0.65,
            life: 0.34,
            maxLife: 0.34,
            rainbow: true,
          });
          for (let r = 0; r < this.config.rows; r++) addPos(r, cc);
        }
      }
    } else if (isLine(sA) && isLine(sB)) {
      // Cross (+) Beam!
      audioEngine.playRocket();
      this.shakeIntensity = 10;
      this.spawnText(center.x, center.y - 14, '十字奶油光束! ✨🚀', undefined, '#FFFFFF', '#FF5C93', 1.2);
      this.beams.push({
        x1: this.layout.boardX,
        y1: center.y,
        x2: this.layout.boardX + this.layout.boardWidth,
        y2: center.y,
        color: '#FF85A1',
        width: this.layout.cellSize * 0.55,
        life: 0.3,
        maxLife: 0.3,
      });
      this.beams.push({
        x1: center.x,
        y1: this.layout.boardY,
        x2: center.x,
        y2: this.layout.boardY + this.layout.boardHeight,
        color: '#6FB4FF',
        width: this.layout.cellSize * 0.55,
        life: 0.3,
        maxLife: 0.3,
      });
      for (let c = 0; c < this.config.cols; c++) addPos(b.row, c);
      for (let r = 0; r < this.config.rows; r++) addPos(r, b.col);
    } else if (sA === 'bee' && sB === 'bee') {
      // Triple Bee Squad!
      audioEngine.playBee();
      this.spawnText(center.x, center.y - 14, '三倍蜜蜂小队! 🐝×3', undefined, '#FFF59D', '#E88B00', 1.2);
      const used = new Set<string>();
      for (let i = 0; i < 3; i++) {
        this.launchHomingBee(b, tB.color, 'none', used);
      }
    } else if (sA === 'bee' || sB === 'bee') {
      // Bee + Rocket or Bee + Bomb -> Guided Super Delivery!
      const payload = sA === 'bomb' || sB === 'bomb' ? 'bomb' : 'line';
      audioEngine.playBee();
      this.spawnText(
        center.x,
        center.y - 14,
        payload === 'bomb' ? '空投炸弹蜜蜂! 🐝💥' : '空投火箭蜜蜂! 🐝🚀',
        '精准爆破目标！',
        '#FFF59D',
        '#FF6B9D',
        1.22
      );
      this.launchHomingBee(b, tB.color, payload, new Set());
    }

    if (positions.length > 0) {
      this.popCellSet(positions, new Map(), new Set());
    }
  }

  // ==================== MATCH RESOLUTION ====================

  private resolveBoardMatches(): void {
    const groups = findMatches(this.grid, this.lastSwapPositions, this.lastSwapDir);
    this.lastSwapPositions = [];
    this.lastSwapDir = undefined;

    if (groups.length === 0) {
      this.onCascadeFinished();
      return;
    }

    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);

    const allCells = new Map<string, GridPos>();
    const spawnMap = new Map<string, { special: SpecialType; color: MochiColor }>();
    const matchOriginCells: GridPos[] = [];

    for (const g of groups) {
      for (const p of g.cells) {
        allCells.set(posKey(p.row, p.col), p);
        matchOriginCells.push(p);
      }
      if (g.spawnSpecial !== 'none') {
        spawnMap.set(posKey(g.spawnPos.row, g.spawnPos.col), {
          special: g.spawnSpecial,
          color: g.color,
        });
      }
    }

    // Check adjacent marshmallows next to matched cells!
    const marshHits = new Set<string>();
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const p of matchOriginCells) {
      for (const [dr, dc] of dirs) {
        const nr = p.row + dr;
        const nc = p.col + dc;
        const adj = this.grid[nr]?.[nc];
        if (adj && adj.active && adj.marshmallow > 0) {
          marshHits.add(posKey(nr, nc));
        }
      }
    }
    for (const k of marshHits) {
      const [r, c] = k.split(',').map(Number);
      this.hitMarshmallow({ row: r, col: c });
    }

    // Pop all matched tiles (and trigger any chain specials inside!)
    const posList = Array.from(allCells.values());
    audioEngine.playPop(this.combo, posList.length);

    if (spawnMap.size > 0) {
      const firstSpecial = Array.from(spawnMap.values())[0].special;
      audioEngine.playSpecialCreate(firstSpecial);
    }

    // Combo callout text!
    if (posList.length > 0) {
      const mid = cellCenter(posList[Math.floor(posList.length / 2)], this.layout);
      if (this.combo >= 2) {
        const label = COMBO_CALLOUTS[Math.min(COMBO_CALLOUTS.length - 1, this.combo)];
        this.spawnText(
          mid.x,
          mid.y - 12,
          label,
          `${this.combo} 连消 COMBO!`,
          '#FFF8B8',
          '#FF4F8B',
          Math.min(1.45, 0.96 + this.combo * 0.1)
        );
        this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(12, 3 + this.combo * 1.8));
      } else if (spawnMap.size > 0) {
        const sp = Array.from(spawnMap.values())[0].special;
        const spName =
          sp === 'rainbow'
            ? '彩虹大福! 🌈'
            : sp === 'bomb'
              ? '爆浆炸弹! 💥'
              : sp === 'bee'
                ? '寻宝蜜蜂! 🐝'
                : '奶油火箭! 🚀';
        this.spawnText(mid.x, mid.y - 14, spName, undefined, '#FFFFFF', '#FF5E96', 1.12);
      }
    }

    // Mascot reaction
    if (this.combo >= 3) {
      this.setMascot('excited', undefined, 2.5);
    } else if (this.combo === 2 || spawnMap.size > 0) {
      this.setMascot('happy', undefined, 2.0);
    }

    this.popCellSet(posList, spawnMap, new Set());
    this.afterActionTransition();
  }

  /**
   * Pops a set of grid positions, recursively chaining any special tiles found,
   * creating new specials in `spawnMap`, cracking wafers, updating goals & Fever gauge.
   */
  private popCellSet(
    initialPositions: GridPos[],
    spawnMap: Map<string, { special: SpecialType; color: MochiColor }>,
    alreadyProcessed: Set<string>
  ): void {
    const queue: GridPos[] = [...initialPositions];
    const beeExcludes = new Set<string>();

    while (queue.length > 0) {
      const pos = queue.shift()!;
      const key = posKey(pos.row, pos.col);
      if (alreadyProcessed.has(key)) continue;
      alreadyProcessed.add(key);

      const cell = this.grid[pos.row]?.[pos.col];
      if (!cell || !cell.active) continue;

      if (cell.marshmallow > 0) {
        this.hitMarshmallow(pos);
        continue;
      }

      const tile = cell.tile;
      const center = cellCenter(pos, this.layout);

      // Crack wafer underneath
      if (cell.wafer > 0) {
        this.hitWafer(pos);
      }

      if (!tile) continue;

      const tileSpecial = tile.special;
      const tileColor = tile.color;
      const pal = MOCHI_PALETTES[tileColor];

      // Remove or replace with newly formed special
      const spawnInfo = spawnMap.get(key);
      if (spawnInfo) {
        const newSpecialTile = createTile(spawnInfo.color, pos.row, pos.col, spawnInfo.special);
        this.kickSpring(newSpecialTile, -9, 9);
        cell.tile = newSpecialTile;
      } else {
        cell.tile = null;
      }

      // Score, fever & goal tracking
      this.totalPopped++;
      const feverMult = this.feverActive ? 2 : 1;
      const pts = (55 + this.combo * 25) * feverMult;
      this.addScore(pts);
      this.addFever(2.6 + this.combo * 0.7);
      this.recordMochiPopped(tileColor, center.x, center.y);

      // Pop particles!
      this.spawnBurstParticles(center.x, center.y, pal.body, 9, tileSpecial !== 'none');

      // Nudge neighbor tiles so the board feels squishy and alive!
      this.nudgeNeighbors(pos);

      // Chain-trigger existing special tile!
      if (tileSpecial !== 'none') {
        if (tileSpecial === 'lineH') {
          audioEngine.playRocket();
          this.shakeIntensity = Math.max(this.shakeIntensity, 8);
          this.beams.push({
            x1: this.layout.boardX,
            y1: center.y,
            x2: this.layout.boardX + this.layout.boardWidth,
            y2: center.y,
            color: pal.body,
            width: this.layout.cellSize * 0.5,
            life: 0.28,
            maxLife: 0.28,
          });
          for (let c = 0; c < this.config.cols; c++) {
            queue.push({ row: pos.row, col: c });
          }
        } else if (tileSpecial === 'lineV') {
          audioEngine.playRocket();
          this.shakeIntensity = Math.max(this.shakeIntensity, 8);
          this.beams.push({
            x1: center.x,
            y1: this.layout.boardY,
            x2: center.x,
            y2: this.layout.boardY + this.layout.boardHeight,
            color: pal.body,
            width: this.layout.cellSize * 0.5,
            life: 0.28,
            maxLife: 0.28,
          });
          for (let r = 0; r < this.config.rows; r++) {
            queue.push({ row: r, col: pos.col });
          }
        } else if (tileSpecial === 'bomb') {
          audioEngine.playBomb();
          this.shakeIntensity = Math.max(this.shakeIntensity, 12);
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
          this.spawnShockwave(center.x, center.y, this.layout.cellSize * 2.1, pal.body, 6);
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = pos.row + dr;
              const nc = pos.col + dc;
              if (nr >= 0 && nr < this.config.rows && nc >= 0 && nc < this.config.cols) {
                queue.push({ row: nr, col: nc });
              }
            }
          }
        } else if (tileSpecial === 'bee') {
          audioEngine.playBee();
          // Mini '+' pop around takeoff
          const cross = [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ];
          for (const [dr, dc] of cross) {
            const nr = pos.row + dr;
            const nc = pos.col + dc;
            if (nr >= 0 && nr < this.config.rows && nc >= 0 && nc < this.config.cols) {
              queue.push({ row: nr, col: nc });
            }
          }
          this.launchHomingBee(pos, tileColor, 'none', beeExcludes);
        } else if (tileSpecial === 'rainbow') {
          audioEngine.playRainbow();
          const bestCol = getMostAbundantColor(this.grid);
          for (let r = 0; r < this.config.rows; r++) {
            for (let c = 0; c < this.config.cols; c++) {
              const tc = this.grid[r][c];
              if (tc.active && tc.tile && tc.tile.color === bestCol) {
                const destPt = cellCenter({ row: r, col: c }, this.layout);
                this.beams.push({
                  x1: center.x,
                  y1: center.y,
                  x2: destPt.x,
                  y2: destPt.y,
                  color: MOCHI_PALETTES[bestCol].body,
                  width: 9,
                  life: 0.3,
                  maxLife: 0.3,
                  rainbow: true,
                });
                queue.push({ row: r, col: c });
              }
            }
          }
        }
      }
    }

    this.emitHUD();
  }

  private launchHomingBee(
    origin: GridPos,
    color: MochiColor,
    payload: 'none' | 'line' | 'bomb',
    excludeKeys: Set<string>
  ): void {
    const neededColors = this.goals
      .filter((g) => g.kind === 'mochi' && g.current < g.target && g.color !== undefined)
      .map((g) => g.color!);

    const target = pickBeeTarget(this.grid, neededColors, excludeKeys);
    if (!target) return;
    excludeKeys.add(posKey(target.row, target.col));

    const start = cellCenter(origin, this.layout);
    const end = cellCenter(target, this.layout);
    const midX = (start.x + end.x) / 2 + (Math.random() - 0.5) * 110;
    const midY = Math.min(start.y, end.y) - 65 - Math.random() * 45;

    this.homingBees.push({
      startX: start.x,
      startY: start.y,
      ctrlX: midX,
      ctrlY: midY,
      endX: end.x,
      endY: end.y,
      t: 0,
      duration: 0.42 + Math.random() * 0.1,
      color,
      payload,
      targetCell: target,
      onArrive: () => {
        const destCenter = cellCenter(target, this.layout);
        this.spawnShockwave(destCenter.x, destCenter.y, this.layout.cellSize * 1.25, '#FFD166', 4);
        if (payload === 'bomb') {
          audioEngine.playBomb();
          this.shakeIntensity = Math.max(this.shakeIntensity, 11);
          const blast: GridPos[] = [];
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = target.row + dr;
              const nc = target.col + dc;
              if (nr >= 0 && nr < this.config.rows && nc >= 0 && nc < this.config.cols) {
                blast.push({ row: nr, col: nc });
              }
            }
          }
          this.popCellSet(blast, new Map(), new Set());
        } else if (payload === 'line') {
          audioEngine.playRocket();
          this.shakeIntensity = Math.max(this.shakeIntensity, 9);
          this.beams.push({
            x1: this.layout.boardX,
            y1: destCenter.y,
            x2: this.layout.boardX + this.layout.boardWidth,
            y2: destCenter.y,
            color: '#FFD166',
            width: this.layout.cellSize * 0.5,
            life: 0.28,
            maxLife: 0.28,
          });
          this.beams.push({
            x1: destCenter.x,
            y1: this.layout.boardY,
            x2: destCenter.x,
            y2: this.layout.boardY + this.layout.boardHeight,
            color: '#FF85A1',
            width: this.layout.cellSize * 0.5,
            life: 0.28,
            maxLife: 0.28,
          });
          const lineCells: GridPos[] = [];
          for (let c = 0; c < this.config.cols; c++) lineCells.push({ row: target.row, col: c });
          for (let r = 0; r < this.config.rows; r++) lineCells.push({ row: r, col: target.col });
          this.popCellSet(lineCells, new Map(), new Set());
        } else {
          audioEngine.playPop(Math.max(2, this.combo + 1), 3);
          this.popCellSet([target], new Map(), new Set());
        }
      },
    });
  }

  private hitWafer(pos: GridPos): void {
    const cell = this.grid[pos.row][pos.col];
    if (cell.wafer <= 0) return;
    cell.wafer = (cell.wafer - 1) as 0 | 1 | 2;
    audioEngine.playWaferCrunch();
    const center = cellCenter(pos, this.layout);
    this.addScore(120 * (this.feverActive ? 2 : 1));

    // Crisp biscuit crumbs!
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 140;
      this.particles.push({
        x: center.x + (Math.random() - 0.5) * 16,
        y: center.y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 50,
        size: 4 + Math.random() * 4.5,
        color: i % 2 === 0 ? '#F4B65E' : '#FFE099',
        alpha: 1,
        life: 0.48 + Math.random() * 0.22,
        maxLife: 0.7,
        gravity: 390,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 12,
        shape: 'crumb',
      });
    }

    for (const g of this.goals) {
      if (g.kind === 'wafer' && g.current < g.target) {
        g.current++;
      }
    }
  }

  private hitMarshmallow(pos: GridPos): void {
    const cell = this.grid[pos.row][pos.col];
    if (cell.marshmallow <= 0) return;
    cell.marshmallow = (cell.marshmallow - 1) as 0 | 1 | 2;
    audioEngine.playMarshmallowPuff();
    const center = cellCenter(pos, this.layout);
    this.addScore(150 * (this.feverActive ? 2 : 1));

    // Fluffy cloud puffs!
    for (let i = 0; i < 10; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 105;
      this.particles.push({
        x: center.x + (Math.random() - 0.5) * 14,
        y: center.y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        size: 6 + Math.random() * 7,
        color: i % 3 === 0 ? '#FFB8D2' : '#FFFFFF',
        alpha: 0.95,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 90,
        rotation: 0,
        vRot: 0,
        shape: 'puff',
      });
    }

    if (cell.marshmallow === 0) {
      for (const g of this.goals) {
        if (g.kind === 'marshmallow' && g.current < g.target) {
          g.current++;
        }
      }
    }
  }

  private recordMochiPopped(color: MochiColor, x: number, y: number): void {
    for (let i = 0; i < this.goals.length; i++) {
      const g = this.goals[i];
      if (g.kind === 'mochi' && g.color === color && g.current < g.target) {
        g.current++;
        // Spawn cute flying orb heading up toward the goal bar!
        const endX = this.cssWidth * (0.3 + i * 0.22);
        const endY = -12;
        this.flyingOrbs.push({
          startX: x,
          startY: y,
          ctrlX: x + (Math.random() - 0.5) * 90,
          ctrlY: Math.min(y - 60, this.cssHeight * 0.2),
          endX,
          endY,
          t: 0,
          duration: 0.45,
          color,
          goalIndex: i,
        });
        break;
      }
    }
  }

  private addScore(points: number): void {
    this.score += Math.round(points);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
  }

  private addFever(amount: number): void {
    if (this.feverActive) return;
    this.feverProgress = Math.min(100, this.feverProgress + amount);
    if (this.feverProgress >= 100) {
      this.activateFeverMode();
    }
  }

  private activateFeverMode(): void {
    this.feverActive = true;
    this.feverTurnsLeft = 4;
    this.feverProgress = 100;
    audioEngine.setFeverMode(true);
    audioEngine.playFever();
    this.setMascot('fever', undefined, 4);
    this.shakeIntensity = 10;

    // Gift a free Rainbow Nebula Mochi on a random regular cell!
    const candidates: Cell[] = [];
    for (const row of this.grid) {
      for (const cell of row) {
        if (cell.active && cell.marshmallow === 0 && cell.tile && cell.tile.special === 'none') {
          candidates.push(cell);
        }
      }
    }
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      if (chosen.tile) {
        chosen.tile.special = 'rainbow';
        this.kickSpring(chosen.tile, -10, 10);
        const pt = cellCenter({ row: chosen.row, col: chosen.col }, this.layout);
        this.spawnBurstParticles(pt.x, pt.y, '#FFB3D9', 20, true);
      }
    }

    this.spawnText(
      this.cssWidth / 2,
      this.cssHeight * 0.38,
      '✨ FEVER 狂热时刻! ✨',
      '得分×2 · 空降彩虹大福 🌈',
      '#FFF8A6',
      '#FF3B8D',
      1.35
    );
  }

  private afterActionTransition(): void {
    if (this.homingBees.length > 0) {
      this.phase = 'waiting_bees';
      return;
    }
    this.phase = 'resolving';
    this.phaseTimer = 0.14;
  }

  private onCascadeFinished(): void {
    // Check if level goals are all met!
    if (this.mode === 'levels' && this.areAllGoalsComplete()) {
      this.startBonusParty();
      return;
    }

    // Check out of moves
    if (this.mode === 'levels' && this.movesLeft <= 0) {
      this.status = 'lost';
      this.phase = 'ended';
      audioEngine.playLose();
      this.setMascot('worried', '差一点点就过关啦！再来一次或免费续5步吧~', 6);
      this.emitHUD();
      return;
    }

    // Warn when moves are low
    if (this.mode === 'levels' && this.movesLeft <= 4 && this.mascotMood === 'idle') {
      this.setMascot('worried', undefined, 3.5);
    }

    // Auto-shuffle if no legal moves exist
    if (!findBestHint(this.grid)) {
      audioEngine.playSpecialCreate('rainbow');
      shuffleBoardTiles(this.grid, this.config.colorCount);
      this.spawnText(
        this.cssWidth / 2,
        this.cssHeight / 2,
        '自动洗牌! 🌀',
        '新机会来啦~',
        '#FFFFFF',
        '#7C5CFF',
        1.15
      );
    }

    if (this.mode === 'zen') {
      saveProgress(0, this.score, 0);
    }

    this.phase = 'idle';
    this.emitHUD();
  }

  private areAllGoalsComplete(): boolean {
    if (this.goals.length === 0) return false;
    return this.goals.every((g) => g.current >= g.target);
  }

  private startBonusParty(): void {
    this.status = 'bonus_party';
    this.phase = 'bonus_party';
    this.setMascot('victory', '目标全部达成！！进入剩余步数烟花狂欢！🎉', 5);
    this.spawnText(
      this.cssWidth / 2,
      this.cssHeight * 0.42,
      '🎉 甜蜜大狂欢! 🎉',
      '剩余步数变烟花~',
      '#FFF59D',
      '#FF4D8D',
      1.32
    );

    // Cap animated blasts at 6 so celebration feels snappy & joyful
    if (this.movesLeft > 6) {
      const extra = this.movesLeft - 6;
      this.addScore(extra * 250);
      this.movesLeft = 6;
    }
    this.bonusBlastsLeft = this.movesLeft;
    this.bonusTimer = 0.35;
    this.emitHUD();
  }

  private finishVictory(): void {
    this.status = 'won';
    this.phase = 'ended';
    audioEngine.setFeverMode(false);
    audioEngine.playWin();
    const stars = this.getStarsEarned();
    saveProgress(this.config.id, this.score, stars);

    // Reward booster on 3-star win!
    if (stars === 3) {
      this.boosters.hammer++;
    }

    // Celebratory confetti rain!
    for (let i = 0; i < 48; i++) {
      const colors = ['#FF85A1', '#FFD166', '#72D68E', '#6FB4FF', '#B892FF', '#FFFFFF'];
      this.particles.push({
        x: Math.random() * this.cssWidth,
        y: -15 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 110,
        vy: 80 + Math.random() * 140,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        alpha: 1,
        life: 1.6 + Math.random() * 0.9,
        maxLife: 2.5,
        gravity: 95,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        shape: 'confetti',
      });
    }

    this.setMascot('victory', undefined, 10);
    this.emitHUD();
  }

  // ==================== VFX & PHYSICS HELPERS ====================

  private kickSpring(tile: Tile, vx: number, vy: number): void {
    tile.velScaleX += vx;
    tile.velScaleY += vy;
  }

  private nudgeNeighbors(pos: GridPos): void {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const n = this.grid[pos.row + dr]?.[pos.col + dc];
      if (n && n.tile) {
        this.kickSpring(n.tile, 3.2, -3.2);
      }
    }
  }

  private spawnBurstParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    includeStars: boolean
  ): void {
    const palette = [color, '#FFFFFF', '#FFF3A1', '#FFC2DC'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 70 + Math.random() * 165;
      const shapes: Particle['shape'][] = includeStars
        ? ['circle', 'star', 'heart', 'confetti']
        : ['circle', 'puff', 'star'];
      const shape = shapes[i % shapes.length];
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        size: shape === 'star' ? 6 + Math.random() * 5 : 4 + Math.random() * 5,
        color: palette[i % palette.length],
        alpha: 1,
        life: 0.4 + Math.random() * 0.32,
        maxLife: 0.72,
        gravity: 340,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 11,
        shape,
      });
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, lineWidth = 5): void {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius,
      color,
      lineWidth,
      life: 0.34,
      maxLife: 0.34,
    });
  }

  private spawnText(
    x: number,
    y: number,
    text: string,
    subText: string | undefined,
    color: string,
    strokeColor: string,
    scale = 1
  ): void {
    const clampedX = Math.max(84, Math.min(this.cssWidth - 84, x));
    const clampedY = Math.max(46, Math.min(this.cssHeight - 46, y));
    this.floatingTexts.push({
      x: clampedX,
      y: clampedY,
      text,
      subText,
      color,
      strokeColor,
      scale,
      life: 0.98,
      maxLife: 0.98,
      vy: -42,
    });
  }

  // ==================== MAIN 60FPS LOOP ====================

  private startLoop(): void {
    this.lastFrameTs = performance.now();
    const frame = (ts: number) => {
      if (this.destroyed) return;
      const rawDt = (ts - this.lastFrameTs) / 1000;
      this.lastFrameTs = ts;
      const dt = Math.min(0.1, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    // Brief crunchy hitstop freeze on massive blasts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Decay screen shake
    if (this.shakeIntensity > 0.1) {
      this.shakeIntensity *= Math.pow(0.0015, dt);
    } else {
      this.shakeIntensity = 0;
    }

    // Mascot mood auto-reset
    if (this.mascotMoodTimer > 0 && this.status === 'playing') {
      this.mascotMoodTimer -= dt;
      if (this.mascotMoodTimer <= 0 && !this.feverActive) {
        this.mascotMood = this.mode === 'levels' && this.movesLeft <= 4 ? 'worried' : 'idle';
        const pool = MASCOT_QUOTES[this.mascotMood];
        this.mascotMessage = pool[Math.floor(Math.random() * pool.length)];
        this.emitHUD();
      }
    }

    // Update spring squash-and-stretch (substepped for unconditional stability!) + blinking
    const springK = 220;
    const damping = 18;
    const springSteps = Math.max(1, Math.ceil(dt / 0.016));
    const subDt = dt / springSteps;
    for (const row of this.grid) {
      for (const cell of row) {
        const t = cell.tile;
        if (!t) continue;
        for (let s = 0; s < springSteps; s++) {
          const ax = (1 - t.scaleX) * springK - t.velScaleX * damping;
          const ay = (1 - t.scaleY) * springK - t.velScaleY * damping;
          t.velScaleX = Math.max(-12, Math.min(12, t.velScaleX + ax * subDt));
          t.velScaleY = Math.max(-12, Math.min(12, t.velScaleY + ay * subDt));
          t.scaleX = Math.max(0.78, Math.min(1.24, t.scaleX + t.velScaleX * subDt));
          t.scaleY = Math.max(0.78, Math.min(1.24, t.scaleY + t.velScaleY * subDt));
        }

        // Natural eye blink
        t.blinkTimer -= dt;
        if (t.blinkTimer <= 0) {
          t.blinkAmount = Math.min(1, t.blinkAmount + dt * 11);
          if (t.blinkTimer <= -0.15) {
            t.blinkAmount = 0;
            t.blinkTimer = 2.0 + Math.random() * 4.5;
          }
        }
      }
    }

    // Update VFX arrays
    this.updateVFX(dt);

    // Phase State Machine
    if (this.phase === 'idle') {
      this.idleTimer += dt;
      if (this.idleTimer >= 3.8 && !this.currentHint) {
        this.currentHint = findBestHint(this.grid);
      }
    } else if (this.phase === 'swapping' || this.phase === 'invalid_swap') {
      if (this.swapAnim) {
        this.swapAnim.t += dt;
        const u = Math.min(1, this.swapAnim.t / this.swapAnim.duration);
        const ease = 1 - Math.pow(1 - u, 3);
        const { a, b, tileA, tileB, returning } = this.swapAnim;

        if (!returning) {
          tileA.x = a.col + (b.col - a.col) * ease;
          tileA.y = a.row + (b.row - a.row) * ease;
          tileB.x = b.col + (a.col - b.col) * ease;
          tileB.y = b.row + (a.row - b.row) * ease;
        } else {
          tileA.x = b.col + (a.col - b.col) * ease;
          tileA.y = b.row + (a.row - b.row) * ease;
          tileB.x = a.col + (b.col - a.col) * ease;
          tileB.y = a.row + (b.row - a.row) * ease;
        }

        if (u >= 1) {
          if (this.phase === 'invalid_swap' && !returning) {
            audioEngine.playInvalid();
            this.kickSpring(tileA, 6, -5);
            this.kickSpring(tileB, 6, -5);
            this.swapAnim.t = 0;
            this.swapAnim.returning = true;
          } else if (this.phase === 'invalid_swap' && returning) {
            tileA.x = a.col;
            tileA.y = a.row;
            tileB.x = b.col;
            tileB.y = b.row;
            this.swapAnim = null;
            this.phase = 'idle';
          } else {
            const doneA = a;
            const doneB = b;
            this.swapAnim = null;
            this.completeValidSwap(doneA, doneB);
          }
        }
      }
    } else if (this.phase === 'waiting_bees') {
      if (this.homingBees.length === 0) {
        this.phase = 'resolving';
        this.phaseTimer = 0.12;
      }
    } else if (this.phase === 'resolving') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        applyGravityAndRefill(this.grid, this.config.colorCount);
        this.phase = 'falling';
      }
    } else if (this.phase === 'falling') {
      let stillMoving = false;
      const gravity = 46; // crisp snappy gravity (grid cells / s^2)

      for (let r = 0; r < this.config.rows; r++) {
        for (let c = 0; c < this.config.cols; c++) {
          const t = this.grid[r][c].tile;
          if (!t) continue;

          // Smooth horizontal settle (for diagonal marshmallow slide)
          if (Math.abs(t.x - c) > 0.01) {
            t.x += (c - t.x) * Math.min(1, dt * 16);
            stillMoving = true;
          } else {
            t.x = c;
          }

          if (t.y < r - 0.005) {
            t.vy += gravity * dt;
            t.y += t.vy * dt;
            t.expression = t.vy > 7 ? 'surprised' : 'idle';
            if (t.y >= r) {
              t.y = r;
              const impact = Math.min(10, t.vy * 0.72);
              t.vy = 0;
              t.expression = 'idle';
              this.kickSpring(t, impact, -impact * 0.9);
              audioEngine.playLand();
            } else {
              stillMoving = true;
            }
          } else {
            t.y = r;
            t.vy = 0;
            t.expression = 'idle';
          }
        }
      }

      if (!stillMoving) {
        this.resolveBoardMatches();
      }
    } else if (this.phase === 'bonus_party') {
      this.bonusTimer -= dt;
      if (this.bonusTimer <= 0) {
        if (this.bonusBlastsLeft > 0) {
          this.bonusBlastsLeft--;
          this.movesLeft = Math.max(0, this.movesLeft - 1);
          this.bonusTimer = 0.25;

          const candidates: GridPos[] = [];
          for (let r = 0; r < this.config.rows; r++) {
            for (let c = 0; c < this.config.cols; c++) {
              const cell = this.grid[r][c];
              if (cell.active && cell.tile) candidates.push({ row: r, col: c });
            }
          }
          if (candidates.length > 0) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            const tile = this.grid[pick.row][pick.col].tile!;
            tile.special = Math.random() < 0.5 ? 'bomb' : Math.random() < 0.5 ? 'lineH' : 'lineV';
            this.addScore(250);
            this.popCellSet([pick], new Map(), new Set());
            applyGravityAndRefill(this.grid, this.config.colorCount);
            // Snap tiles quickly during bonus party
            for (let r = 0; r < this.config.rows; r++) {
              for (let c = 0; c < this.config.cols; c++) {
                const t = this.grid[r][c].tile;
                if (t) {
                  t.x = c;
                  t.y = r;
                }
              }
            }
          }
          this.emitHUD();
        } else {
          this.finishVictory();
        }
      }
    }
  }

  private updateVFX(dt: number): void {
    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }

    // Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - s.life / s.maxLife;
      s.radius = s.maxRadius * (1 - Math.pow(1 - p, 3));
    }

    // Flying Orbs
    for (let i = this.flyingOrbs.length - 1; i >= 0; i--) {
      this.flyingOrbs[i].t += dt;
      if (this.flyingOrbs[i].t >= this.flyingOrbs[i].duration) {
        this.flyingOrbs.splice(i, 1);
      }
    }

    // Homing Bees
    for (let i = this.homingBees.length - 1; i >= 0; i--) {
      const b = this.homingBees[i];
      b.t += dt;
      // Leave tiny golden sparkle trail
      if (Math.random() < 0.65) {
        const u = Math.min(1, b.t / b.duration);
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const inv = 1 - ease;
        const bx = inv * inv * b.startX + 2 * inv * ease * b.ctrlX + ease * ease * b.endX;
        const by = inv * inv * b.startY + 2 * inv * ease * b.ctrlY + ease * ease * b.endY;
        this.particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          size: 3.5 + Math.random() * 2.5,
          color: '#FFF59D',
          alpha: 0.9,
          life: 0.25,
          maxLife: 0.25,
          gravity: 0,
          rotation: Math.random() * Math.PI,
          vRot: 4,
          shape: 'star',
        });
      }
      if (b.t >= b.duration && !b.arrived) {
        b.arrived = true;
        this.homingBees.splice(i, 1);
        b.onArrive?.();
      }
    }

    // Floating Texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.18, dt);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);

    ctx.save();
    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    // 1. Cozy dessert board tray, slots & wafers
    drawBoardBackdrop(ctx, this.grid, this.layout, this.elapsedTime, this.feverActive);

    // 2. Clip falling tiles gently near top of tray
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      this.layout.boardX - 24,
      this.layout.boardY - 22,
      this.layout.boardWidth + 48,
      this.layout.boardHeight + 44
    );
    ctx.clip();

    // 3. Draw marshmallows & mochi tiles
    for (let r = 0; r < this.config.rows; r++) {
      for (let c = 0; c < this.config.cols; c++) {
        const cell = this.grid[r][c];
        if (!cell.active) continue;

        if (cell.marshmallow === 1 || cell.marshmallow === 2) {
          const cx = this.layout.boardX + (c + 0.5) * this.layout.cellSize;
          const cy = this.layout.boardY + (r + 0.5) * this.layout.cellSize;
          drawMarshmallow(ctx, cx, cy, this.layout.cellSize, cell.marshmallow, this.elapsedTime);
          continue;
        }

        const tile = cell.tile;
        if (!tile) continue;

        const isSelected =
          this.selectedCell !== null &&
          this.selectedCell.row === r &&
          this.selectedCell.col === c;
        const isHinted =
          this.currentHint !== null &&
          ((this.currentHint.from.row === r && this.currentHint.from.col === c) ||
            (this.currentHint.to.row === r && this.currentHint.to.col === c));

        const cx = this.layout.boardX + (tile.x + 0.5) * this.layout.cellSize;
        const cy = this.layout.boardY + (tile.y + 0.5) * this.layout.cellSize;

        drawMochiTile(
          ctx,
          tile,
          cx,
          cy,
          this.layout.cellSize,
          this.elapsedTime,
          isSelected,
          isHinted,
          this.feverActive
        );
      }
    }

    // Hint gliding bridge dot
    if (this.currentHint && this.phase === 'idle') {
      drawHintBridge(ctx, this.currentHint, this.layout, this.elapsedTime);
    }

    ctx.restore();

    // 4. Unclipped VFX layer (beams, shockwaves, particles, flying orbs, bees, floating text)
    drawVFXLayer(
      ctx,
      this.particles,
      this.beams,
      this.shockwaves,
      this.flyingOrbs,
      this.homingBees,
      this.floatingTexts,
      this.elapsedTime
    );

    ctx.restore();
  }
}
