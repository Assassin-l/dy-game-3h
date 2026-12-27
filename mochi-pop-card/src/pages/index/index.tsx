import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Text, View } from '@tarojs/components';
import Taro, {
  useDidHide,
  useDidShow,
  useLoad,
  useShareAppMessage,
  useUnload,
} from '@tarojs/taro';
import { Button } from '@open-dy/vibecoding-sdk-taro/ui/button';
import {
  ArrowLeftRight,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  Flame,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from '@open-dy/lucide-taro';
import { CustomNavSpace } from '@/components/custom-nav-space';
import {
  BOOSTER_SPRITES,
  CLOUD_SPRITES,
  LANDING_PATISSERIE_BG,
  MOCHI_META,
  MOCHI_SPRITES,
  SPECIAL_SPRITES,
  WORDART_SPRITES,
  type MochiColor,
} from '@/constants/assets';
import {
  getLevelConfig,
  HANDCRAFTED_LEVELS,
  ZEN_LEVEL,
  type LevelConfig,
  type LevelGoal,
  type SpecialType,
} from '@/game/levels';
import {
  applyGravityAndRefill,
  buildBoard,
  cloneBoard,
  findBestHint,
  findMatches,
  getMostAbundantColor,
  isAdjacent,
  isValidSwap,
  makeTile,
  pickBeeTarget,
  posKey,
  shuffleBoard,
  type Cell,
  type GridPos,
  type HintMove,
} from '@/game/engine';
import { landingSfx } from '@/game/sfx';
import { getPointerPoint } from '@/lib/pointer';

type GameMode = 'levels' | 'zen';
type GameStatus = 'playing' | 'won' | 'lost';
type BoosterType = 'hammer' | 'rainbow' | 'shuffle';
type BurstTier = 0 | 1 | 2 | 3 | 4;

interface GoalProgress extends LevelGoal {
  current: number;
}

interface CalloutInfo {
  title: string;
  sub: string;
  tier: BurstTier;
  lucky?: boolean;
  seq: number;
}

interface SwapMotion {
  a: GridPos;
  b: GridPos | null;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  aScale: number;
  bScale: number;
  transitionMs: number;
  bounce?: boolean;
}

function computeBurstTier(popCount: number, isMegaSpecial: boolean, comboCount: number): BurstTier {
  if (popCount >= 13 || (isMegaSpecial && popCount >= 10)) return 4;
  if (popCount >= 8 || isMegaSpecial || comboCount >= 3) return 3;
  if (popCount >= 5 || comboCount >= 2) return 2;
  return 1;
}

const STORAGE_UNLOCKED_KEY = 'mochi_dy_unlocked_lvl';
const STORAGE_STARS_KEY = 'mochi_dy_stars_map';
const STORAGE_BEST_KEY = 'mochi_dy_best_map';

const COMBO_LABELS = [
  '',
  '好软糯',
  '超解压连消',
  '甜度爆表',
  '软糯暴击',
  '奇迹大连消',
  '神仙手感',
];

const SHATTER_PALETTE: Record<MochiColor, [string, string, string]> = {
  0: ['#FF6B9E', '#FFC6DC', '#E83A76'],
  1: ['#B5764C', '#F2D6B8', '#8A5230'],
  2: ['#FFD94D', '#FFF9D6', '#F2A918'],
  3: ['#4EC2FA', '#E6F7FF', '#2296E6'],
  4: ['#54D478', '#D8F8DF', '#32B058'],
  5: ['#FFAE6B', '#FFE2C4', '#EB7D34'],
};

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = Taro.getStorageSync(key);
    if (!raw) return fallback;
    return typeof raw === 'string' ? (JSON.parse(raw) as T) : (raw as T);
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown): void {
  try {
    Taro.setStorageSync(key, JSON.stringify(value));
  } catch (err) {
    console.warn('[storage] write failed', { key, err });
  }
}

function useActualTti(ready: boolean) {
  const pageRef = useRef(Taro.getCurrentInstance().page);
  const sent = useRef(false);
  const shown = useRef(true);
  const [showVersion, setShowVersion] = useState(0);

  useDidShow(() => {
    shown.current = true;
    sent.current = false;
    setShowVersion((v) => v + 1);
  });

  useDidHide(() => {
    shown.current = false;
  });

  useUnload(() => {
    pageRef.current = null;
  });

  useEffect(() => {
    const page = pageRef.current;
    if (!shown.current || !ready || sent.current || typeof page?.setData !== 'function') {
      return;
    }
    try {
      page.setData({ __lynx_timing_actual_tti: { stage: 'game_ready' } });
      sent.current = true;
    } catch {
      // Ignore observability errors
    }
  }, [showVersion, ready]);
}

export default function Index() {
  const [mode, setMode] = useState<GameMode>('levels');
  const [levelId, setLevelId] = useState<number>(1);
  const [config, setConfig] = useState<LevelConfig>(() => getLevelConfig(1));
  const [board, setBoard] = useState<Cell[][]>(() => buildBoard(getLevelConfig(1)));

  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(() => getLevelConfig(1).moves);
  const [goals, setGoals] = useState<GoalProgress[]>(() =>
    getLevelConfig(1).goals.map((g) => ({ ...g, current: 0 }))
  );
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [totalPopped, setTotalPopped] = useState(0);
  const [status, setStatus] = useState<GameStatus>('playing');

  const [feverProgress, setFeverProgress] = useState(0);
  const [feverActive, setFeverActive] = useState(false);
  const [feverTurns, setFeverTurns] = useState(0);

  const [selected, setSelected] = useState<GridPos | null>(null);
  const [swapMotion, setSwapMotion] = useState<SwapMotion | null>(null);
  const [hint, setHint] = useState<HintMove | null>(() => findBestHint(board));
  const [poppingKeys, setPoppingKeys] = useState<Set<string>>(() => new Set());
  const [isDropping, setIsDropping] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [burstTier, setBurstTier] = useState<BurstTier>(0);
  const [burstSeq, setBurstSeq] = useState(0);
  const [callout, setCallout] = useState<CalloutInfo | null>(null);

  // Compute exact pixel board metrics so all 6/7 rows & bottom boosters ALWAYS fit on every phone (no aspect-square grid collapse!)
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number; topInset: number }>(() => {
    try {
      const sys = Taro.getSystemInfoSync();
      return {
        w: sys.windowWidth || 375,
        h: sys.windowHeight || 780,
        topInset: sys.statusBarHeight || 28,
      };
    } catch {
      return { w: 375, h: 780, topInset: 28 };
    }
  });

  const boardMetrics = useMemo(() => {
    const gap = 5;
    const trayPad = 8;
    // Reserve clean vertical budget for nav + controls + signboard + HUD + tip + FEVER bar + bottom 4 boosters
    const reservedV = viewportSize.topInset + 44 + 298;
    const maxInnerW = Math.min(viewportSize.w - 28, 368) - trayPad * 2;
    const maxInnerH = Math.max(220, viewportSize.h - reservedV) - 42;
    const cellPx = Math.max(
      34,
      Math.floor(
        Math.min(
          (maxInnerW - (config.cols - 1) * gap) / config.cols,
          (maxInnerH - (config.rows - 1) * gap) / config.rows
        )
      )
    );
    const gridW = cellPx * config.cols + (config.cols - 1) * gap;
    const gridH = cellPx * config.rows + (config.rows - 1) * gap;
    return { gap, trayPad, cellPx, gridW, gridH, cellStep: cellPx + gap };
  }, [config.cols, config.rows, viewportSize.h, viewportSize.topInset, viewportSize.w]);

  const [mascotText, setMascotText] = useState(() => getLevelConfig(1).tip);
  const [mascotJumping, setMascotJumping] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);

  const [boosters, setBoosters] = useState<Record<BoosterType, number>>({
    hammer: 2,
    rainbow: 1,
    shuffle: 2,
  });
  const [activeBooster, setActiveBooster] = useState<BoosterType | null>(null);

  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  const [unlockedLevel, setUnlockedLevel] = useState<number>(() => {
    const val = readStorageJson<number>(STORAGE_UNLOCKED_KEY, 1);
    return Math.max(1, Number(val) || 1);
  });
  const [starsMap, setStarsMap] = useState<Record<number, number>>(() =>
    readStorageJson<Record<number, number>>(STORAGE_STARS_KEY, {})
  );
  const [bestMap, setBestMap] = useState<Record<number, number>>(() =>
    readStorageJson<Record<number, number>>(STORAGE_BEST_KEY, {})
  );

  // Refs for timers, real cell pixel pitch, and continuous 1:1 touch drag-swap
  const mountedRef = useRef(true);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const cellStepRef = useRef<number>(boardMetrics.cellStep);
  const touchStartRef = useRef<{
    row: number;
    col: number;
    x: number;
    y: number;
    axis: 'h' | 'v' | null;
    dir: 1 | -1 | 0;
    lastAx: number;
    lastAy: number;
    neighbor: GridPos | null;
    canSwapNeighbor: boolean;
    committed: boolean;
  } | null>(null);
  const justSwipedRef = useRef(false);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    cellStepRef.current = boardMetrics.cellStep;
  }, [boardMetrics.cellStep]);

  useEffect(() => {
    try {
      const sys = Taro.getSystemInfoSync();
      if (sys.windowWidth && sys.windowHeight) {
        setViewportSize({
          w: sys.windowWidth,
          h: sys.windowHeight,
          topInset: sys.statusBarHeight || 28,
        });
      }
    } catch {
      // Keep default viewport metrics
    }
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      clearAllTimers();
      landingSfx.stopAll();
    };
  }, [clearAllTimers]);

  useDidShow(() => {
    setPageVisible(true);
  });

  useDidHide(() => {
    setPageVisible(false);
    touchStartRef.current = null;
    setSwapMotion(null);
    setIsDropping(false);
    landingSfx.stopAll();
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  });

  useActualTti(board.length > 0);

  // Share configuration (required with enableShareAppMessage)
  useShareAppMessage(({ from }) =>
    from === 'button'
      ? {
          targetType: 2,
          title: `我在糯米团子消消乐打出了 ${score} 分，快来捏爆软糯团子！`,
          path: '/pages/index/index',
          success: () => console.log('[share] success'),
          fail: (err) => console.warn('[share] fail', err),
        }
      : {}
  );

  // Receive optional trialScore & popped count carried over from Feed Card!
  useLoad((query) => {
    const rawTrial = Number(query?.trialScore ?? 0);
    const rawPopped = Number(query?.popped ?? 0);
    if (Number.isFinite(rawTrial) && rawTrial > 0) {
      const bonus = Math.min(800, Math.round(rawTrial * 0.25));
      setScore(bonus);
      setMascotText(
        `卡面试玩拿到 ${rawTrial} 分（揉爆 ${Math.max(1, rawPopped)} 颗）！赠送 +${bonus} 开局甜蜜分~`
      );
      setMascotJumping(true);
      scheduleTimer(() => setMascotJumping(false), 1800);
    }
  });

  // Auto-hint after 4 seconds idle (paused automatically while hidden)
  useEffect(() => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    if (!pageVisible || status !== 'playing' || isAnimating || activeBooster !== null) {
      return;
    }
    hintTimerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setHint(findBestHint(board));
      }
    }, 4000);
    return () => {
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
    };
  }, [board, status, isAnimating, activeBooster, pageVisible]);

  const startStage = useCallback(
    (nextLevelId: number, nextMode: GameMode) => {
      clearAllTimers();
      const cfg = nextMode === 'zen' ? ZEN_LEVEL : getLevelConfig(nextLevelId);
      const nextBoard = buildBoard(cfg);
      setMode(nextMode);
      setLevelId(cfg.id);
      setConfig(cfg);
      setBoard(nextBoard);
      setScore(0);
      setMovesLeft(cfg.moves);
      setGoals(cfg.goals.map((g) => ({ ...g, current: 0 })));
      setCombo(0);
      setMaxCombo(0);
      setTotalPopped(0);
      setStatus('playing');
      setFeverProgress(0);
      setFeverActive(false);
      setFeverTurns(0);
      setSelected(null);
      setSwapMotion(null);
      touchStartRef.current = null;
      setHint(findBestHint(nextBoard));
      setPoppingKeys(new Set());
      setIsDropping(false);
      setBurstTier(0);
      setIsAnimating(false);
      setActiveBooster(null);
      setCallout(null);
      setMascotText(cfg.tip);
      setMascotJumping(false);
      setBoosters((prev) => ({
        hammer: Math.max(2, prev.hammer),
        rainbow: Math.max(1, prev.rainbow),
        shuffle: Math.max(2, prev.shuffle),
      }));
    },
    [clearAllTimers]
  );

  const calcStars = useCallback((sc: number, cfg: LevelConfig): number => {
    if (sc >= cfg.starScores[2]) return 3;
    if (sc >= cfg.starScores[1]) return 2;
    return 1;
  }, []);

  const persistVictory = useCallback(
    (cfg: LevelConfig, finalScore: number) => {
      const earned = calcStars(finalScore, cfg);
      setUnlockedLevel((prev) => {
        const next = Math.max(prev, cfg.id + 1);
        writeStorageJson(STORAGE_UNLOCKED_KEY, next);
        return next;
      });
      setStarsMap((prev) => {
        const next = { ...prev, [cfg.id]: Math.max(prev[cfg.id] || 0, earned) };
        writeStorageJson(STORAGE_STARS_KEY, next);
        return next;
      });
      setBestMap((prev) => {
        const next = { ...prev, [cfg.id]: Math.max(prev[cfg.id] || 0, finalScore) };
        writeStorageJson(STORAGE_BEST_KEY, next);
        return next;
      });
      if (earned === 3) {
        setBoosters((prev) => ({ ...prev, hammer: prev.hammer + 1 }));
      }
    },
    [calcStars]
  );

  const triggerShake = useCallback(
    (tier: BurstTier = 1) => {
      setBurstTier(tier);
      setBurstSeq((s) => s + 1);
      scheduleTimer(() => setBurstTier(0), tier >= 4 ? 560 : tier === 3 ? 460 : 340);
    },
    [scheduleTimer]
  );

  const showCallout = useCallback(
    (title: string, sub: string, tier: BurstTier = 1, lucky = false) => {
      setCallout({ title, sub, tier, lucky, seq: Date.now() + Math.random() });
    },
    []
  );

  /**
   * Executes pop wave + recursive special triggers + gravity + cascades smoothly!
   */
  const runResolutionChain = useCallback(
    (
      initialGrid: Cell[][],
      initialGoals: GoalProgress[],
      initialScore: number,
      initialFever: number,
      initialFeverActive: boolean,
      initialFeverTurns: number,
      remainingMoves: number,
      initialCombo: number,
      forcedPopList?: GridPos[],
      forcedSpawnMap?: Map<string, { special: SpecialType; color: MochiColor }>,
      forcedBanner?: { title: string; sub: string },
      swapPositions: GridPos[] = [],
      swapDir?: 'h' | 'v'
    ) => {
      const curGrid = cloneBoard(initialGrid);
      const curGoals = initialGoals.map((g) => ({ ...g }));
      let curScore = initialScore;
      let curFever = initialFever;
      let curFeverOn = initialFeverActive;
      let curFeverT = initialFeverTurns;
      let curMoves = remainingMoves;
      let curCombo = initialCombo;
      let curPoppedDelta = 0;

      const stepWave = (
        popPositions: GridPos[],
        spawnMap: Map<string, { special: SpecialType; color: MochiColor }>,
        banner?: { title: string; sub: string }
      ) => {
        // Expand specials recursively in a queue
        const queue: GridPos[] = [...popPositions];
        const processed = new Set<string>();
        const beeExcludes = new Set<string>();
        let hadSpecial = false;
        let luckyHits = 0;
        let waveScoreDelta = 0;

        // First damage marshmallows adjacent to regular matched cells
        const adjDirs = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ];
        const adjMarsh = new Set<string>();
        for (const p of popPositions) {
          for (const [dr, dc] of adjDirs) {
            const nr = p.row + dr;
            const nc = p.col + dc;
            const nb = curGrid[nr]?.[nc];
            if (nb && nb.active && nb.marshmallow > 0) {
              adjMarsh.add(posKey(nr, nc));
            }
          }
        }

        const popVisualKeys = new Set<string>();

        const hitWafer = (r: number, c: number) => {
          const cell = curGrid[r][c];
          if (cell.wafer <= 0) return;
          cell.wafer = (cell.wafer - 1) as 0 | 1 | 2;
          waveScoreDelta += 120 * (curFeverOn ? 2 : 1);
          for (const g of curGoals) {
            if (g.kind === 'wafer' && g.current < g.target) g.current++;
          }
        };

        const hitMarsh = (r: number, c: number) => {
          const cell = curGrid[r][c];
          if (cell.marshmallow <= 0) return;
          cell.marshmallow = (cell.marshmallow - 1) as 0 | 1 | 2;
          waveScoreDelta += 150 * (curFeverOn ? 2 : 1);
          if (cell.marshmallow === 0) {
            for (const g of curGoals) {
              if (g.kind === 'marshmallow' && g.current < g.target) g.current++;
            }
          }
        };

        for (const mk of adjMarsh) {
          const [mr, mc] = mk.split(',').map(Number);
          hitMarsh(mr, mc);
          popVisualKeys.add(mk);
        }

        while (queue.length > 0) {
          const p = queue.shift()!;
          const k = posKey(p.row, p.col);
          if (processed.has(k)) continue;
          processed.add(k);

          const cell = curGrid[p.row]?.[p.col];
          if (!cell || !cell.active) continue;
          popVisualKeys.add(k);

          if (cell.marshmallow > 0) {
            hitMarsh(p.row, p.col);
            continue;
          }

          if (cell.wafer > 0) hitWafer(p.row, p.col);
          const tile = cell.tile;
          if (!tile) continue;

          if (tile.lucky) luckyHits++;
          const sp = tile.special;
          const col = tile.color;
          const spawnInfo = spawnMap.get(k);
          if (spawnInfo) {
            cell.tile = makeTile(spawnInfo.color, spawnInfo.special, true);
          } else {
            cell.tile = null;
          }

          curPoppedDelta++;
          const mult = curFeverOn ? 2 : 1;
          waveScoreDelta += (55 + curCombo * 25) * mult;
          if (!curFeverOn) {
            curFever = Math.min(100, curFever + 3 + curCombo * 0.8);
          }

          for (const g of curGoals) {
            if (g.kind === 'mochi' && g.color === col && g.current < g.target) {
              g.current++;
              break;
            }
          }

          if (sp !== 'none') {
            hadSpecial = true;
            if (sp === 'lineH') {
              for (let c = 0; c < config.cols; c++) queue.push({ row: p.row, col: c });
            } else if (sp === 'lineV') {
              for (let r = 0; r < config.rows; r++) queue.push({ row: r, col: p.col });
            } else if (sp === 'bomb') {
              for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                  const nr = p.row + dr;
                  const nc = p.col + dc;
                  if (nr >= 0 && nr < config.rows && nc >= 0 && nc < config.cols) {
                    queue.push({ row: nr, col: nc });
                  }
                }
              }
            } else if (sp === 'bee') {
              for (const [dr, dc] of adjDirs) {
                const nr = p.row + dr;
                const nc = p.col + dc;
                if (nr >= 0 && nr < config.rows && nc >= 0 && nc < config.cols) {
                  queue.push({ row: nr, col: nc });
                }
              }
              const needed = curGoals
                .filter((g) => g.kind === 'mochi' && g.current < g.target && g.color !== undefined)
                .map((g) => g.color!);
              const target = pickBeeTarget(curGrid, needed, beeExcludes);
              if (target) {
                beeExcludes.add(posKey(target.row, target.col));
                queue.push(target);
              }
            } else if (sp === 'rainbow') {
              const bestCol = getMostAbundantColor(curGrid);
              for (let r = 0; r < config.rows; r++) {
                for (let c = 0; c < config.cols; c++) {
                  if (curGrid[r][c].tile?.color === bestCol) {
                    queue.push({ row: r, col: c });
                  }
                }
              }
            }
          }
        }

        const popCount = popVisualKeys.size;
        const tier = computeBurstTier(popCount, hadSpecial || Boolean(banner), curCombo);
        const tierBonus = tier === 4 ? 480 : tier === 3 ? 260 : tier === 2 ? 120 : 0;
        curScore += (waveScoreDelta + tierBonus) * (luckyHits > 0 ? 2 : 1);

        if (luckyHits > 0 && mode === 'levels') {
          curMoves += luckyHits;
          setMovesLeft(curMoves);
        }

        // Check FEVER trigger!
        let feverJustTriggered = false;
        if (!curFeverOn && curFever >= 100) {
          curFeverOn = true;
          curFeverT = 4;
          curFever = 100;
          feverJustTriggered = true;
          // Drop a free Rainbow Star Mochi on a random regular cell!
          const regs: Cell[] = [];
          for (const r of curGrid) {
            for (const c of r) {
              if (c.active && c.marshmallow === 0 && c.tile && c.tile.special === 'none') regs.push(c);
            }
          }
          if (regs.length > 0) {
            const pick = regs[Math.floor(Math.random() * regs.length)];
            if (pick.tile) pick.tile = makeTile(pick.tile.color, 'rainbow', true);
          }
        }

        // Play escalating SFX + multi-pulse haptics + tiered mega explosion!
        const sfxKind =
          tier >= 4 ? 'win' : tier >= 2 || hadSpecial || feverJustTriggered || luckyHits > 0 ? 'special' : 'pop';
        landingSfx.play(sfxKind, tier);
        const shatterMs = tier >= 4 ? 450 : tier === 3 ? 380 : tier === 2 ? 320 : 280;

        setBurstTier(tier);
        setBurstSeq((s) => s + 1);
        scheduleTimer(() => setBurstTier(0), shatterMs + 140);

        setPoppingKeys(popVisualKeys);
        setScore(curScore);
        setGoals(curGoals.map((g) => ({ ...g })));
        setCombo(curCombo);
        setMaxCombo((prev) => Math.max(prev, curCombo));
        setTotalPopped((prev) => prev + curPoppedDelta);
        curPoppedDelta = 0;
        setFeverProgress(Math.round(curFever));
        setFeverActive(curFeverOn);
        setFeverTurns(curFeverT);

        if (luckyHits > 0) {
          showCallout(
            `幸运金团 ×2`,
            mode === 'levels' ? `本波得分翻倍 · 免费 +${luckyHits} 步!` : '本波得分翻倍 · 欧气爆棚!',
            Math.max(tier, 3) as BurstTier,
            true
          );
          setMascotText(
            mode === 'levels'
              ? `太幸运啦！捏爆金糖团子，得分×2 还白赚 +${luckyHits} 步！`
              : '太幸运啦！捏爆金糖团子，本波得分直接翻倍~'
          );
          setMascotJumping(true);
        } else if (feverJustTriggered) {
          showCallout('FEVER 狂热时刻', '得分×2 · 空降彩虹大福', Math.max(tier, 3) as BurstTier);
          setMascotText('奶昔狂热槽满格啦！接下来 4 步得分翻倍，还空降了彩虹大福！');
          setMascotJumping(true);
        } else if (banner) {
          showCallout(
            banner.title,
            popCount >= 8 ? `${banner.sub} · 狂爆 ${popCount} 颗!` : banner.sub,
            tier
          );
          setMascotText(`${banner.title}！一口气捏爆 ${popCount} 颗，太解压啦！`);
          setMascotJumping(true);
        } else if (tier >= 4) {
          showCallout(`宇宙大爆浆 ${popCount}连!`, '全屏狂震 · 极致解压!', 4);
          setMascotText(`哇塞！！一次狂爆 ${popCount} 颗团子，整个甜品屋都在震动啦~`);
          setMascotJumping(true);
        } else if (tier === 3) {
          showCallout(
            `超级爆浆 ${popCount}颗!`,
            curCombo >= 2 ? `${curCombo} 连消大暴击` : '大爆浆特效全开!',
            3
          );
          setMascotText(`一次爆掉 ${popCount} 颗大福！漫天都是奶油礼花啦~`);
          setMascotJumping(true);
        } else if (curCombo >= 2) {
          const lbl = COMBO_LABELS[Math.min(COMBO_LABELS.length - 1, curCombo)];
          showCallout(lbl, `${curCombo} 连消 COMBO`, tier);
          setMascotText(`${curCombo} 连消大爆发！全屏都在冒粉色泡泡啦~`);
          setMascotJumping(true);
        } else if (spawnMap.size > 0) {
          const spType = Array.from(spawnMap.values())[0].special;
          const spLabel =
            spType === 'rainbow'
              ? '合成彩虹星云大福'
              : spType === 'bomb'
                ? '合成爆浆大福炸弹'
                : spType === 'bee'
                  ? '合成寻宝小蜜蜂'
                  : '合成奶油火箭';
          showCallout(spLabel, '双击或互换释放大招', Math.max(tier, 2) as BurstTier);
          setMascotText(`哇！${spLabel}啦！和任意特效互换还能触发超级清屏大招~`);
          setMascotJumping(true);
        }

        // Phase 1 (280~420ms scaled by burstTier): Shatter tiles, then Phase 2 (370ms): Gravity multi-row fall!
        scheduleTimer(() => {
          setPoppingKeys(new Set());
          applyGravityAndRefill(curGrid, config.colorCount);
          setIsDropping(true);
          setBoard(cloneBoard(curGrid));

          scheduleTimer(() => {
            // Clear transient drop flags + drop-phase gate cleanly so tiles can NEVER replay drop animations later
            setIsDropping(false);
            for (const row of curGrid) {
              for (const c of row) {
                if (c.tile) {
                  c.tile.fresh = false;
                  c.tile.dropRows = 0;
                }
              }
            }
            const nextMatches = findMatches(curGrid);
            if (nextMatches.length > 0) {
              curCombo++;
              const nextPops = new Map<string, GridPos>();
              const nextSpawns = new Map<string, { special: SpecialType; color: MochiColor }>();
              for (const g of nextMatches) {
                g.cells.forEach((p) => nextPops.set(posKey(p.row, p.col), p));
                if (g.spawnSpecial !== 'none') {
                  nextSpawns.set(posKey(g.spawnPos.row, g.spawnPos.col), {
                    special: g.spawnSpecial,
                    color: g.color,
                  });
                }
              }
              stepWave(Array.from(nextPops.values()), nextSpawns);
              return;
            }

            // Cascade ended -> sync cleaned board (zero lingering drop animations!) & check Win / Lose / Auto-shuffle!
            setBoard(cloneBoard(curGrid));
            setMascotJumping(false);

            if (mode === 'levels' && curGoals.length > 0 && curGoals.every((g) => g.current >= g.target)) {
              const bonusPts = curMoves * 250;
              const finalScore = curScore + bonusPts;
              setScore(finalScore);
              setStatus('won');
              setIsAnimating(false);
              landingSfx.play('win', 3);
              persistVictory(config, finalScore);
              setMascotText(
                bonusPts > 0
                  ? `完美过关！剩余 ${curMoves} 步转化 +${bonusPts} 烟花奖励分！`
                  : '耶！目标全部达成，你就是糯米甜品屋的消除大师！'
              );
              setMascotJumping(true);
              return;
            }

            if (mode === 'levels' && curMoves <= 0) {
              setStatus('lost');
              setIsAnimating(false);
              setMascotText('差一点点就过关啦！可以免费续 5 步继续冲刺哦~');
              return;
            }

            if (mode === 'zen') {
              setBestMap((prev) => {
                const next = { ...prev, 0: Math.max(prev[0] || 0, curScore) };
                writeStorageJson(STORAGE_BEST_KEY, next);
                return next;
              });
            }

            if (!findBestHint(curGrid)) {
              shuffleBoard(curGrid, config.colorCount);
              setBoard(cloneBoard(curGrid));
              showCallout('自动大洗牌', '新连消机会来啦', 2);
              setMascotText('没有可消组合啦，帮你施展团子大旋风重新排盘！');
            } else if (mode === 'levels' && curMoves <= 4) {
              setMascotText('步数不多啦，消掉带 ×2 的金糖团子还能免费 +1 步哦！');
            }

            setIsAnimating(false);
          }, 390);
        }, shatterMs);
      };

      if (forcedPopList && forcedPopList.length > 0) {
        stepWave(forcedPopList, forcedSpawnMap ?? new Map(), forcedBanner);
        return;
      }

      const initialMatches = findMatches(curGrid, swapPositions, swapDir);
      if (initialMatches.length === 0) {
        setIsAnimating(false);
        return;
      }

      curCombo = Math.max(1, curCombo + 1);
      const pops = new Map<string, GridPos>();
      const spawns = new Map<string, { special: SpecialType; color: MochiColor }>();
      for (const g of initialMatches) {
        g.cells.forEach((p) => pops.set(posKey(p.row, p.col), p));
        if (g.spawnSpecial !== 'none') {
          spawns.set(posKey(g.spawnPos.row, g.spawnPos.col), {
            special: g.spawnSpecial,
            color: g.color,
          });
        }
      }
      stepWave(Array.from(pops.values()), spawns);
    },
    [config, mode, persistVictory, scheduleTimer, showCallout]
  );

  /**
   * Perform valid swap or special-pair combo with seamless 1:1 continuation from dragged offset (or unified jelly spring-back!)
   */
  const executeSwap = useCallback(
    (a: GridPos, b: GridPos, fromDrag = false, dragDistPx = 0) => {
      if (status !== 'playing' || isAnimating) return;
      const cA = board[a.row]?.[a.col];
      const cB = board[b.row]?.[b.col];
      if (
        !cA ||
        !cB ||
        !cA.active ||
        !cB.active ||
        cA.marshmallow > 0 ||
        cB.marshmallow > 0 ||
        !cA.tile ||
        !cB.tile
      ) {
        setSwapMotion(null);
        return;
      }

      setSelected(null);
      setHint(null);
      setIsDropping(false);
      setIsAnimating(true);

      const step = cellStepRef.current || (config.cols <= 6 ? 54 : 47);
      const targetDx = (b.col - a.col) * step;
      const targetDy = (b.row - a.row) * step;

      if (!isValidSwap(board, a, b)) {
        landingSfx.play('pop');
        setMascotText('这两个团子换不了哦，试试能连成 3 个同色或交换特效团子~');

        // If user already visually dragged >= 52% across, spring straight back with jelly overshoot;
        // otherwise (tap-to-swap, fast flick, or short drag) bump out to 62% first so ALL invalid swaps feel unified!
        if (fromDrag && dragDistPx >= step * 0.52) {
          setSwapMotion({
            a,
            b,
            ax: 0,
            ay: 0,
            bx: 0,
            by: 0,
            aScale: 1,
            bScale: 1,
            transitionMs: 210,
            bounce: true,
          });
          scheduleTimer(() => {
            setSwapMotion(null);
            setIsAnimating(false);
          }, 225);
        } else {
          setSwapMotion({
            a,
            b,
            ax: Math.round(targetDx * 0.62),
            ay: Math.round(targetDy * 0.62),
            bx: Math.round(-targetDx * 0.62),
            by: Math.round(-targetDy * 0.62),
            aScale: 1.08,
            bScale: 0.96,
            transitionMs: 115,
          });
          scheduleTimer(() => {
            setSwapMotion({
              a,
              b,
              ax: 0,
              ay: 0,
              bx: 0,
              by: 0,
              aScale: 1,
              bScale: 1,
              transitionMs: 200,
              bounce: true,
            });
            scheduleTimer(() => {
              setSwapMotion(null);
              setIsAnimating(false);
            }, 215);
          }, 120);
        }
        return;
      }

      // Valid swap: smoothly glide from exact current dragged offset (or 0 for tap) to full ±step!
      landingSfx.play('pop');
      const finishMs = fromDrag ? 125 : 175;
      setSwapMotion({
        a,
        b,
        ax: targetDx,
        ay: targetDy,
        bx: -targetDx,
        by: -targetDy,
        aScale: 1,
        bScale: 1,
        transitionMs: finishMs,
      });

      scheduleTimer(() => {
        setSwapMotion(null);
        const nextGrid = cloneBoard(board);
        const tmp = nextGrid[a.row][a.col].tile;
        nextGrid[a.row][a.col].tile = nextGrid[b.row][b.col].tile
          ? { ...nextGrid[b.row][b.col].tile!, dropRows: 0, fresh: false }
          : null;
        nextGrid[b.row][b.col].tile = tmp ? { ...tmp, dropRows: 0, fresh: false } : null;

        const nextMoves = mode === 'levels' ? Math.max(0, movesLeft - 1) : movesLeft;
        setMovesLeft(nextMoves);

        let nextFeverOn = feverActive;
        let nextFeverT = feverTurns;
        let nextFeverP = feverProgress;
        if (nextFeverOn) {
          nextFeverT--;
          if (nextFeverT <= 0) {
            nextFeverOn = false;
            nextFeverP = 0;
          }
        }
        setFeverActive(nextFeverOn);
        setFeverTurns(nextFeverT);
        setFeverProgress(nextFeverP);
        setBoard(nextGrid);

        const tA = nextGrid[a.row][a.col].tile;
        const tB = nextGrid[b.row][b.col].tile;
        const swapDir: 'h' | 'v' = a.row === b.row ? 'h' : 'v';

        // Check Rainbow or Special+Special Mega Combos!
        if (tA && tB && (tA.special === 'rainbow' || tB.special === 'rainbow')) {
          const rainbowPos = tA.special === 'rainbow' ? a : b;
          const otherPos = tA.special === 'rainbow' ? b : a;
          const otherTile = tA.special === 'rainbow' ? tB : tA;
          const pops: GridPos[] = [rainbowPos];
          let banner = { title: '彩虹全色消除', sub: '吸光全屏同色团子' };

          if (otherTile.special === 'rainbow') {
            banner = { title: '双彩虹全屏星爆', sub: '超级无敌清屏大招' };
            for (let r = 0; r < config.rows; r++) {
              for (let c = 0; c < config.cols; c++) {
                if (nextGrid[r][c].active) pops.push({ row: r, col: c });
              }
            }
          } else {
            const targetColor =
              otherTile.special === 'none'
                ? otherTile.color
                : getMostAbundantColor(nextGrid, otherTile.color);
            const colorTargets: GridPos[] = [];
            for (let r = 0; r < config.rows; r++) {
              for (let c = 0; c < config.cols; c++) {
                const t = nextGrid[r][c].tile;
                if (t && t.special !== 'rainbow' && t.color === targetColor) {
                  colorTargets.push({ row: r, col: c });
                }
              }
            }
            if (otherTile.special === 'lineH' || otherTile.special === 'lineV') {
              banner = { title: '彩虹满屏火箭雨', sub: '同色团子全变奶油火箭' };
              colorTargets.forEach((p, idx) => {
                const cellTile = nextGrid[p.row][p.col].tile;
                if (cellTile) cellTile.special = idx % 2 === 0 ? 'lineH' : 'lineV';
              });
              pops.push(otherPos);
            } else if (otherTile.special === 'bomb') {
              banner = { title: '彩虹爆浆连环炸', sub: '同色团子全变爆浆炸弹' };
              colorTargets.forEach((p) => {
                const cellTile = nextGrid[p.row][p.col].tile;
                if (cellTile) cellTile.special = 'bomb';
              });
              pops.push(otherPos);
            } else if (otherTile.special === 'bee') {
              banner = { title: '彩虹寻宝蜂群', sub: '全屏精准爆破目标' };
              colorTargets.slice(0, 6).forEach((p) => {
                const cellTile = nextGrid[p.row][p.col].tile;
                if (cellTile) cellTile.special = 'bee';
              });
              pops.push(otherPos);
            } else {
              banner = {
                title: `彩虹消除 · ${MOCHI_META[targetColor].shortName}`,
                sub: '超级治愈清屏',
              };
            }
            pops.push(...colorTargets);
          }

          nextGrid[rainbowPos.row][rainbowPos.col].tile = null;
          runResolutionChain(
            nextGrid,
            goals,
            score + 450,
            nextFeverP,
            nextFeverOn,
            nextFeverT,
            nextMoves,
            1,
            pops,
            new Map(),
            banner
          );
          return;
        }

        if (tA && tB && tA.special !== 'none' && tB.special !== 'none') {
          const sA = tA.special;
          const sB = tB.special;
          const isLine = (s: SpecialType) => s === 'lineH' || s === 'lineV';
          const pops: GridPos[] = [];
          let banner = { title: '双特效合体大招', sub: '超级解压连环爆' };

          nextGrid[a.row][a.col].tile = null;
          nextGrid[b.row][b.col].tile = null;

          if (sA === 'bomb' && sB === 'bomb') {
            banner = { title: '超级爆浆 5×5', sub: '震撼大范围清屏' };
            for (let dr = -2; dr <= 2; dr++) {
              for (let dc = -2; dc <= 2; dc++) {
                const nr = b.row + dr;
                const nc = b.col + dc;
                if (nr >= 0 && nr < config.rows && nc >= 0 && nc < config.cols) {
                  pops.push({ row: nr, col: nc });
                }
              }
            }
          } else if ((isLine(sA) && sB === 'bomb') || (sA === 'bomb' && isLine(sB))) {
            banner = { title: '巨无霸 3×3 十字激光', sub: '3行3列奶油光束全扫光' };
            for (let d = -1; d <= 1; d++) {
              const rr = b.row + d;
              const cc = b.col + d;
              if (rr >= 0 && rr < config.rows) {
                for (let c = 0; c < config.cols; c++) pops.push({ row: rr, col: c });
              }
              if (cc >= 0 && cc < config.cols) {
                for (let r = 0; r < config.rows; r++) pops.push({ row: r, col: cc });
              }
            }
          } else if (isLine(sA) && isLine(sB)) {
            banner = { title: '十字奶油激光', sub: '整行整列瞬间清光' };
            for (let c = 0; c < config.cols; c++) pops.push({ row: b.row, col: c });
            for (let r = 0; r < config.rows; r++) pops.push({ row: r, col: b.col });
          } else {
            banner = { title: '寻宝蜜蜂合体空投', sub: '精准定位目标爆破' };
            const used = new Set<string>();
            const needed = goals
              .filter((g) => g.kind === 'mochi' && g.current < g.target && g.color !== undefined)
              .map((g) => g.color!);
            const count = sA === 'bee' && sB === 'bee' ? 3 : 1;
            for (let i = 0; i < count; i++) {
              const target = pickBeeTarget(nextGrid, needed, used);
              if (!target) continue;
              used.add(posKey(target.row, target.col));
              if (sA === 'bomb' || sB === 'bomb') {
                for (let dr = -1; dr <= 1; dr++) {
                  for (let dc = -1; dc <= 1; dc++) {
                    const nr = target.row + dr;
                    const nc = target.col + dc;
                    if (nr >= 0 && nr < config.rows && nc >= 0 && nc < config.cols) {
                      pops.push({ row: nr, col: nc });
                    }
                  }
                }
              } else if (isLine(sA) || isLine(sB)) {
                for (let c = 0; c < config.cols; c++) pops.push({ row: target.row, col: c });
                for (let r = 0; r < config.rows; r++) pops.push({ row: r, col: target.col });
              } else {
                pops.push(target);
              }
            }
          }

          runResolutionChain(
            nextGrid,
            goals,
            score + 400,
            nextFeverP,
            nextFeverOn,
            nextFeverT,
            nextMoves,
            1,
            pops,
            new Map(),
            banner
          );
          return;
        }

        runResolutionChain(
          nextGrid,
          goals,
          score,
          nextFeverP,
          nextFeverOn,
          nextFeverT,
          nextMoves,
          0,
          undefined,
          undefined,
          undefined,
          [b, a],
          swapDir
        );
      }, finishMs + 10);
    },
    [
      board,
      config.cols,
      config.rows,
      feverActive,
      feverProgress,
      feverTurns,
      goals,
      isAnimating,
      mode,
      movesLeft,
      runResolutionChain,
      scheduleTimer,
      score,
      status,
    ]
  );

  const handleCellTap = useCallback(
    (row: number, col: number) => {
      if (justSwipedRef.current) {
        justSwipedRef.current = false;
        return;
      }
      if (status !== 'playing' || isAnimating) return;
      const cell = board[row]?.[col];
      if (!cell || !cell.active) return;

      setHint(null);

      // Handle active booster click
      if (activeBooster === 'hammer') {
        if (!cell.tile && cell.marshmallow === 0 && cell.wafer === 0) return;
        setBoosters((prev) => ({ ...prev, hammer: Math.max(0, prev.hammer - 1) }));
        setActiveBooster(null);
        setIsAnimating(true);
        runResolutionChain(
          board,
          goals,
          score,
          feverProgress,
          feverActive,
          feverTurns,
          movesLeft,
          1,
          [{ row, col }],
          new Map(),
          { title: '软软木槌一击', sub: '精准敲碎目标' }
        );
        return;
      }

      if (activeBooster === 'rainbow') {
        if (!cell.tile || cell.marshmallow > 0 || cell.tile.special === 'rainbow') {
          landingSfx.play('pop');
          return;
        }
        setBoosters((prev) => ({ ...prev, rainbow: Math.max(0, prev.rainbow - 1) }));
        setActiveBooster(null);
        const next = cloneBoard(board);
        next[row][col].tile = makeTile(cell.tile.color, 'rainbow', true);
        setBoard(next);
        landingSfx.play('special');
        showCallout('彩虹大福诞生', '和任意团子交换释放大招');
        setMascotText('变身成功！现在把这颗彩虹大福和旁边团子交换吧~');
        return;
      }

      if (cell.marshmallow > 0 || !cell.tile) return;

      // Tap same special tile again -> One-Tap In-Place Detonate!
      if (selected && selected.row === row && selected.col === col) {
        if (cell.tile.special !== 'none') {
          setSelected(null);
          setIsAnimating(true);
          const nextMoves = mode === 'levels' ? Math.max(0, movesLeft - 1) : movesLeft;
          setMovesLeft(nextMoves);
          runResolutionChain(
            board,
            goals,
            score,
            feverProgress,
            feverActive,
            feverTurns,
            nextMoves,
            1,
            [{ row, col }],
            new Map(),
            { title: '原地引爆特效', sub: '爽快连消' }
          );
          return;
        }
        setSelected(null);
        return;
      }

      // Adjacent tap -> Swap!
      if (selected && isAdjacent(selected, { row, col })) {
        executeSwap(selected, { row, col });
        return;
      }

      // Select tile
      landingSfx.play('pop');
      setSelected({ row, col });
    },
    [
      activeBooster,
      board,
      executeSwap,
      feverActive,
      feverProgress,
      feverTurns,
      goals,
      isAnimating,
      mode,
      movesLeft,
      runResolutionChain,
      score,
      selected,
      showCallout,
      status,
    ]
  );

  const handleTileTouchStart = useCallback(
    (row: number, col: number, e: unknown) => {
      if (status !== 'playing' || isAnimating || activeBooster !== null) return;
      const cell = board[row]?.[col];
      if (!cell || !cell.active || cell.marshmallow > 0 || !cell.tile) return;
      const pt = getPointerPoint(e);
      if (!pt) return;
      justSwipedRef.current = false;
      touchStartRef.current = {
        row,
        col,
        x: pt.clientX,
        y: pt.clientY,
        axis: null,
        dir: 0,
        lastAx: 0,
        lastAy: 0,
        neighbor: null,
        canSwapNeighbor: false,
        committed: false,
      };
      setSwapMotion({
        a: { row, col },
        b: null,
        ax: 0,
        ay: 0,
        bx: 0,
        by: 0,
        aScale: 1.1,
        bScale: 1,
        transitionMs: 0,
      });
    },
    [activeBooster, board, isAnimating, status]
  );

  const handleGridTouchMove = useCallback(
    (e: { stopPropagation?: () => void }) => {
      e?.stopPropagation?.();
      const start = touchStartRef.current;
      if (!start || start.committed || status !== 'playing' || isAnimating || activeBooster !== null) {
        return;
      }
      const pt = getPointerPoint(e);
      if (!pt) return;
      const rawDx = pt.clientX - start.x;
      const rawDy = pt.clientY - start.y;
      const absX = Math.abs(rawDx);
      const absY = Math.abs(rawDy);
      if (Math.max(absX, absY) < 4) return;

      justSwipedRef.current = true;
      const step = cellStepRef.current || (config.cols <= 6 ? 54 : 47);

      // Dynamically pick dominant axis & direction so you can freely change direction before releasing!
      const axis: 'h' | 'v' = absX >= absY ? 'h' : 'v';
      const signed = axis === 'h' ? rawDx : rawDy;
      const dir: 1 | -1 = signed >= 0 ? 1 : -1;
      const nr = start.row + (axis === 'v' ? dir : 0);
      const nc = start.col + (axis === 'h' ? dir : 0);
      const nbCell = board[nr]?.[nc];
      const canSwap = Boolean(
        nbCell && nbCell.active && nbCell.marshmallow === 0 && nbCell.tile
      );

      start.axis = axis;
      start.dir = dir;
      start.neighbor = canSwap ? { row: nr, col: nc } : null;
      start.canSwapNeighbor = canSwap;

      const rawMag = Math.abs(signed);
      // 1:1 follow up to full cell pitch when neighbor is swappable; gentle rubber-band resistance (max 11px) against wall/marshmallow!
      const clampedMag = canSwap
        ? Math.min(step, rawMag)
        : Math.min(11, Math.round(rawMag * 0.35));

      const ax = axis === 'h' ? dir * clampedMag : 0;
      const ay = axis === 'v' ? dir * clampedMag : 0;

      const prevDragDist = Math.hypot(start.lastAx, start.lastAy);

      // Throttle tiny <2px jitter for silky 60fps MiniApp setData updates
      if (Math.abs(ax - start.lastAx) < 2 && Math.abs(ay - start.lastAy) < 2) {
        return;
      }
      start.lastAx = ax;
      start.lastAy = ay;

      // If dragged >= 82% of a full cell across into the neighbor, auto-commit immediately!
      if (canSwap && rawMag >= step * 0.82) {
        start.committed = true;
        touchStartRef.current = null;
        scheduleTimer(() => {
          justSwipedRef.current = false;
        }, 160);
        executeSwap({ row: start.row, col: start.col }, { row: nr, col: nc }, true, prevDragDist);
        return;
      }

      setSwapMotion({
        a: { row: start.row, col: start.col },
        b: canSwap ? { row: nr, col: nc } : null,
        ax,
        ay,
        bx: canSwap ? -ax : 0,
        by: canSwap ? -ay : 0,
        aScale: 1.12,
        bScale: 0.96,
        transitionMs: 0,
      });
    },
    [activeBooster, board, config.cols, executeSwap, isAnimating, scheduleTimer, status]
  );

  const handleGridTouchEnd = useCallback(
    (e: unknown) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || start.committed || status !== 'playing' || isAnimating || activeBooster !== null) {
        return;
      }
      const pt = getPointerPoint(e);
      const rawDx = pt ? pt.clientX - start.x : start.lastAx;
      const rawDy = pt ? pt.clientY - start.y : start.lastAy;
      const absX = Math.abs(rawDx);
      const absY = Math.abs(rawDy);
      const step = cellStepRef.current || (config.cols <= 6 ? 54 : 47);

      // Tiny tap (< 10px): release lift and let onClick handle tap-select cleanly
      if (Math.hypot(rawDx, rawDy) < 10) {
        justSwipedRef.current = false;
        setSwapMotion(null);
        return;
      }

      justSwipedRef.current = true;
      scheduleTimer(() => {
        justSwipedRef.current = false;
      }, 160);

      const axis: 'h' | 'v' = absX >= absY ? 'h' : 'v';
      const signed = axis === 'h' ? rawDx : rawDy;
      const dir: 1 | -1 = signed >= 0 ? 1 : -1;
      const nr = start.row + (axis === 'v' ? dir : 0);
      const nc = start.col + (axis === 'h' ? dir : 0);
      const nbCell = board[nr]?.[nc];
      const canSwap = Boolean(
        nbCell && nbCell.active && nbCell.marshmallow === 0 && nbCell.tile
      );

      // Commit swap if dragged >= 32% of a cell toward a swappable neighbor!
      if (canSwap && Math.abs(signed) >= Math.max(16, step * 0.32)) {
        const curDragDist = Math.hypot(start.lastAx, start.lastAy);
        executeSwap({ row: start.row, col: start.col }, { row: nr, col: nc }, true, curDragDist);
        return;
      }

      // Otherwise smoothly spring BOTH tiles back to original positions!
      setSwapMotion({
        a: { row: start.row, col: start.col },
        b: start.neighbor,
        ax: 0,
        ay: 0,
        bx: 0,
        by: 0,
        aScale: 1,
        bScale: 1,
        transitionMs: 185,
        bounce: true,
      });
      scheduleTimer(() => {
        setSwapMotion(null);
      }, 190);
    },
    [activeBooster, board, config.cols, executeSwap, isAnimating, scheduleTimer, status]
  );

  const handleGridTouchCancel = useCallback(() => {
    touchStartRef.current = null;
    setSwapMotion(null);
  }, []);

  const handleToggleBooster = useCallback(
    (type: BoosterType) => {
      if (status !== 'playing' || isAnimating) return;
      if (boosters[type] <= 0) {
        setMascotText('这个小道具用完啦，三星过关会自动奖励哦~');
        return;
      }
      if (type === 'shuffle') {
        setBoosters((prev) => ({ ...prev, shuffle: Math.max(0, prev.shuffle - 1) }));
        setActiveBooster(null);
        setSelected(null);
        const next = cloneBoard(board);
        shuffleBoard(next, config.colorCount);
        setBoard(next);
        landingSfx.play('special');
        triggerShake();
        showCallout('团子大旋风', '焕然一新重新开消');
        setMascotText('呼啦啦~ 团子们都换好新队形啦！');
        return;
      }
      setSelected(null);
      setActiveBooster((prev) => {
        const next = prev === type ? null : type;
        if (next === 'hammer') setMascotText('点击棋盘上任意团子、威化或棉花糖，一锤敲碎！');
        if (next === 'rainbow') setMascotText('点击任意普通团子，立刻把它变成彩虹星云大福！');
        return next;
      });
    },
    [board, boosters, config.colorCount, isAnimating, showCallout, status, triggerShake]
  );

  const handleReviveMoves = useCallback(() => {
    setMovesLeft((prev) => prev + 5);
    setStatus('playing');
    landingSfx.play('special');
    showCallout('甜蜜续杯 +5 步', '继续冲关拿三星');
    setMascotText('免费续了 5 步，趁手感火热一口气过关吧！');
    setMascotJumping(true);
    scheduleTimer(() => setMascotJumping(false), 1500);
  }, [scheduleTimer, showCallout]);

  const toggleSfx = useCallback(() => {
    setSfxOn((prev) => {
      const next = !prev;
      landingSfx.setEnabled(next);
      if (next) landingSfx.play('pop');
      return next;
    });
  }, []);

  const scorePct = useMemo(() => {
    const maxStar = config.starScores[2] || 4000;
    return Math.min(100, Math.round((score / maxStar) * 100));
  }, [config.starScores, score]);

  const starsEarned = useMemo(() => calcStars(score, config), [calcStars, config, score]);

  return (
    <View
      className={`mochi-font-rounded relative flex h-screen w-full flex-col justify-between overflow-hidden ${
        feverActive ? 'mochi-page-fever-bg' : 'mochi-page-bg'
      }`}
    >
      {/* Full-Screen Sunlit Japanese Wagashi Patisserie Bakery Backdrop */}
      <Image
        src={LANDING_PATISSERIE_BG}
        mode="aspectFill"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      />

      {/* Top Section: Safe Area + Compact Open Controls + OPEN Sunlit Patisserie Showcase + Frosted Bakery Counter */}
      <View className="relative z-10 flex flex-col">
        <CustomNavSpace />

        {/* Slim Open Top Control Strip */}
        <View className="flex flex-row items-center justify-between gap-2 px-3 pb-1">
          <View
            className="mochi-pill-grad flex flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-3 py-1"
            onClick={() => setShowLevelPicker(true)}
          >
            {mode === 'zen' ? (
              <Text className="mochi-text-on-candy text-sm text-white">无尽解压工坊</Text>
            ) : (
              <>
                <View className="rounded-full bg-white/25 px-2 py-0.5">
                  <Text className="mochi-text-on-candy text-xs text-amber-100">
                    {`第 ${levelId} 关`}
                  </Text>
                </View>
                <Text className="mochi-text-on-candy truncate text-sm text-white">
                  {config.title}
                </Text>
                <ChevronDown size={15} color="#fff7d6" strokeWidth={2.8} />
              </>
            )}
          </View>

          <View className="flex flex-row items-center rounded-full border-2 border-white bg-pink-100/85 p-0.5 shadow-sm">
            <View
              className={`rounded-full px-2.5 py-0.5 ${mode === 'levels' ? 'bg-white shadow-sm' : ''}`}
              onClick={() => startStage(Math.max(1, levelId || 1), 'levels')}
            >
              <Text
                className={`mochi-font-candy text-xs ${
                  mode === 'levels' ? 'text-rose-500' : 'text-rose-900/65'
                }`}
              >
                闯关
              </Text>
            </View>
            <View
              className={`rounded-full px-2.5 py-0.5 ${mode === 'zen' ? 'bg-white shadow-sm' : ''}`}
              onClick={() => startStage(0, 'zen')}
            >
              <Text
                className={`mochi-font-candy text-xs ${
                  mode === 'zen' ? 'text-rose-500' : 'text-rose-900/65'
                }`}
              >
                解压
              </Text>
            </View>
          </View>

          <View className="flex flex-row items-center gap-1.5">
            <View
              className="mochi-candy-icon-btn flex h-8 w-8 items-center justify-center rounded-full"
              onClick={toggleSfx}
            >
              {sfxOn ? (
                <Volume2 size={15} color="#e12d70" strokeWidth={2.4} />
              ) : (
                <VolumeX size={15} color="#a88492" strokeWidth={2.4} />
              )}
            </View>
            <View
              className="mochi-candy-icon-btn flex h-8 w-8 items-center justify-center rounded-full"
              onClick={() => setShowGuide(true)}
            >
              <BookOpen size={15} color="#e12d70" strokeWidth={2.4} />
            </View>
          </View>
        </View>

        {/* OPEN Sunlit Patisserie Showcase Window — compact adaptive height so bottom boosters NEVER clip */}
        <View
          className={`flex w-full flex-col items-center justify-end pb-0.5 ${
            viewportSize.h < 760 ? 'h-14' : 'h-16'
          }`}
        >
          <Image
            src={WORDART_SPRITES.shop}
            mode="aspectFit"
            className={viewportSize.h < 760 ? 'h-12 w-44' : 'h-13 w-48'}
            ariaLabel="糯米甜品屋"
          />
        </View>

        {/* Single Translucent Frosted Bakery Counter HUD */}
        <View className="mx-3">
          <View
            className={`mochi-hud-counter flex flex-row items-center rounded-3xl py-1.5 ${
              mode === 'levels' && goals.length >= 3 ? 'gap-1.5 px-2' : 'gap-2 px-2.5'
            }`}
          >
            {/* Unframed 3D Mascot Cat (switches to cheering happy pose on combo/win!) */}
            <View
              className={`-my-1 flex shrink-0 items-center justify-center ${
                mode === 'levels' && goals.length >= 3 ? 'h-10 w-10' : 'h-13 w-13'
              } ${mascotJumping ? 'mochi-mascot-jump' : 'mochi-mascot-float'}`}
            >
              <Image
                src={
                  mascotJumping || status === 'won'
                    ? SPECIAL_SPRITES.mascotHappy
                    : SPECIAL_SPRITES.mascot
                }
                mode="aspectFit"
                className="h-full w-full"
              />
            </View>

            {/* Direct Goals (frosted candy outlined numbers, zero nested boxes) */}
            <View
              className={`flex shrink-0 flex-row items-center border-r border-pink-200/80 ${
                mode === 'levels' && goals.length >= 3 ? 'gap-1 pr-1.5' : 'gap-1.5 pr-2'
              }`}
            >
              {mode === 'levels' ? (
                goals.map((g, idx) => {
                  const remain = Math.max(0, g.target - g.current);
                  const done = remain === 0;
                  const denseGoals = goals.length >= 3;
                  return (
                    <View
                      key={`${g.kind}-${idx}`}
                      className={`flex flex-row items-center ${denseGoals ? 'gap-0.5' : 'gap-1'}`}
                    >
                      {g.kind === 'mochi' && g.color !== undefined ? (
                        <Image
                          src={MOCHI_SPRITES[g.color]}
                          mode="aspectFit"
                          className={`shrink-0 ${denseGoals ? 'h-6 w-6' : 'h-8 w-8'}`}
                        />
                      ) : g.kind === 'wafer' ? (
                        <View
                          className={`mochi-slot-wafer-2 flex shrink-0 items-center justify-center rounded-lg ${
                            denseGoals ? 'h-6 w-6' : 'h-7 w-7'
                          }`}
                        >
                          <Text className="mochi-font-candy text-xs text-amber-950">脆</Text>
                        </View>
                      ) : (
                        <Image
                          src={CLOUD_SPRITES.single}
                          mode="aspectFit"
                          className={`shrink-0 ${denseGoals ? 'h-6 w-6' : 'h-8 w-8'}`}
                        />
                      )}
                      {done ? (
                        <Check size={denseGoals ? 14 : 16} color="#16a34a" strokeWidth={3} />
                      ) : (
                        <Text
                          className={`mochi-num-candy ${denseGoals ? 'text-sm' : 'text-lg'}`}
                        >{`${remain}`}</Text>
                      )}
                    </View>
                  );
                })
              ) : (
                <View className="flex flex-row items-center gap-2">
                  <View className="flex flex-col items-center">
                    <Text className="text-xs font-bold text-rose-800/75">已消</Text>
                    <Text className="mochi-num-candy text-sm">{`${totalPopped}`}</Text>
                  </View>
                  <View className="flex flex-col items-center">
                    <Text className="text-xs font-bold text-rose-800/75">连消</Text>
                    <Text className="mochi-num-candy text-sm">{`${maxCombo}×`}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Center: Big 3D Frosted Candy Score & Star Bar */}
            <View className="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-0.5">
              <View className="flex flex-row items-center gap-1">
                <Text
                  className={`mochi-score-display ${
                    mode === 'levels' && goals.length >= 3
                      ? 'text-xl leading-5'
                      : 'text-2xl leading-6'
                  }`}
                >
                  {score.toLocaleString()}
                </Text>
                {combo >= 2 ? (
                  <View className="mochi-pill-grad rounded-full px-1.5 py-0.5">
                    <Text className="mochi-text-on-candy text-xs text-white">
                      {`${combo}×`}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View className="relative h-2 w-full overflow-hidden rounded-full border border-white bg-pink-100">
                <View
                  className="mochi-star-fill h-full rounded-full transition-all"
                  style={{ width: `${scorePct}%` }}
                />
              </View>
              <View className="flex w-full flex-row justify-around">
                {[0, 1, 2].map((i) => {
                  const lit = score >= config.starScores[i];
                  return (
                    <Star
                      key={i}
                      size={12}
                      color={lit ? '#f59e0b' : '#dfbfcb'}
                      filled={lit}
                      strokeWidth={2.2}
                    />
                  );
                })}
              </View>
            </View>

            {/* Right: 3D Candy Moves Counter */}
            <View
              className={`flex shrink-0 flex-col items-center justify-center rounded-2xl py-1 ${
                mode === 'levels' && goals.length >= 3 ? 'min-w-11 px-2' : 'min-w-12 px-2.5'
              } ${mode === 'levels' && movesLeft <= 4 ? 'mochi-moves-low' : 'mochi-moves-candy'}`}
            >
              <Text className="mochi-text-on-candy text-xs leading-3 text-amber-100">
                {mode === 'zen' ? '无限' : '步数'}
              </Text>
              <Text className="mochi-text-on-candy text-xl leading-6 text-white">
                {mode === 'zen' ? '∞' : `${movesLeft}`}
              </Text>
            </View>
          </View>

          {/* Bare whisper tip text directly on open canvas (NO extra white box!) */}
          <View className="mt-1 flex flex-row items-center justify-center gap-1 px-2">
            <Sparkles size={12} color="#e83f7e" strokeWidth={2.5} className="shrink-0" />
            <Text className="mochi-label-emboss truncate text-xs font-bold text-rose-900">
              {mascotText}
            </Text>
          </View>
        </View>
      </View>

      {/* Main Playable 3D Recessed Strawberry-Cream Baking Tray (with integrated FEVER Crown Rim!) */}
      <View className="relative z-10 flex flex-1 items-center justify-center px-3 py-1">
        {activeBooster ? (
          <View className="absolute top-0 z-20 flex flex-row items-center gap-2 rounded-full border-2 border-white bg-rose-950 px-3 py-1 shadow-md">
            <Text className="text-xs font-bold text-amber-200">
              {activeBooster === 'hammer'
                ? '点击棋盘上任意团子或障碍物敲碎它'
                : '点击任意普通团子变身彩虹星云大福'}
            </Text>
            <View
              className="rounded-full bg-rose-500 px-2 py-0.5"
              onClick={() => setActiveBooster(null)}
            >
              <Text className="text-xs font-bold text-white">取消</Text>
            </View>
          </View>
        ) : null}

        <View
          className={`relative flex flex-col rounded-3xl ${
            feverActive ? 'mochi-board-tray-fever' : 'mochi-board-tray'
          }`}
          style={{
            padding: `${boardMetrics.trayPad}px`,
            width: `${boardMetrics.gridW + boardMetrics.trayPad * 2 + 6}px`,
          }}
        >
          {/* Lightweight 4-Tier Mega Burst Overlay (GPU-safe layer count: flash + shockwave + 6 confetti, zero tray shake!) */}
          {burstTier >= 2 ? (
            <View
              key={`mega-${burstSeq}`}
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-3xl"
            >
              <View
                className={`absolute inset-0 ${
                  burstTier === 4
                    ? 'mochi-mega-flash-4'
                    : burstTier === 3
                      ? 'mochi-mega-flash-3'
                      : 'mochi-mega-flash-2'
                }`}
              />
              {burstTier >= 3 ? <View className="mochi-mega-wave" /> : null}
              {burstTier >= 3 ? (
                <>
                  <View className="mochi-confetti mcf-1" />
                  <View className="mochi-confetti mcf-2" />
                  <View className="mochi-confetti mcf-3" />
                  <View className="mochi-confetti mcf-4" />
                </>
              ) : null}
              {burstTier >= 4 ? (
                <>
                  <View className="mochi-confetti mochi-confetti-dot mcf-5" />
                  <View className="mochi-confetti mochi-confetti-dot mcf-6" />
                </>
              ) : null}
            </View>
          ) : null}
          {/* Integrated FEVER Crown Rim nested inside the top of the Baking Tray (High-Contrast Stroke-Free Crisp Text!) */}
          <View
            className={`mb-2 flex flex-row items-center gap-2 rounded-full px-2.5 py-1 ${
              feverActive
                ? 'mochi-fever-active-bar'
                : 'border border-white/80 bg-white/85'
            }`}
          >
            <Flame size={14} color={feverActive ? '#ffe878' : '#ff4588'} strokeWidth={2.6} />
            <Text
              className={`shrink-0 text-xs ${
                feverActive
                  ? 'mochi-fever-active-text'
                  : 'mochi-font-rounded font-extrabold text-rose-800'
              }`}
            >
              {feverActive ? 'FEVER 得分×2' : '草莓奶昔狂热槽'}
            </Text>
            <View
              className={`h-2.5 flex-1 overflow-hidden rounded-full border ${
                feverActive
                  ? 'border-amber-200/80 bg-rose-950/35'
                  : 'border-white bg-pink-200/80'
              }`}
            >
              <View
                className={`h-full rounded-full transition-all ${
                  feverActive ? 'mochi-fever-gold-fill' : 'mochi-fever-bar-bg'
                }`}
                style={{ width: `${feverActive ? Math.max(25, Math.round((feverTurns / 4) * 100)) : feverProgress}%` }}
              />
            </View>
            {feverActive ? (
              <View className="mochi-fever-active-pill shrink-0 rounded-full px-2 py-0.5">
                <Text className="mochi-fever-active-pill-text text-xs leading-none">
                  {`剩 ${feverTurns} 步`}
                </Text>
              </View>
            ) : (
              <Text className="mochi-font-rounded shrink-0 text-xs font-black text-rose-600">
                {`${feverProgress}%`}
              </Text>
            )}
          </View>

          {/* Floating Puffy Candy Combo Callout (scales dramatically with burstTier!) */}
          {callout ? (
            <View
              key={callout.seq}
              className={`pointer-events-none absolute top-9 left-1/2 z-30 flex flex-row items-center gap-2 rounded-2xl px-3.5 py-1 shadow-lg ${
                callout.tier >= 4 || callout.lucky
                  ? 'mochi-callout-mega mochi-callout-mega-grad'
                  : callout.tier === 3
                    ? 'mochi-callout-big mochi-pill-grad'
                    : 'mochi-callout-pop mochi-pill-grad'
              }`}
            >
              <Image
                src={WORDART_SPRITES.burst}
                mode="aspectFit"
                className={callout.tier >= 4 ? 'h-11 w-11 shrink-0' : 'h-9 w-9 shrink-0'}
              />
              <View className="flex flex-col">
                <Text
                  className={`mochi-text-on-candy whitespace-nowrap font-black text-amber-100 ${
                    callout.tier >= 4 ? 'text-base' : 'text-sm'
                  }`}
                >
                  {callout.title}
                </Text>
                <Text className="mochi-fever-active-text whitespace-nowrap text-xs">
                  {callout.sub}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Two-Layer Explicit Pixel-Sized Flex Board: Layer 1 static slot molds + Layer 2 transparent floating tiles (ZERO occlusion during 2-tile swap!) */}
          <View
            id="mochi-grid"
            catchMove
            className="relative touch-none"
            style={{
              width: `${boardMetrics.gridW}px`,
              height: `${boardMetrics.gridH}px`,
            }}
            onTouchMove={handleGridTouchMove}
            onTouchEnd={handleGridTouchEnd}
            onTouchCancel={handleGridTouchCancel}
          >
            {/* Layer 1: Static Recessed Pastry-Mold Slot Backgrounds (always underneath moving tiles!) */}
            <View
              className="pointer-events-none absolute inset-0 z-0 flex flex-col justify-between"
              style={{
                width: `${boardMetrics.gridW}px`,
                height: `${boardMetrics.gridH}px`,
              }}
            >
              {board.map((rowArr, r) => (
                <View
                  key={`slot-row-${r}`}
                  className="flex flex-row justify-between"
                  style={{
                    width: `${boardMetrics.gridW}px`,
                    height: `${boardMetrics.cellPx}px`,
                  }}
                >
                  {rowArr.map((cell, c) => {
                    const key = posKey(r, c);
                    if (!cell.active) {
                      return (
                        <View
                          key={`slot-empty-${key}`}
                          style={{
                            width: `${boardMetrics.cellPx}px`,
                            height: `${boardMetrics.cellPx}px`,
                          }}
                        />
                      );
                    }
                    const isSel = selected?.row === r && selected?.col === c;
                    const isMotionA =
                      swapMotion !== null && swapMotion.a.row === r && swapMotion.a.col === c;
                    const isHinted =
                      hint !== null &&
                      ((hint.from.row === r && hint.from.col === c) ||
                        (hint.to.row === r && hint.to.col === c));
                    const slotBg =
                      cell.wafer === 2
                        ? 'mochi-slot-wafer-2'
                        : cell.wafer === 1
                          ? 'mochi-slot-wafer-1'
                          : (r + c) % 2 === 0
                            ? 'mochi-slot-recess'
                            : 'mochi-slot-recess-alt';

                    return (
                      <View
                        key={`slot-${key}`}
                        className={`shrink-0 rounded-xl ${slotBg} ${
                          isSel || isMotionA
                            ? 'mochi-slot-selected'
                            : isHinted
                              ? 'mochi-slot-hint'
                              : ''
                        }`}
                        style={{
                          width: `${boardMetrics.cellPx}px`,
                          height: `${boardMetrics.cellPx}px`,
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Layer 2: Transparent Interactive Tile Layer (BOTH swapping tiles float smoothly face-to-face above all 49 slot molds!) */}
            <View
              className="relative z-10 flex flex-col justify-between"
              style={{
                width: `${boardMetrics.gridW}px`,
                height: `${boardMetrics.gridH}px`,
              }}
            >
              {board.map((rowArr, r) => (
                <View
                  key={`row-${r}`}
                  className="flex flex-row justify-between"
                  style={{
                    width: `${boardMetrics.gridW}px`,
                    height: `${boardMetrics.cellPx}px`,
                  }}
                >
                  {rowArr.map((cell, c) => {
                    const key = posKey(r, c);
                    if (!cell.active) {
                      return (
                        <View
                          key={`empty-${key}`}
                          style={{
                            width: `${boardMetrics.cellPx}px`,
                            height: `${boardMetrics.cellPx}px`,
                          }}
                        />
                      );
                    }

                    const isSel = selected?.row === r && selected?.col === c;
                    const isHinted =
                      hint !== null &&
                      ((hint.from.row === r && hint.from.col === c) ||
                        (hint.to.row === r && hint.to.col === c));
                    const isPopping = poppingKeys.has(key);
                    const tile = cell.tile;
                    const dropDist =
                      isDropping && tile?.fresh && tile?.dropRows
                        ? Math.min(6, Math.max(1, tile.dropRows))
                        : 0;
                    const isMotionA =
                      swapMotion !== null && swapMotion.a.row === r && swapMotion.a.col === c;
                    const isMotionB =
                      swapMotion !== null &&
                      swapMotion.b !== null &&
                      swapMotion.b.row === r &&
                      swapMotion.b.col === c;
                    const easeCurve = swapMotion?.bounce
                      ? 'cubic-bezier(0.3, 1.18, 0.42, 1)'
                      : 'cubic-bezier(0.22, 0.86, 0.34, 1)';
                    const motionStyle = isMotionA
                      ? {
                          transform: `translate3d(${swapMotion.ax}px, ${swapMotion.ay}px, 0) scale(${swapMotion.aScale})`,
                          transition:
                            swapMotion.transitionMs > 0
                              ? `transform ${swapMotion.transitionMs}ms ${easeCurve}`
                              : 'none',
                        }
                      : isMotionB
                        ? {
                            transform: `translate3d(${swapMotion.bx}px, ${swapMotion.by}px, 0) scale(${swapMotion.bScale})`,
                            transition:
                              swapMotion.transitionMs > 0
                                ? `transform ${swapMotion.transitionMs}ms ${easeCurve}`
                                : 'none',
                          }
                        : undefined;
                    const shardPalette =
                      tile?.special === 'rainbow'
                        ? ['#FF629F', '#FFD24C', '#6BD4FF']
                        : tile
                          ? SHATTER_PALETTE[tile.color]
                          : ['#FF8AB6', '#FFF0F5', '#FFC1D6'];

                    const heavyPop = poppingKeys.size > 8;

                    return (
                      <View
                        key={key}
                        className={`relative flex shrink-0 items-center justify-center rounded-xl p-0.5 ${
                          isMotionA ? 'z-30' : isMotionB ? 'z-20' : ''
                        }`}
                        style={{
                          width: `${boardMetrics.cellPx}px`,
                          height: `${boardMetrics.cellPx}px`,
                        }}
                        onClick={() => handleCellTap(r, c)}
                        onTouchStart={(e) => handleTileTouchStart(r, c, e)}
                      >
                      {cell.marshmallow > 0 ? (
                        <View
                          className={`relative flex h-full w-full items-center justify-center rounded-xl ${
                            isPopping
                              ? burstTier >= 3
                                ? 'mochi-anim-shatter-mega'
                                : 'mochi-anim-shatter'
                              : ''
                          }`}
                        >
                          <Image
                            src={cell.marshmallow === 2 ? CLOUD_SPRITES.double : CLOUD_SPRITES.single}
                            mode="aspectFit"
                            className="h-full w-full"
                          />
                          {cell.marshmallow === 2 ? (
                            <View className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-pink-500 shadow-sm">
                              <Text className="mochi-font-candy text-xs leading-none text-white">2</Text>
                            </View>
                          ) : null}
                        </View>
                      ) : tile ? (
                        <View
                          key={`tile-${tile.id}`}
                          className={`relative flex h-full w-full items-center justify-center rounded-lg ${
                            isMotionA || isMotionB
                              ? ''
                              : isPopping
                                ? burstTier >= 3
                                  ? 'mochi-anim-shatter-mega'
                                  : 'mochi-anim-shatter'
                                : isSel
                                  ? 'mochi-anim-selected'
                                  : isHinted
                                    ? 'mochi-anim-hint'
                                    : tile.special === 'rainbow'
                                      ? 'mochi-anim-rainbow'
                                      : dropDist > 0
                                        ? `mochi-drop-${dropDist}`
                                        : ''
                          } ${
                            tile.special === 'bomb'
                              ? 'rounded-full bg-amber-200/75'
                              : tile.special === 'rainbow'
                                ? 'mochi-rainbow-halo rounded-full'
                                : tile.lucky
                                  ? 'mochi-slot-lucky'
                                  : ''
                          }`}
                          style={motionStyle}
                        >
                          <Image
                            src={
                              tile.special === 'rainbow'
                                ? SPECIAL_SPRITES.rainbow
                                : MOCHI_SPRITES[tile.color]
                            }
                            mode="aspectFit"
                            className="h-full w-full"
                          />

                          {/* Golden Lucky Mochi Badge (x2 Score & +1 Move!) */}
                          {tile.lucky && tile.special === 'none' ? (
                            <View className="mochi-lucky-badge">
                              <Text className="mochi-lucky-badge-txt text-xs leading-none">×2</Text>
                            </View>
                          ) : null}

                          {/* Special Power-up Indicators */}
                          {tile.special === 'lineH' ? (
                            <View className="absolute right-0 bottom-0 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-rose-500">
                              <ArrowLeftRight size={10} color="#ffffff" strokeWidth={2.8} />
                            </View>
                          ) : null}

                          {tile.special === 'lineV' ? (
                            <View className="absolute right-0 bottom-0 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-sky-500">
                              <ArrowUpDown size={10} color="#ffffff" strokeWidth={2.8} />
                            </View>
                          ) : null}

                          {tile.special === 'bomb' ? (
                            <View className="absolute right-0 bottom-0 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-amber-500">
                              <Zap size={10} color="#ffffff" strokeWidth={2.8} />
                            </View>
                          ) : null}

                          {tile.special === 'bee' ? (
                            <View className="absolute right-0 bottom-0 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-emerald-500">
                              <Compass size={10} color="#ffffff" strokeWidth={2.8} />
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      {/* GPU-Safe Shatter Splash Ring + Lightweight Flying Fragments */}
                      {isPopping ? (
                        <>
                          <View
                            className={burstTier >= 3 ? 'mochi-shatter-ring-mega' : 'mochi-shatter-ring'}
                            style={{ borderColor: burstTier >= 3 ? '#ffd54a' : shardPalette[0] }}
                          />
                          <View
                            className={`mochi-shard mochi-shard-1 ${burstTier >= 3 ? 'mochi-shard-big' : ''}`}
                            style={{ backgroundColor: shardPalette[0] }}
                          />
                          <View
                            className={`mochi-shard mochi-shard-2 ${burstTier >= 3 ? 'mochi-shard-big' : ''}`}
                            style={{ backgroundColor: shardPalette[2] }}
                          />
                          {!heavyPop ? (
                            <>
                              <View
                                className={`mochi-shard mochi-shard-3 ${burstTier >= 3 ? 'mochi-shard-big' : ''}`}
                                style={{ backgroundColor: shardPalette[1] }}
                              />
                              <View
                                className={`mochi-shard mochi-shard-4 ${burstTier >= 3 ? 'mochi-shard-big' : ''}`}
                                style={{ backgroundColor: shardPalette[0] }}
                              />
                            </>
                          ) : null}
                        </>
                      ) : null}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>

      {/* Bottom 3D Soft-Clay Pastel Candy Booster Keycaps (matching 3D art style, in-game actions) */}
      <View className="relative z-10 grid grid-cols-4 gap-2 px-3 pt-1 pb-4">
        <View
          className={`relative flex flex-col items-center justify-center rounded-2xl py-1.5 ${
            activeBooster === 'hammer' ? 'mochi-keycap-active' : 'mochi-keycap-pink'
          }`}
          onClick={() => handleToggleBooster('hammer')}
        >
          <Image src={BOOSTER_SPRITES.hammer} mode="aspectFit" className="h-9 w-9" />
          <Text className="mochi-label-candy mt-0.5 text-xs text-rose-800">软软锤</Text>
          <View className="absolute -top-1.5 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-rose-500 px-1 shadow-sm">
            <Text className="mochi-font-candy text-xs text-white">{`${boosters.hammer}`}</Text>
          </View>
        </View>

        <View
          className={`relative flex flex-col items-center justify-center rounded-2xl py-1.5 ${
            activeBooster === 'rainbow' ? 'mochi-keycap-active' : 'mochi-keycap-purple'
          }`}
          onClick={() => handleToggleBooster('rainbow')}
        >
          <Image src={BOOSTER_SPRITES.rainbow} mode="aspectFit" className="h-9 w-9" />
          <Text className="mochi-label-candy mt-0.5 text-xs text-purple-800">彩虹棒</Text>
          <View className="absolute -top-1.5 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-purple-500 px-1 shadow-sm">
            <Text className="mochi-font-candy text-xs text-white">{`${boosters.rainbow}`}</Text>
          </View>
        </View>

        <View
          className="mochi-keycap-sky relative flex flex-col items-center justify-center rounded-2xl py-1.5"
          onClick={() => handleToggleBooster('shuffle')}
        >
          <Image src={BOOSTER_SPRITES.shuffle} mode="aspectFit" className="h-9 w-9" />
          <Text className="mochi-label-candy mt-0.5 text-xs text-sky-800">大旋风</Text>
          <View className="absolute -top-1.5 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-sky-500 px-1 shadow-sm">
            <Text className="mochi-font-candy text-xs text-white">{`${boosters.shuffle}`}</Text>
          </View>
        </View>

        <View
          className="mochi-keycap-honey flex flex-col items-center justify-center rounded-2xl py-1.5"
          onClick={() => startStage(levelId, mode)}
        >
          <Image src={BOOSTER_SPRITES.reset} mode="aspectFit" className="h-9 w-9" />
          <Text className="mochi-label-candy mt-0.5 text-xs text-amber-800">重来</Text>
        </View>
      </View>

      {/* Victory Modal */}
      {status === 'won' ? (
        <View
          className="fixed inset-0 z-40 flex items-center justify-center bg-rose-950/50 px-5"
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
        >
          <View className="flex w-full max-w-sm flex-col items-center gap-3 rounded-3xl border-2 border-pink-200 bg-white p-5 shadow-2xl">
            <View className="mochi-pill-grad flex flex-row items-center gap-1.5 rounded-full px-4 py-1.5">
              <Trophy size={16} color="#ffffff" strokeWidth={2.4} />
              <Text className="text-sm font-black text-white">软糯大通关</Text>
            </View>

            <Image
              src={SPECIAL_SPRITES.mascot}
              mode="aspectFit"
              className="mochi-mascot-jump h-16 w-16"
            />

            <View className="flex flex-row items-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  size={34}
                  color={n <= starsEarned ? '#f59e0b' : '#e5d4db'}
                  filled={n <= starsEarned}
                  strokeWidth={2}
                />
              ))}
            </View>

            <Text className="block text-base font-black text-rose-950">
              {`第 ${levelId} 关 · ${config.title}`}
            </Text>

            <View className="grid w-full grid-cols-3 gap-2">
              <View className="flex flex-col items-center rounded-2xl border border-pink-100 bg-pink-50/80 py-2">
                <Text className="text-xs text-rose-700/80">本关得分</Text>
                <Text className="text-base font-black text-rose-600">{score.toLocaleString()}</Text>
              </View>
              <View className="flex flex-col items-center rounded-2xl border border-pink-100 bg-pink-50/80 py-2">
                <Text className="text-xs text-rose-700/80">最高连消</Text>
                <Text className="text-base font-black text-rose-600">{`${maxCombo}×`}</Text>
              </View>
              <View className="flex flex-col items-center rounded-2xl border border-pink-100 bg-pink-50/80 py-2">
                <Text className="text-xs text-rose-700/80">历史最高</Text>
                <Text className="text-base font-black text-rose-600">
                  {Math.max(score, bestMap[levelId] || 0).toLocaleString()}
                </Text>
              </View>
            </View>

            {starsEarned === 3 ? (
              <View className="rounded-full bg-amber-100 px-3 py-1">
                <Text className="text-xs font-bold text-amber-800">三星奖励：软软锤 +1</Text>
              </View>
            ) : null}

            <View className="grid w-full grid-cols-2 gap-2.5 pt-1">
              <Button
                variant="outline"
                className="rounded-2xl border-pink-300 text-rose-700"
                onClick={() => startStage(levelId, 'levels')}
              >
                <Text className="text-sm font-bold text-rose-700">再刷高分</Text>
              </Button>
              <Button
                className="mochi-pill-grad rounded-2xl text-white"
                onClick={() => startStage(levelId + 1, 'levels')}
              >
                <Text className="text-sm font-black text-white">下一关</Text>
              </Button>
            </View>
          </View>
        </View>
      ) : null}

      {/* Out of Moves Modal */}
      {status === 'lost' ? (
        <View
          className="fixed inset-0 z-40 flex items-center justify-center bg-rose-950/50 px-5"
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
        >
          <View className="flex w-full max-w-sm flex-col items-center gap-3 rounded-3xl border-2 border-pink-200 bg-white p-5 shadow-2xl">
            <View className="mochi-purple-grad rounded-full px-4 py-1.5">
              <Text className="text-sm font-black text-white">差一点点就成功啦</Text>
            </View>
            <Image src={SPECIAL_SPRITES.mascot} mode="aspectFit" className="h-16 w-16" />
            <Text className="block text-center text-sm font-semibold text-rose-900">
              小团子们还在等你呢，立即免费续 5 步继续冲刺三星！
            </Text>
            <View className="grid w-full grid-cols-2 gap-2.5 pt-1">
              <Button
                variant="outline"
                className="rounded-2xl border-pink-300"
                onClick={() => startStage(levelId, 'levels')}
              >
                <Text className="text-sm font-bold text-rose-700">重新挑战</Text>
              </Button>
              <Button
                className="mochi-pill-grad rounded-2xl"
                onClick={handleReviveMoves}
              >
                <Text className="text-sm font-black text-white">免费续 +5 步</Text>
              </Button>
            </View>
          </View>
        </View>
      ) : null}

      {/* Level Picker Sheet */}
      {showLevelPicker ? (
        <View
          className="fixed inset-0 z-40 flex items-center justify-center bg-rose-950/50 px-5"
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
          onClick={() => setShowLevelPicker(false)}
        >
          <View
            className="flex w-full max-w-sm flex-col gap-3 rounded-3xl border-2 border-pink-200 bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex flex-row items-center justify-between">
              <View className="flex flex-row items-center gap-1.5">
                <Sparkles size={18} color="#e23d78" strokeWidth={2.4} />
                <Text className="text-base font-black text-rose-950">选择甜品关卡</Text>
              </View>
              <View
                className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-100"
                onClick={() => setShowLevelPicker(false)}
              >
                <X size={15} color="#b54d75" strokeWidth={2.5} />
              </View>
            </View>

            <View className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
              {HANDCRAFTED_LEVELS.map((lvl) => {
                const earned = starsMap[lvl.id] || 0;
                const isCur = mode === 'levels' && levelId === lvl.id;
                return (
                  <View
                    key={lvl.id}
                    className={`flex flex-col items-center gap-0.5 rounded-2xl border-2 py-2 ${
                      isCur ? 'border-rose-500 bg-rose-50' : 'border-pink-200 bg-white'
                    }`}
                    onClick={() => {
                      setShowLevelPicker(false);
                      startStage(lvl.id, 'levels');
                    }}
                  >
                    <Text className="text-base font-black text-rose-500">{`${lvl.id}`}</Text>
                    <Text className="text-xs font-bold text-rose-900">{lvl.title}</Text>
                    <View className="flex flex-row gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          size={10}
                          color={n <= earned ? '#f59e0b' : '#e5d4db'}
                          filled={n <= earned}
                        />
                      ))}
                    </View>
                  </View>
                );
              })}
              <View
                className="flex flex-col items-center gap-0.5 rounded-2xl border-2 border-purple-300 bg-purple-50 py-2"
                onClick={() => {
                  setShowLevelPicker(false);
                  startStage(Math.max(16, unlockedLevel), 'levels');
                }}
              >
                <Text className="text-base font-black text-purple-600">
                  {`#${Math.max(16, unlockedLevel)}`}
                </Text>
                <Text className="text-xs font-bold text-purple-900">无尽关卡</Text>
                <Sparkles size={12} color="#9333ea" />
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {/* Special Combo Guide Sheet */}
      {showGuide ? (
        <View
          className="fixed inset-0 z-40 flex items-center justify-center bg-rose-950/50 px-5"
          style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
          onClick={() => setShowGuide(false)}
        >
          <View
            className="flex w-full max-w-sm flex-col gap-2.5 rounded-3xl border-2 border-pink-200 bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <View className="flex flex-row items-center justify-between">
              <View className="flex flex-row items-center gap-1.5">
                <Sparkles size={18} color="#e23d78" strokeWidth={2.4} />
                <Text className="text-base font-black text-rose-950">软糯特效合成图鉴</Text>
              </View>
              <View
                className="flex h-7 w-7 items-center justify-center rounded-full bg-pink-100"
                onClick={() => setShowGuide(false)}
              >
                <X size={15} color="#b54d75" strokeWidth={2.5} />
              </View>
            </View>

            <View className="flex flex-col gap-2">
              <View className="flex flex-row items-center gap-2.5 rounded-2xl border border-pink-100 bg-pink-50/70 p-2.5">
                <View className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500">
                  <ArrowLeftRight size={16} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="block text-xs font-black text-rose-950">4 连消 · 奶油火箭</Text>
                  <Text className="block text-xs text-rose-800/80">整行或整列奶油激光全扫光</Text>
                </View>
              </View>

              <View className="flex flex-row items-center gap-2.5 rounded-2xl border border-pink-100 bg-pink-50/70 p-2.5">
                <View className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500">
                  <Compass size={16} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="block text-xs font-black text-rose-950">
                    2×2 田字消 · 寻宝小蜜蜂
                  </Text>
                  <Text className="block text-xs text-rose-800/80">精准飞向威化/棉花糖/目标团子</Text>
                </View>
              </View>

              <View className="flex flex-row items-center gap-2.5 rounded-2xl border border-pink-100 bg-pink-50/70 p-2.5">
                <View className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500">
                  <Zap size={16} color="#ffffff" />
                </View>
                <View className="flex-1">
                  <Text className="block text-xs font-black text-rose-950">
                    L / T 型消 · 爆浆炸弹
                  </Text>
                  <Text className="block text-xs text-rose-800/80">3×3 强力爆浆大爆炸</Text>
                </View>
              </View>

              <View className="flex flex-row items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-2.5">
                <View className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-white bg-amber-400 shadow-sm">
                  <Text className="mochi-font-candy text-xs text-amber-950">×2</Text>
                </View>
                <View className="flex-1">
                  <Text className="block text-xs font-black text-amber-950">
                    幸运金糖团子 · 得分×2 & 免费+1步
                  </Text>
                  <Text className="block text-xs text-amber-800/85">
                    消掉带金标团子触发双倍加步；一次爆越多特效越夸张！
                  </Text>
                </View>
              </View>

              <View className="flex flex-row items-center gap-2.5 rounded-2xl border border-pink-100 bg-pink-50/70 p-2.5">
                <Image
                  src={SPECIAL_SPRITES.rainbow}
                  mode="aspectFit"
                  className="h-8 w-8 shrink-0"
                />
                <View className="flex-1">
                  <Text className="block text-xs font-black text-rose-950">
                    5 连消 · 彩虹星云大福
                  </Text>
                  <Text className="block text-xs text-rose-800/80">
                    与任意团子交换吸光全屏同色，双特效互换触发满屏大招！
                  </Text>
                </View>
              </View>
            </View>

            <Button
              className="mochi-pill-grad mt-1 w-full rounded-2xl"
              onClick={() => setShowGuide(false)}
            >
              <Text className="text-sm font-black text-white">学会啦，开始解压</Text>
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );
}
