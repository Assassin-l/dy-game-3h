import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Text, View } from '@tarojs/components';
import Taro, { useCardTaro, useDidHide, useDidShow, useLoad, useReady, useUnload } from '@tarojs/taro';
import { navigateToMiniProgram } from '@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard';
import {
  CARD_SFX,
  CLOUD_SPRITES,
  MOCHI_NAMES,
  MOCHI_SPRITES,
  SPECIAL_SPRITES,
  WORDART_SPRITES,
  type MochiId,
} from '@/constants/assets';
import {
  extractOpenCardLoadData,
  resolveCardData,
  type CardData,
  type OpenCardLoadData,
} from '@/services/card-data';
import './index.css';

const GRID_SIZE = 5;

type CardSpecial = 'none' | 'lineH' | 'lineV' | 'bomb' | 'rainbow';
type StageStatus = 'playing' | 'won' | 'lost';
type BurstTier = 0 | 1 | 2 | 3 | 4;

interface GridPos {
  row: number;
  col: number;
}

interface CardCell {
  id: number;
  color: MochiId;
  special: CardSpecial;
  lucky: boolean; // Golden Lucky Mochi: x2 wave score + free +1 move!
  cloud: 0 | 1 | 2; // 0 = normal mochi, 1 = 云棉, 2 = 双棉 obstacle!
  dropRows: number;
}

interface TrialStageGoal {
  kind: 'color' | 'cloud' | 'score';
  color?: MochiId;
  target: number;
}

interface TrialGoalState extends TrialStageGoal {
  current: number;
}

interface TrialStageConfig {
  id: number;
  title: string;
  moves: number;
  goals: TrialStageGoal[];
  colors: MochiId[][];
  clouds?: Array<Array<0 | 1 | 2>>;
  specials?: Array<{ row: number; col: number; special: CardSpecial }>;
  luckyPos: GridPos;
  hintTip: string;
}

interface SwapVisual {
  a: GridPos;
  b: GridPos;
  invalid: boolean;
}

interface SelectorQueryLike {
  select(selector: string): { boundingClientRect(): unknown };
  exec(cb: (res: unknown[]) => void): void;
}

interface BoundingRectLike {
  width?: number;
  height?: number;
}

interface AudioContextLike {
  src: string;
  obeyMuteSwitch: boolean;
  play(): void;
  stop(): void;
  destroy(): void;
  onError?(cb: (err: unknown) => void): void;
}

const SHARD_COLORS: Record<MochiId, [string, string, string]> = {
  0: ['#FF6B9E', '#FFC6DC', '#E83A76'],
  1: ['#B5764C', '#F2D6B8', '#8A5230'],
  2: ['#FFD94D', '#FFF9D6', '#F2A918'],
  3: ['#4EC2FA', '#E6F7FF', '#2296E6'],
  4: ['#54D478', '#D8F8DF', '#32B058'],
  5: ['#FFAE6B', '#FFE2C4', '#EB7D34'],
};

const CLOUD_SHARDS: [string, string, string] = ['#FFB3D1', '#FFFFFF', '#F472B6'];

const TRIAL_STAGES: TrialStageConfig[] = [
  {
    id: 1,
    title: '双味热身',
    moves: 10,
    goals: [
      { kind: 'color', color: 0, target: 10 },
      { kind: 'color', color: 1, target: 10 },
    ],
    // Zero pre-matches; swap (1,2)<->(1,3) crafts L-Bomb, swap (1,2)<->(2,2) crafts 4-Rocket!
    colors: [
      [1, 2, 0, 3, 1],
      [0, 0, 3, 0, 2],
      [2, 1, 0, 1, 4],
      [4, 3, 1, 2, 0],
      [1, 4, 2, 3, 4],
    ],
    luckyPos: { row: 0, col: 4 },
    hintTip: '交换手合火箭或炸弹，完成双味点单！',
  },
  {
    id: 2,
    title: '云棉初遇',
    moves: 11,
    goals: [
      { kind: 'cloud', target: 4 },
      { kind: 'color', color: 3, target: 10 },
    ],
    clouds: [
      [0, 0, 0, 0, 0],
      [0, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
      [0, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
    ],
    colors: [
      [3, 1, 3, 2, 4],
      [2, 0, 3, 0, 3],
      [3, 3, 1, 3, 2],
      [4, 0, 2, 0, 1],
      [1, 3, 4, 2, 3],
    ],
    luckyPos: { row: 0, col: 4 },
    hintTip: '在蓬松云棉旁消除，敲碎4块云棉！',
  },
  {
    id: 3,
    title: '双棉迷阵',
    moves: 12,
    goals: [
      { kind: 'cloud', target: 6 },
      { kind: 'color', color: 2, target: 12 },
    ],
    clouds: [
      [0, 0, 1, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 2, 0, 2, 0],
      [0, 0, 0, 0, 0],
      [0, 1, 1, 1, 0],
    ],
    colors: [
      [2, 1, 0, 4, 2],
      [4, 2, 3, 2, 1],
      [1, 0, 2, 0, 4],
      [2, 4, 2, 3, 2],
      [3, 0, 0, 0, 1],
    ],
    luckyPos: { row: 0, col: 4 },
    hintTip: '草莓双棉要敲2次，合火箭一举穿破！',
  },
  {
    id: 4,
    title: '刺猬包围',
    moves: 12,
    goals: [
      { kind: 'cloud', target: 6 },
      { kind: 'color', color: 4, target: 14 },
    ],
    clouds: [
      [0, 0, 1, 0, 0],
      [0, 2, 0, 2, 0],
      [0, 0, 0, 0, 0],
      [0, 2, 0, 2, 0],
      [0, 0, 1, 0, 0],
    ],
    colors: [
      [4, 3, 0, 4, 2],
      [4, 0, 4, 0, 4],
      [1, 4, 3, 4, 1],
      [2, 0, 1, 0, 3],
      [3, 4, 0, 2, 4],
    ],
    luckyPos: { row: 4, col: 4 },
    hintTip: '四座双棉封路，破开中路集齐小刺猬！',
  },
  {
    id: 5,
    title: '双招突围',
    moves: 13,
    goals: [
      { kind: 'cloud', target: 8 },
      { kind: 'score', target: 7500 },
    ],
    clouds: [
      [0, 0, 0, 0, 0],
      [1, 2, 0, 2, 1],
      [0, 0, 0, 0, 0],
      [1, 2, 0, 2, 1],
      [0, 0, 0, 0, 0],
    ],
    colors: [
      [2, 2, 1, 2, 4],
      [0, 0, 2, 0, 0],
      [0, 4, 3, 4, 1],
      [0, 0, 3, 0, 0],
      [4, 3, 1, 3, 3],
    ],
    specials: [{ row: 2, col: 2, special: 'bomb' }],
    luckyPos: { row: 2, col: 0 },
    hintTip: '上下合火箭联动中路炸弹，轰平8块云棉墙！',
  },
  {
    id: 6,
    title: '甜品大师',
    moves: 14,
    goals: [
      { kind: 'cloud', target: 10 },
      { kind: 'score', target: 10500 },
    ],
    clouds: [
      [0, 0, 0, 0, 0],
      [1, 2, 2, 2, 1],
      [0, 0, 0, 0, 0],
      [1, 2, 2, 2, 1],
      [0, 0, 0, 0, 0],
    ],
    colors: [
      [0, 0, 4, 0, 1],
      [0, 0, 0, 0, 0],
      [3, 4, 3, 3, 2],
      [0, 0, 0, 0, 0],
      [1, 2, 1, 1, 4],
    ],
    specials: [{ row: 2, col: 2, special: 'lineH' }],
    luckyPos: { row: 0, col: 4 },
    hintTip: '终极试玩大师关！双墙10块云棉冲10500分！',
  },
];

let tileSeq = 1;

function posKey(r: number, c: number): string {
  return `${r},${c}`;
}

function isAdjacentPos(a: GridPos, b: GridPos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

function cloneCardBoard(board: CardCell[][]): CardCell[][] {
  return board.map((rowArr) => rowArr.map((cell) => ({ ...cell })));
}

function buildStageBoard(stage: TrialStageConfig): CardCell[][] {
  const spMap = new Map<string, CardSpecial>();
  (stage.specials ?? []).forEach((s) => spMap.set(posKey(s.row, s.col), s.special));

  return stage.colors.map((rowArr, r) =>
    rowArr.map((color, c) => {
      const cloudVal = stage.clouds?.[r]?.[c] ?? 0;
      return {
        id: tileSeq++,
        color,
        special: cloudVal > 0 ? 'none' : (spMap.get(posKey(r, c)) ?? 'none'),
        lucky: cloudVal === 0 && stage.luckyPos.row === r && stage.luckyPos.col === c,
        cloud: cloudVal,
        dropRows: 0,
      };
    })
  );
}

function makeInitialGoals(stage: TrialStageConfig): TrialGoalState[] {
  return stage.goals.map((g) => ({ ...g, current: 0 }));
}

interface CardMatchResult {
  keys: Set<string>;
  maxRun: number;
  spawnSpecial: CardSpecial;
  spawnPos?: GridPos;
}

function findCardMatches(board: CardCell[][], preferPos?: GridPos): CardMatchResult {
  const hKeys = new Set<string>();
  const vKeys = new Set<string>();
  const allKeys = new Set<string>();
  let maxH = 0;
  let maxV = 0;

  for (let r = 0; r < GRID_SIZE; r++) {
    let c = 0;
    while (c < GRID_SIZE) {
      const startCell = board[r][c];
      if (startCell.cloud > 0 || startCell.special === 'rainbow') {
        c++;
        continue;
      }
      let end = c + 1;
      while (
        end < GRID_SIZE &&
        board[r][end].cloud === 0 &&
        board[r][end].special !== 'rainbow' &&
        board[r][end].color === startCell.color
      ) {
        end++;
      }
      const len = end - c;
      if (len >= 3) {
        maxH = Math.max(maxH, len);
        for (let k = c; k < end; k++) {
          const pk = posKey(r, k);
          hKeys.add(pk);
          allKeys.add(pk);
        }
      }
      c = end;
    }
  }

  for (let c = 0; c < GRID_SIZE; c++) {
    let r = 0;
    while (r < GRID_SIZE) {
      const startCell = board[r][c];
      if (startCell.cloud > 0 || startCell.special === 'rainbow') {
        r++;
        continue;
      }
      let end = r + 1;
      while (
        end < GRID_SIZE &&
        board[end][c].cloud === 0 &&
        board[end][c].special !== 'rainbow' &&
        board[end][c].color === startCell.color
      ) {
        end++;
      }
      const len = end - r;
      if (len >= 3) {
        maxV = Math.max(maxV, len);
        for (let k = r; k < end; k++) {
          const pk = posKey(k, c);
          vKeys.add(pk);
          allKeys.add(pk);
        }
      }
      r = end;
    }
  }

  let hasCross = false;
  let crossPos: GridPos | undefined;
  hKeys.forEach((k) => {
    if (vKeys.has(k)) {
      hasCross = true;
      const [rr, cc] = k.split(',').map(Number);
      crossPos = { row: rr, col: cc };
    }
  });

  const maxRun = Math.max(maxH, maxV);
  let spawnSpecial: CardSpecial = 'none';
  if (maxRun >= 5) spawnSpecial = 'rainbow';
  else if (hasCross) spawnSpecial = 'bomb';
  else if (maxH === 4) spawnSpecial = 'lineH';
  else if (maxV === 4) spawnSpecial = 'lineV';

  let spawnPos: GridPos | undefined;
  if (spawnSpecial !== 'none') {
    if (preferPos && allKeys.has(posKey(preferPos.row, preferPos.col))) {
      spawnPos = preferPos;
    } else if (crossPos) {
      spawnPos = crossPos;
    } else {
      const firstKey = Array.from(allKeys)[Math.floor(allKeys.size / 2)];
      if (firstKey) {
        const [rr, cc] = firstKey.split(',').map(Number);
        spawnPos = { row: rr, col: cc };
      }
    }
  }

  return { keys: allKeys, maxRun, spawnSpecial, spawnPos };
}

function isValidCardSwap(board: CardCell[][], a: GridPos, b: GridPos): boolean {
  if (!isAdjacentPos(a, b)) return false;
  const cA = board[a.row]?.[a.col];
  const cB = board[b.row]?.[b.col];
  if (!cA || !cB || cA.cloud > 0 || cB.cloud > 0) return false;
  if (cA.special === 'rainbow' || cB.special === 'rainbow') return true;
  if (cA.special !== 'none' && cB.special !== 'none') return true;

  const test = cloneCardBoard(board);
  const tmp = test[a.row][a.col];
  test[a.row][a.col] = test[b.row][b.col];
  test[b.row][b.col] = tmp;
  return findCardMatches(test).keys.size > 0;
}

function findCardHintPair(board: CardCell[][]): [GridPos, GridPos] | null {
  let bestPair: [GridPos, GridPos] | null = null;
  let bestScore = 0;

  const evalPair = (a: GridPos, b: GridPos) => {
    const cA = board[a.row][a.col];
    const cB = board[b.row][b.col];
    if (cA.cloud > 0 || cB.cloud > 0) return;

    let priority = 0;
    if (cA.special !== 'none' && cB.special !== 'none') priority = 100;
    else if (cA.special === 'rainbow' || cB.special === 'rainbow') priority = 85;
    else {
      const test = cloneCardBoard(board);
      const tmp = test[a.row][a.col];
      test[a.row][a.col] = test[b.row][b.col];
      test[b.row][b.col] = tmp;
      const m = findCardMatches(test);
      if (m.keys.size === 0) return;
      if (m.spawnSpecial === 'rainbow') priority = 70;
      else if (m.spawnSpecial === 'bomb') priority = 55;
      else if (m.spawnSpecial === 'lineH' || m.spawnSpecial === 'lineV') priority = 45;
      else priority = 15 + m.keys.size;
    }

    if (priority > bestScore) {
      bestScore = priority;
      bestPair = [a, b];
    }
  };

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (c + 1 < GRID_SIZE) evalPair({ row: r, col: c }, { row: r, col: c + 1 });
      if (r + 1 < GRID_SIZE) evalPair({ row: r, col: c }, { row: r + 1, col: c });
    }
  }
  return bestPair;
}

function randomCardColor(): MochiId {
  return Math.floor(Math.random() * 5) as MochiId;
}

function expandCardSpecials(
  board: CardCell[][],
  initialSet: Set<string>,
  allowAdjCloudDamage: boolean
): { popSet: Set<string>; cloudHitKeys: Set<string>; hitSpecial: boolean } {
  const queue: GridPos[] = Array.from(initialSet).map((k) => {
    const [r, c] = k.split(',').map(Number);
    return { row: r, col: c };
  });
  const popSet = new Set<string>();
  const cloudHitKeys = new Set<string>();
  let hitSpecial = false;

  // Adjacent cloud damage from regular matches
  if (allowAdjCloudDamage) {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    initialSet.forEach((k) => {
      const [rr, cc] = k.split(',').map(Number);
      for (const [dr, dc] of dirs) {
        const nr = rr + dr;
        const nc = cc + dc;
        const nb = board[nr]?.[nc];
        if (nb && nb.cloud > 0) {
          cloudHitKeys.add(posKey(nr, nc));
        }
      }
    });
  }

  while (queue.length > 0) {
    const p = queue.shift()!;
    const k = posKey(p.row, p.col);
    if (popSet.has(k)) continue;
    const cell = board[p.row]?.[p.col];
    if (!cell) continue;

    if (cell.cloud > 0) {
      cloudHitKeys.add(k);
      continue;
    }

    popSet.add(k);

    if (cell.special === 'lineH') {
      hitSpecial = true;
      for (let c = 0; c < GRID_SIZE; c++) queue.push({ row: p.row, col: c });
    } else if (cell.special === 'lineV') {
      hitSpecial = true;
      for (let r = 0; r < GRID_SIZE; r++) queue.push({ row: r, col: p.col });
    } else if (cell.special === 'bomb') {
      hitSpecial = true;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = p.row + dr;
          const nc = p.col + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            queue.push({ row: nr, col: nc });
          }
        }
      }
    } else if (cell.special === 'rainbow') {
      hitSpecial = true;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = p.row + dr;
          const nc = p.col + dc;
          if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
            queue.push({ row: nr, col: nc });
          }
        }
      }
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (board[r][c].cloud === 0 && board[r][c].color === cell.color) {
            queue.push({ row: r, col: c });
          }
        }
      }
    }
  }

  return { popSet, cloudHitKeys, hitSpecial };
}

/**
 * Anchored-cloud gravity & diagonal slide refill so tiles flow naturally under cloud obstacles!
 */
function applyCardGravityAndRefill(
  board: CardCell[][],
  popSet: Set<string>,
  cloudHitKeys: Set<string>,
  spawnSpecial: CardSpecial = 'none',
  spawnAt?: GridPos
): CardCell[][] {
  const originRowById = new Map<number, number>();
  const working: Array<Array<CardCell | null>> = Array.from({ length: GRID_SIZE }, () =>
    new Array<CardCell | null>(GRID_SIZE).fill(null)
  );
  const clouds: Array<Array<0 | 1 | 2>> = Array.from({ length: GRID_SIZE }, () =>
    new Array<0 | 1 | 2>(GRID_SIZE).fill(0)
  );

  let hasLuckySurvivor = false;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const k = posKey(r, c);
      const cell = board[r][c];
      if (cell.cloud > 0) {
        const nextCloud = cloudHitKeys.has(k) ? ((cell.cloud - 1) as 0 | 1 | 2) : cell.cloud;
        clouds[r][c] = nextCloud;
        if (nextCloud > 0) {
          working[r][c] = { ...cell, cloud: nextCloud, dropRows: 0 };
        }
        continue;
      }

      if (popSet.has(k)) {
        if (spawnSpecial !== 'none' && spawnAt && spawnAt.row === r && spawnAt.col === c) {
          const spawned: CardCell = {
            id: tileSeq++,
            color: cell.color,
            special: spawnSpecial,
            lucky: false,
            cloud: 0,
            dropRows: 0,
          };
          working[r][c] = spawned;
          originRowById.set(spawned.id, r);
        }
        continue;
      }

      const survivor: CardCell = { ...cell, dropRows: 0 };
      if (survivor.lucky) hasLuckySurvivor = true;
      working[r][c] = survivor;
      originRowById.set(survivor.id, r);
    }
  }

  let spawnedLucky = false;
  const makeFreshMochi = (): CardCell => {
    const makeLucky = !hasLuckySurvivor && !spawnedLucky && Math.random() < 0.08;
    if (makeLucky) spawnedLucky = true;
    return {
      id: tileSeq++,
      color: randomCardColor(),
      special: 'none',
      lucky: makeLucky,
      cloud: 0,
      dropRows: 1,
    };
  };

  let changed = true;
  let guard = 0;
  while (changed && guard < GRID_SIZE + 5) {
    changed = false;
    guard++;

    // Straight vertical fall
    for (let c = 0; c < GRID_SIZE; c++) {
      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        if (clouds[r][c] > 0 || working[r][c]) continue;
        for (let sr = r - 1; sr >= 0; sr--) {
          if (clouds[sr][c] > 0) break;
          if (working[sr][c]) {
            working[r][c] = working[sr][c];
            working[sr][c] = null;
            changed = true;
            break;
          }
        }
      }
    }

    // Spawn from top down until hitting a cloud
    for (let c = 0; c < GRID_SIZE; c++) {
      for (let r = 0; r < GRID_SIZE; r++) {
        if (clouds[r][c] > 0) break;
        if (!working[r][c]) {
          working[r][c] = makeFreshMochi();
          changed = true;
        }
      }
    }

    // Diagonal slide into pockets underneath clouds
    for (let r = GRID_SIZE - 1; r >= 1; r--) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (clouds[r][c] > 0 || working[r][c]) continue;
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc >= 0 && nc < GRID_SIZE && clouds[r - 1][nc] === 0 && working[r - 1][nc]) {
            working[r][c] = working[r - 1][nc];
            working[r - 1][nc] = null;
            changed = true;
            break;
          }
        }
      }
    }
  }

  // Fallback fill for any isolated pocket
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (clouds[r][c] === 0 && !working[r][c]) {
        working[r][c] = makeFreshMochi();
      }
    }
  }

  // Compute exact multi-row drop distance for animation
  const finalBoard: CardCell[][] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const rowArr: CardCell[] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = working[r][c]!;
      if (cell.cloud > 0) {
        rowArr.push({ ...cell, dropRows: 0 });
      } else {
        const origR = originRowById.get(cell.id);
        if (origR !== undefined) {
          rowArr.push({ ...cell, dropRows: Math.min(5, Math.max(0, r - origR)) });
        } else {
          rowArr.push({ ...cell, dropRows: Math.min(5, Math.max(1, r + 1)) });
        }
      }
    }
    finalBoard.push(rowArr);
  }

  return finalBoard;
}

function shuffleCardBoard(board: CardCell[][]): CardCell[][] {
  const next = cloneCardBoard(board);
  for (let attempt = 0; attempt < 30; attempt++) {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (next[r][c].cloud === 0 && next[r][c].special === 'none') {
          next[r][c] = {
            ...next[r][c],
            color: randomCardColor(),
            dropRows: 1,
          };
        }
      }
    }
    if (findCardMatches(next).keys.size === 0 && findCardHintPair(next)) {
      return next;
    }
  }
  return next;
}

function getSwapDirectionClass(from: GridPos, to: GridPos, invalid: boolean): string {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const prefix = invalid ? 'is-fail-' : 'is-swap-';
  if (dc === 1) return `${prefix}right`;
  if (dc === -1) return `${prefix}left`;
  if (dr === 1) return `${prefix}down`;
  return `${prefix}up`;
}

function computeBurstTier(popCount: number, isComboMega: boolean, waveCombo: number): BurstTier {
  if (popCount >= 13 || (isComboMega && popCount >= 10)) return 4;
  if (popCount >= 8 || isComboMega || waveCombo >= 3) return 3;
  if (popCount >= 5 || waveCombo >= 2) return 2;
  return 1;
}

function useActualTti(ready: boolean) {
  const pageRef = useRef(Taro.getCurrentInstance().page);
  const sent = useRef(false);
  const shown = useRef(true);
  const [showVersion, setShowVersion] = useState(0);

  useDidShow(() => {
    shown.current = true;
    if (!sent.current) {
      setShowVersion((v) => v + 1);
    }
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

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>();
  const mountedRef = useRef(true);
  const bootstrappedRef = useRef(false);
  const loadDataRef = useRef<OpenCardLoadData>();
  const sfxRef = useRef<AudioContextLike | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const [cardData, setCardData] = useState<CardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 3-Stage Challenging Trial Campaign State
  const [stageIdx, setStageIdx] = useState(0);
  const stage = TRIAL_STAGES[stageIdx];
  const [board, setBoard] = useState<CardCell[][]>(() => buildStageBoard(TRIAL_STAGES[0]));
  const [movesLeft, setMovesLeft] = useState(TRIAL_STAGES[0].moves);
  const [stageGoals, setStageGoals] = useState<TrialGoalState[]>(() =>
    makeInitialGoals(TRIAL_STAGES[0])
  );
  const [stageStatus, setStageStatus] = useState<StageStatus>('playing');

  // Interaction & Animation State
  const [selected, setSelected] = useState<GridPos | null>(null);
  const [swapping, setSwapping] = useState<SwapVisual | null>(null);
  const [poppingKeys, setPoppingKeys] = useState<Set<string>>(() => new Set());
  const [isDropping, setIsDropping] = useState(false);
  const [dropWave, setDropWave] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  // Scoring, Balanced FEVER (3 turns) & 4-Tier Escalating Mega Burst
  const [score, setScore] = useState(0);
  const [stageScore, setStageScore] = useState(0);
  const [movesDone, setMovesDone] = useState(0);
  const [poppedTotal, setPoppedTotal] = useState(0);
  const [feverPct, setFeverPct] = useState(0);
  const [feverActive, setFeverActive] = useState(false);
  const [feverTurns, setFeverTurns] = useState(0);
  const [burstTier, setBurstTier] = useState<BurstTier>(0);
  const [burstSeq, setBurstSeq] = useState(0);
  const [callout, setCallout] = useState<{
    label: string;
    pts: string;
    tier: BurstTier;
    luckyBonus: boolean;
    seq: number;
  } | null>(null);
  const [nudgeText, setNudgeText] = useState<string | null>(null);

  // Real container measurement for 343x300 vs 370x442 adaptive sizing
  const [slotHeight, setSlotHeight] = useState<number>(420);
  const [slotWidth, setSlotWidth] = useState<number>(343);

  const isCompact = slotHeight <= 335;

  const boardSizePx = useMemo(() => {
    const reservedVertical = isCompact ? 100 : callout ? 186 : 158;
    const availH = Math.max(166, slotHeight - reservedVertical);
    const availW = Math.max(166, slotWidth - 32);
    return Math.floor(Math.min(availH, availW, 272));
  }, [callout, isCompact, slotHeight, slotWidth]);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  const measureSlot = useCallback(() => {
    const taro = taroRef.current;
    if (!taro || typeof taro.createSelectorQuery !== 'function') return;
    try {
      const query = taro.createSelectorQuery() as unknown as SelectorQueryLike;
      query.select('.widget-root').boundingClientRect();
      query.exec((res: unknown[]) => {
        if (!mountedRef.current) return;
        const rect = res?.[0] as BoundingRectLike | undefined;
        if (rect && typeof rect.height === 'number' && rect.height > 120) {
          setSlotHeight((prev) => (Math.abs(prev - rect.height!) > 4 ? rect.height! : prev));
        }
        if (rect && typeof rect.width === 'number' && rect.width > 120) {
          setSlotWidth((prev) => (Math.abs(prev - rect.width!) > 4 ? rect.width! : prev));
        }
      });
    } catch {
      // Fallback
    }
  }, []);

  const stopAudio = useCallback(() => {
    if (sfxRef.current) {
      try {
        sfxRef.current.stop();
        sfxRef.current.destroy();
      } catch {
        // Ignore cleanup errors
      }
      sfxRef.current = null;
    }
  }, []);

  const playCardSfx = useCallback(
    (kind: 'pop' | 'special' | 'win', vibrateTimes = 1) => {
      const taro = taroRef.current;
      if (!taro) return;
      for (let i = 0; i < vibrateTimes; i++) {
        if (i === 0) {
          try {
            void taro.vibrateShort?.({});
          } catch {
            // Ignore
          }
        } else {
          scheduleTimer(() => {
            try {
              void taro.vibrateShort?.({});
            } catch {
              // Ignore
            }
          }, i * 95);
        }
      }
      if (typeof taro.createInnerAudioContext !== 'function') return;
      try {
        stopAudio();
        const audio = taro.createInnerAudioContext() as unknown as AudioContextLike;
        audio.obeyMuteSwitch = false;
        audio.src = kind === 'win' ? CARD_SFX.win : kind === 'special' ? CARD_SFX.special : CARD_SFX.pop;
        audio.onError?.((err) => {
          console.warn('[opencard-sfx] audio error', { kind, err });
        });
        sfxRef.current = audio;
        audio.play();
      } catch (err) {
        console.warn('[opencard-sfx] createInnerAudioContext failed', err);
      }
    },
    [scheduleTimer, stopAudio]
  );

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      stopAudio();
      clearTimers();
    };
  }, [clearTimers, stopAudio]);

  useDidHide(() => {
    stopAudio();
    clearTimers();
    setBurstTier(0);
    setSwapping(null);
    setIsDropping(false);
    setPoppingKeys(new Set());
    setIsAnimating(false);
  });

  useReady(() => {
    measureSlot();
  });

  useDidShow(() => {
    measureSlot();
  });

  const bootstrapCardData = useCallback(async () => {
    const taro = taroRef.current;
    if (!taro) return;
    const data = await resolveCardData(taro, loadDataRef.current);
    if (!mountedRef.current) return;
    setCardData(data ?? null);
    setIsLoading(false);
    Taro.nextTick(() => measureSlot());
  }, [measureSlot]);

  const tryBootstrapCardData = useCallback(() => {
    if (bootstrappedRef.current || !taroRef.current) return;
    bootstrappedRef.current = true;
    void bootstrapCardData();
  }, [bootstrapCardData]);

  useLoad((...args: unknown[]) => {
    const query = args[0] as Record<string, unknown> | undefined;
    const data = args[1] as OpenCardLoadData | undefined;
    loadDataRef.current = extractOpenCardLoadData(query, data);
    tryBootstrapCardData();
  });

  useCardTaro((taro) => {
    taroRef.current = taro;
    tryBootstrapCardData();
    measureSlot();
  });

  useActualTti(!isLoading && cardData !== null);

  const hintPair = useMemo(() => findCardHintPair(board), [board]);

  const loadTrialStage = useCallback(
    (nextIdx: number, resetTotalScore = false) => {
      clearTimers();
      const target = TRIAL_STAGES[nextIdx] ?? TRIAL_STAGES[0];
      setStageIdx(nextIdx);
      setBoard(buildStageBoard(target));
      setMovesLeft(target.moves);
      setStageGoals(makeInitialGoals(target));
      setStageScore(0);
      setStageStatus('playing');
      setSelected(null);
      setSwapping(null);
    setIsDropping(false);
      setPoppingKeys(new Set());
      setIsAnimating(false);
      setBurstTier(0);
      setCallout(null);
      setNudgeText(null);
      setFeverPct(0);
      setFeverActive(false);
      setFeverTurns(0);
      if (resetTotalScore) {
        setScore(0);
        setMovesDone(0);
        setPoppedTotal(0);
      }
      playCardSfx('pop');
    },
    [clearTimers, playCardSfx]
  );

  /**
   * 4-Tier Escalating Shatter Burst + Cloud Damage -> Anchored Gravity Drop -> Chain Cascade -> Dual-Goal Check!
   */
  const runResolutionChain = useCallback(
    (
      startBoard: CardCell[][],
      initialSeedSet: Set<string>,
      isComboMega: boolean,
      allowAdjCloud: boolean,
      initialSpawnSpecial: CardSpecial,
      initialSpawnAt: GridPos | undefined,
      movesRemainingAfterSwap: number,
      nextFeverActive: boolean,
      nextFeverTurns: number,
      nextFeverPct: number,
      comboBannerTitle?: string
    ) => {
      let curBoard = cloneCardBoard(startBoard);
      let curMoves = movesRemainingAfterSwap;
      const curGoals = stageGoals.map((g) => ({ ...g }));
      let curStageScore = stageScore;
      let curFever = nextFeverPct;
      let curFeverOn = nextFeverActive;
      let curFeverT = nextFeverTurns;
      let waveCombo = 1;

      const executeWave = (
        seedSet: Set<string>,
        megaFlag: boolean,
        adjCloud: boolean,
        spawnSp: CardSpecial,
        spawnPos?: GridPos,
        customTitle?: string
      ) => {
        const expanded = expandCardSpecials(curBoard, seedSet, adjCloud);
        const popSet = expanded.popSet;
        const cloudHitKeys = expanded.cloudHitKeys;
        const visualSet = new Set<string>([...popSet, ...cloudHitKeys]);
        const popCount = popSet.size + cloudHitKeys.size;

        let luckyCount = 0;
        let cloudsCleared = 0;
        const colorHits = new Map<MochiId, number>();

        popSet.forEach((k) => {
          const [rr, cc] = k.split(',').map(Number);
          const cell = curBoard[rr]?.[cc];
          if (!cell || cell.cloud > 0) return;
          if (cell.lucky) luckyCount++;
          colorHits.set(cell.color, (colorHits.get(cell.color) ?? 0) + 1);
        });

        cloudHitKeys.forEach((k) => {
          const [rr, cc] = k.split(',').map(Number);
          const cell = curBoard[rr]?.[cc];
          if (cell && cell.cloud === 1) {
            cloudsCleared++;
          }
        });

        const tier = computeBurstTier(popCount, megaFlag || expanded.hitSpecial, waveCombo);
        const luckyMult = luckyCount > 0 ? 2 : 1;
        const feverMult = curFeverOn ? 2 : 1;
        const basePts =
          popSet.size * 90 +
          cloudHitKeys.size * 150 +
          (tier === 4 ? 580 : tier === 3 ? 340 : tier === 2 ? 150 : 0);
        const gained = basePts * luckyMult * feverMult;

        if (luckyCount > 0) {
          curMoves += luckyCount;
          setMovesLeft(curMoves);
        }

        curStageScore += gained;
        for (const g of curGoals) {
          if (g.kind === 'color' && g.color !== undefined) {
            g.current = Math.min(g.target, g.current + (colorHits.get(g.color) ?? 0));
          } else if (g.kind === 'cloud') {
            g.current = Math.min(g.target, g.current + cloudsCleared);
          } else if (g.kind === 'score') {
            g.current = Math.min(g.target, curStageScore);
          }
        }

        // Balanced FEVER buildup (~4-5 solid moves to trigger!)
        let feverJustTriggered = false;
        if (!curFeverOn) {
          curFever = Math.min(100, curFever + Math.min(28, Math.round(popCount * 3.2)));
          if (curFever >= 100) {
            curFeverOn = true;
            curFeverT = 3;
            feverJustTriggered = true;
          }
        }

        // Play escalating SFX + multi-pulse haptics!
        if (tier >= 4) playCardSfx('win', 3);
        else if (tier >= 3 || luckyCount > 0 || feverJustTriggered) playCardSfx('special', 2);
        else if (tier === 2) playCardSfx('special', 1);
        else playCardSfx('pop', 1);

        // Phase 1: Escalating Shatter Burst + Screen Shake + Mega Confetti
        const shatterMs = tier >= 4 ? 460 : tier === 3 ? 380 : tier === 2 ? 320 : 280;
        setPoppingKeys(visualSet);
        setBurstTier(tier);
        setBurstSeq((s) => s + 1);
        setScore((prev) => prev + gained);
        setStageScore(curStageScore);
        setStageGoals(curGoals.map((g) => ({ ...g })));
        setPoppedTotal((prev) => prev + popCount);
        setFeverPct(curFever);
        setFeverActive(curFeverOn);
        setFeverTurns(curFeverT);

        const defaultLabel =
          tier === 4
            ? `宇宙大爆浆 ${popCount}连!`
            : tier === 3
              ? `超级爆浆 ${popCount}颗!`
              : tier === 2
                ? '爽快大爆浆!'
                : cloudHitKeys.size > 0
                  ? '云棉敲碎啦!'
                  : 'Q弹碎裂消';
        const label =
          luckyCount > 0
            ? `幸运×2 · +${luckyCount}步!`
            : feverJustTriggered
              ? '狂热3步 得分×2!'
              : customTitle ?? defaultLabel;

        setCallout({
          label,
          pts: `+${gained}`,
          tier,
          luckyBonus: luckyCount > 0,
          seq: Date.now() + waveCombo,
        });

        scheduleTimer(() => {
          setBurstTier(0);
        }, shatterMs + 140);

        // Phase 2: Anchored-Cloud Gravity Drop + Free Rainbow on FEVER trigger!
        scheduleTimer(() => {
          setPoppingKeys(new Set());
          const nextBoard = applyCardGravityAndRefill(
            curBoard,
            popSet,
            cloudHitKeys,
            spawnSp,
            spawnPos
          );
          if (feverJustTriggered) {
            const normals: GridPos[] = [];
            for (let r = 0; r < GRID_SIZE; r++) {
              for (let c = 0; c < GRID_SIZE; c++) {
                if (nextBoard[r][c].cloud === 0 && nextBoard[r][c].special === 'none') {
                  normals.push({ row: r, col: c });
                }
              }
            }
            if (normals.length > 0) {
              const pick = normals[Math.floor(Math.random() * normals.length)];
              nextBoard[pick.row][pick.col] = {
                ...nextBoard[pick.row][pick.col],
                special: 'rainbow',
              };
            }
          }
          curBoard = nextBoard;
          setIsDropping(true);
          setDropWave((w) => w + 1);
          setBoard(nextBoard);

          // Phase 3: Auto Chain Cascade Check!
          scheduleTimer(() => {
            setIsDropping(false);
            const settledBoard = curBoard.map((r) => r.map((c) => ({ ...c, dropRows: 0 })));
            curBoard = settledBoard;
            const nextMatched = findCardMatches(curBoard);
            if (nextMatched.keys.size > 0) {
              waveCombo++;
              executeWave(
                nextMatched.keys,
                false,
                true,
                nextMatched.spawnSpecial,
                nextMatched.spawnPos,
                `${waveCombo}连消大暴击!`
              );
              return;
            }

            setBoard(settledBoard);

            // Check Dual-Goal Victory or Out of Moves!
            const allCleared = curGoals.every((g) => g.current >= g.target);
            if (allCleared) {
              setStageStatus('won');
              setIsAnimating(false);
              playCardSfx('win', 2);
              return;
            }

            if (curMoves <= 0) {
              setStageStatus('lost');
              setIsAnimating(false);
              return;
            }

            if (!findCardHintPair(curBoard)) {
              const reshuffled = shuffleCardBoard(curBoard);
              curBoard = reshuffled;
              setDropWave((w) => w + 1);
              setBoard(reshuffled);
              setNudgeText('自动洗牌，新连消机会来啦！');
            }
            setIsAnimating(false);
          }, 380);
        }, shatterMs);
      };

      executeWave(
        initialSeedSet,
        isComboMega,
        allowAdjCloud,
        initialSpawnSpecial,
        initialSpawnAt,
        comboBannerTitle
      );
    },
    [playCardSfx, scheduleTimer, stageGoals, stageScore]
  );

  /**
   * Perform two-cell click swap -> Double-Special Mega Combos / Match-3+ -> Shatter -> Gravity Drop!
   */
  const executeCardSwap = useCallback(
    (a: GridPos, b: GridPos) => {
      setSelected(null);
      setNudgeText(null);
      setIsAnimating(true);

      const valid = isValidCardSwap(board, a, b);
      setSwapping({ a, b, invalid: !valid });

      if (!valid) {
        playCardSfx('pop');
        setNudgeText('换不了哦，找能连3颗或交换特效团子');
        scheduleTimer(() => {
          setSwapping(null);
    setIsDropping(false);
          setIsAnimating(false);
        }, 280);
        return;
      }

      scheduleTimer(() => {
        const swapped = cloneCardBoard(board);
        const cellA = swapped[a.row][a.col];
        const cellB = swapped[b.row][b.col];

        swapped[a.row][a.col] = { ...cellB, dropRows: 0 };
        swapped[b.row][b.col] = { ...cellA, dropRows: 0 };

        const nextMoves = Math.max(0, movesLeft - 1);
        let nextFeverOn = feverActive;
        let nextFeverT = feverTurns;
        let nextFeverP = feverPct;
        if (nextFeverOn) {
          nextFeverT--;
          if (nextFeverT <= 0) {
            nextFeverOn = false;
            nextFeverP = 0;
          }
        }

        setSwapping(null);
    setIsDropping(false);
        setBoard(swapped);
        setMovesLeft(nextMoves);
        setMovesDone((prev) => prev + 1);
        setFeverActive(nextFeverOn);
        setFeverTurns(nextFeverT);
        setFeverPct(nextFeverP);

        const newA = swapped[a.row][a.col];
        const newB = swapped[b.row][b.col];
        const spA = newA.special;
        const spB = newB.special;

        // 1. Rainbow + Anything
        if (spA === 'rainbow' || spB === 'rainbow') {
          const rainbowPos = spA === 'rainbow' ? a : b;
          const otherPos = spA === 'rainbow' ? b : a;
          const otherTile = spA === 'rainbow' ? newB : newA;
          const seedSet = new Set<string>([posKey(rainbowPos.row, rainbowPos.col)]);
          let title = '彩虹爆浆!';

          if (otherTile.special === 'rainbow') {
            title = '双彩虹宇宙清屏!!!';
            for (let r = 0; r < GRID_SIZE; r++) {
              for (let c = 0; c < GRID_SIZE; c++) seedSet.add(posKey(r, c));
            }
          } else if (otherTile.special === 'lineH' || otherTile.special === 'lineV') {
            title = '彩虹满屏火箭雨!!!';
            seedSet.add(posKey(otherPos.row, otherPos.col));
            for (let r = 0; r < GRID_SIZE; r++) {
              for (let c = 0; c < GRID_SIZE; c++) {
                if (swapped[r][c].cloud === 0 && swapped[r][c].color === otherTile.color) {
                  swapped[r][c].special = (r + c) % 2 === 0 ? 'lineH' : 'lineV';
                  seedSet.add(posKey(r, c));
                }
              }
            }
          } else if (otherTile.special === 'bomb') {
            title = '彩虹连环大核爆!!!';
            seedSet.add(posKey(otherPos.row, otherPos.col));
            for (let r = 0; r < GRID_SIZE; r++) {
              for (let c = 0; c < GRID_SIZE; c++) {
                if (swapped[r][c].cloud === 0 && swapped[r][c].color === otherTile.color) {
                  swapped[r][c].special = 'bomb';
                  seedSet.add(posKey(r, c));
                }
              }
            }
          } else {
            for (let r = 0; r < GRID_SIZE; r++) {
              for (let c = 0; c < GRID_SIZE; c++) {
                if (swapped[r][c].cloud === 0 && swapped[r][c].color === otherTile.color) {
                  seedSet.add(posKey(r, c));
                }
              }
            }
          }

          swapped[rainbowPos.row][rainbowPos.col].special = 'none';
          runResolutionChain(
            swapped,
            seedSet,
            true,
            true,
            'none',
            undefined,
            nextMoves,
            nextFeverOn,
            nextFeverT,
            nextFeverP,
            title
          );
          return;
        }

        // 2. Special + Special Mega Combos
        if (spA !== 'none' && spB !== 'none') {
          const isLine = (s: CardSpecial) => s === 'lineH' || s === 'lineV';
          const seedSet = new Set<string>();
          let title = '双特效超级合体!!!';
          swapped[a.row][a.col].special = 'none';
          swapped[b.row][b.col].special = 'none';

          if (spA === 'bomb' && spB === 'bomb') {
            title = '超级核爆 5×5 清屏!!!';
            for (let r = 0; r < GRID_SIZE; r++) {
              for (let c = 0; c < GRID_SIZE; c++) seedSet.add(posKey(r, c));
            }
          } else if ((isLine(spA) && spB === 'bomb') || (spA === 'bomb' && isLine(spB))) {
            title = '巨无霸 3×3 十字激光!!!';
            for (let d = -1; d <= 1; d++) {
              const rr = b.row + d;
              const cc = b.col + d;
              if (rr >= 0 && rr < GRID_SIZE) {
                for (let c = 0; c < GRID_SIZE; c++) seedSet.add(posKey(rr, c));
              }
              if (cc >= 0 && cc < GRID_SIZE) {
                for (let r = 0; r < GRID_SIZE; r++) seedSet.add(posKey(r, cc));
              }
            }
          } else {
            title = '十字奶油激光全扫光!';
            for (let c = 0; c < GRID_SIZE; c++) seedSet.add(posKey(b.row, c));
            for (let r = 0; r < GRID_SIZE; r++) seedSet.add(posKey(r, b.col));
          }

          runResolutionChain(
            swapped,
            seedSet,
            true,
            false,
            'none',
            undefined,
            nextMoves,
            nextFeverOn,
            nextFeverT,
            nextFeverP,
            title
          );
          return;
        }

        // 3. Regular Match-3+ Swap
        const matched = findCardMatches(swapped, b);
        if (matched.keys.size > 0) {
          const spawnLabel =
            matched.spawnSpecial === 'rainbow'
              ? '合成彩虹大福!'
              : matched.spawnSpecial === 'bomb'
                ? '合成爆浆炸弹!'
                : matched.spawnSpecial !== 'none'
                  ? '合成奶油火箭!'
                  : undefined;
          runResolutionChain(
            swapped,
            matched.keys,
            false,
            true,
            matched.spawnSpecial,
            matched.spawnPos,
            nextMoves,
            nextFeverOn,
            nextFeverT,
            nextFeverP,
            spawnLabel
          );
        } else {
          setIsAnimating(false);
        }
      }, 175);
    },
    [board, feverActive, feverPct, feverTurns, movesLeft, playCardSfx, runResolutionChain, scheduleTimer]
  );

  const handleTileClick = useCallback(
    (row: number, col: number) => {
      if (isAnimating || stageStatus !== 'playing') return;
      const target = board[row]?.[col];
      if (!target) return;

      if (target.cloud > 0) {
        playCardSfx('pop');
        setSelected(null);
        setNudgeText(
          target.cloud === 2
            ? '双层云棉不能移动，在旁边消2次或用炸弹震碎！'
            : '云棉挡路啦，在它旁边消除就能敲碎它！'
        );
        return;
      }

      if (!selected) {
        playCardSfx('pop');
        setSelected({ row, col });
        setNudgeText(
          target.special !== 'none'
            ? '点旁边团子交换，或再点一次原地引爆！'
            : '再点相邻1颗团子进行交换'
        );
        return;
      }

      // Clicking same selected tile again
      if (selected.row === row && selected.col === col) {
        if (target.special !== 'none') {
          setSelected(null);
          setNudgeText(null);
          setIsAnimating(true);
          const nextMoves = Math.max(0, movesLeft - 1);
          let nextFeverOn = feverActive;
          let nextFeverT = feverTurns;
          let nextFeverP = feverPct;
          if (nextFeverOn) {
            nextFeverT--;
            if (nextFeverT <= 0) {
              nextFeverOn = false;
              nextFeverP = 0;
            }
          }
          setMovesLeft(nextMoves);
          setMovesDone((prev) => prev + 1);
          setFeverActive(nextFeverOn);
          setFeverTurns(nextFeverT);
          setFeverPct(nextFeverP);
          runResolutionChain(
            board,
            new Set([posKey(row, col)]),
            target.special === 'rainbow',
            false,
            'none',
            undefined,
            nextMoves,
            nextFeverOn,
            nextFeverT,
            nextFeverP
          );
          return;
        }
        setSelected(null);
        setNudgeText(null);
        return;
      }

      if (isAdjacentPos(selected, { row, col })) {
        executeCardSwap(selected, { row, col });
        return;
      }

      playCardSfx('pop');
      setSelected({ row, col });
      setNudgeText(
        target.special !== 'none'
          ? '点旁边团子交换，或再点一次原地引爆！'
          : '再点相邻1颗团子进行交换'
      );
    },
    [
      board,
      executeCardSwap,
      feverActive,
      feverPct,
      feverTurns,
      isAnimating,
      movesLeft,
      playCardSfx,
      runResolutionChain,
      selected,
      stageStatus,
    ]
  );

  const handleFreeRevive = useCallback(() => {
    playCardSfx('special');
    setMovesLeft(3);
    setStageStatus('playing');
    setNudgeText('免费续了3步！抓紧最后冲刺~');
  }, [playCardSfx]);

  // Single Landing Page jump entry required for personal-page works
  const handleEnterLanding = useCallback(() => {
    const taro = taroRef.current;
    if (!taro) return;
    const queryPath = `pages/index/index?trialScore=${encodeURIComponent(String(score))}&popped=${encodeURIComponent(String(poppedTotal))}`;
    void navigateToMiniProgram(taro, {
      path: queryPath,
    }).catch((err: unknown) => {
      console.warn('[opencard] navigateToMiniProgram failed', err);
      try {
        taro.getBusinessLogManager?.()?.error({
          event: 'card.landing.jump_failed',
          message: JSON.stringify({ reason: String(err).slice(0, 180) }),
        });
      } catch {
        // Ignore
      }
    });
  }, [poppedTotal, score]);

  const mascotSub = nudgeText ?? stage.hintTip;
  const ctaText =
    score > 0 ? `带着 ${score} 分进完整 15 关` : '进入完整 15 关 · 解锁更多大招';

  const boardClass = [
    'board-frame',
    feverActive ? 'is-fever-board' : '',
    burstTier === 4
      ? 'is-shake-mega'
      : burstTier === 3
        ? 'is-shake-lg'
        : burstTier === 2
          ? 'is-shake-md'
          : burstTier === 1
            ? 'is-shake-sm'
            : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <View className={isCompact ? 'widget-root is-compact' : 'widget-root'}>
      {cardData ? (
        <View className="widget-header">
          <View className="card-top-row">
            <View className="mascot-group">
              <View className={burstTier >= 2 ? 'mascot-stage is-jumping' : 'mascot-stage'}>
                <Image
                  className={movesDone > 0 || stageStatus === 'won' ? 'mascot-img is-faded' : 'mascot-img'}
                  src={SPECIAL_SPRITES.mascot}
                  mode="aspectFit"
                  ariaLabel="糯米猫团长"
                />
                <Image
                  className={
                    movesDone > 0 || stageStatus === 'won'
                      ? 'mascot-img-happy is-shown'
                      : 'mascot-img-happy'
                  }
                  src={SPECIAL_SPRITES.mascotHappy}
                  mode="aspectFit"
                  ariaLabel="欢呼的糯米猫团长"
                />
              </View>

              <View className="mascot-copy">
                <View className="stage-meta-row">
                  <View className="stage-pill">
                    <Text className="stage-pill-text">{`试玩 ${stage.id}/${TRIAL_STAGES.length}`}</Text>
                  </View>
                  {stageGoals.map((g, gi) => {
                    const remain = Math.max(0, g.target - g.current);
                    const done = remain === 0;
                    const label =
                      done
                        ? '已齐'
                        : g.kind === 'score'
                          ? `${g.current}/${g.target}`
                          : `${remain}`;
                    return (
                      <View
                        key={`${stage.id}-g-${gi}`}
                        className={done ? 'goal-chip is-done' : 'goal-chip'}
                      >
                        {g.kind === 'color' && g.color !== undefined ? (
                          <Image
                            className="goal-mochi-icon"
                            src={MOCHI_SPRITES[g.color]}
                            mode="aspectFit"
                          />
                        ) : g.kind === 'cloud' ? (
                          <Image
                            className="goal-mochi-icon"
                            src={CLOUD_SPRITES.single}
                            mode="aspectFit"
                          />
                        ) : null}
                        <Text className="goal-chip-text">{label}</Text>
                      </View>
                    );
                  })}
                </View>
                {!isCompact ? <Text className="mascot-sub">{mascotSub}</Text> : null}
              </View>
            </View>

            {/* Chunky 3D Moves Counter Badge */}
            <View className={movesLeft <= 3 ? 'moves-pill is-low' : 'moves-pill'}>
              <Text className="moves-pill-label">步数</Text>
              <Text className="moves-pill-num">{`${movesLeft}`}</Text>
            </View>
          </View>

          {!isCompact ? (
            <View className="relief-row">
              <Text className={feverActive ? 'relief-tag is-fever-text' : 'relief-tag'}>
                {feverActive ? `狂热×2(剩${feverTurns})` : '狂热槽'}
              </Text>
              <View className="relief-track">
                <View className="relief-fill" style={{ width: `${feverPct}%` }} />
              </View>
              <Text className="score-inline">{`${score}分`}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View
        className={cardData ? 'widget-body' : 'widget-body widget-adaptive'}
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        {!cardData ? (
          <Text className="widget-state-message">
            {isLoading ? '正在揉捏软糯小团子…' : '暂无团子盘面'}
          </Text>
        ) : (
          <View className="board-stage-wrap">
            <Image className="wordart-prewarm" src={WORDART_SPRITES.burst} mode="aspectFit" />

            {/* Dedicated Escalating Celebration Ribbon */}
            {callout ? (
              <View
                key={callout.seq}
                className={
                  callout.tier >= 4
                    ? 'combo-banner is-tier-4'
                    : callout.tier === 3
                      ? 'combo-banner is-tier-3'
                      : 'combo-banner'
                }
              >
                {callout.tier >= 3 && !callout.luckyBonus ? (
                  <Image
                    className="combo-wordart-img"
                    src={WORDART_SPRITES.burst}
                    mode="aspectFit"
                    ariaLabel="彩虹爆浆!"
                  />
                ) : null}
                <Text
                  className={
                    callout.luckyBonus
                      ? 'combo-banner-text is-lucky-text'
                      : callout.tier >= 4
                        ? 'combo-banner-text is-mega-text'
                        : 'combo-banner-text'
                  }
                >
                  {callout.label}
                </Text>
                <View className={callout.tier >= 3 ? 'combo-pts-badge is-big-pts' : 'combo-pts-badge'}>
                  <Text className="combo-banner-pts">{callout.pts}</Text>
                </View>
              </View>
            ) : null}

            <View
              className={boardClass}
              style={{ width: `${boardSizePx}px`, height: `${boardSizePx}px` }}
            >
              {/* Full-Board Escalating Shockwave Flash & Confetti Fireworks (Tier 2 / 3 / 4!) */}
              {burstTier >= 2 ? (
                <View key={`burst-${burstSeq}`} className="mega-fx-layer">
                  <View
                    className={
                      burstTier >= 4
                        ? 'mega-flash is-flash-4'
                        : burstTier === 3
                          ? 'mega-flash is-flash-3'
                          : 'mega-flash is-flash-2'
                    }
                  />
                  <View
                    className={
                      burstTier >= 4 ? 'mega-shockwave is-wave-4' : 'mega-shockwave is-wave-3'
                    }
                  />
                  {burstTier >= 3 ? <View className="mega-shockwave-2" /> : null}
                  {burstTier >= 3 ? (
                    <>
                      <View className="confetti c-1" />
                      <View className="confetti c-2" />
                      <View className="confetti c-3" />
                      <View className="confetti c-4" />
                      <View className="confetti c-5" />
                      <View className="confetti c-6" />
                      <View className="confetti c-7" />
                      <View className="confetti c-8" />
                    </>
                  ) : null}
                  {burstTier >= 4 ? (
                    <>
                      <View className="confetti is-xl c-9" />
                      <View className="confetti is-xl c-10" />
                      <View className="confetti is-xl c-11" />
                      <View className="confetti is-xl c-12" />
                    </>
                  ) : null}
                </View>
              ) : null}

              {/* Stage Clear / Out of Moves In-Card Settlement Overlay (stays inside card!) */}
              {stageStatus !== 'playing' ? (
                <View className="stage-overlay">
                  <View className="stage-overlay-card">
                    <Text className="stage-overlay-title">
                      {stageStatus === 'won'
                        ? stageIdx < TRIAL_STAGES.length - 1
                          ? `试玩第 ${stage.id} 关通关!`
                          : '6关进阶试玩全通!'
                        : '步数用完啦~'}
                    </Text>
                    <Text className="stage-overlay-sub">
                      {stageStatus === 'won'
                        ? stageIdx < TRIAL_STAGES.length - 1
                          ? `剩 ${movesLeft} 步过关！下一关「${TRIAL_STAGES[stageIdx + 1].title}」难度升级！`
                          : `总分 ${score} 分，点下方带分进完整15关继续爽！`
                        : '差一点就成功啦，可免费续3步或重玩本关'}
                    </Text>
                    <View className="stage-overlay-actions">
                      {stageStatus === 'won' && stageIdx < TRIAL_STAGES.length - 1 ? (
                        <View
                          className="stage-next-btn"
                          onClickCatch={(event) => {
                            event.stopPropagation();
                            loadTrialStage(stageIdx + 1, false);
                          }}
                        >
                          <Text className="stage-next-btn-text">
                            {`挑战试玩第 ${stage.id + 1} 关`}
                          </Text>
                        </View>
                      ) : stageStatus === 'lost' ? (
                        <View
                          className="stage-next-btn"
                          onClickCatch={(event) => {
                            event.stopPropagation();
                            handleFreeRevive();
                          }}
                        >
                          <Text className="stage-next-btn-text">免费续 +3 步</Text>
                        </View>
                      ) : (
                        <View
                          className="stage-next-btn"
                          onClickCatch={(event) => {
                            event.stopPropagation();
                            loadTrialStage(0, true);
                          }}
                        >
                          <Text className="stage-next-btn-text">再玩一遍试玩</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              ) : null}

              {board.map((rowArr, r) => (
                <View key={`row-${r}`} className="board-row">
                  {rowArr.map((cell, c) => {
                    const key = posKey(r, c);
                    const isSel = selected?.row === r && selected?.col === c;
                    const isAdjacentToSel =
                      selected !== null &&
                      cell.cloud === 0 &&
                      isAdjacentPos(selected, { row: r, col: c });
                    const isPopping = poppingKeys.has(key);
                    const isHintPartner =
                      movesDone === 0 &&
                      !selected &&
                      hintPair !== null &&
                      cell.cloud === 0 &&
                      ((hintPair[1].row === r && hintPair[1].col === c) ||
                        (hintPair[0].row === r && hintPair[0].col === c));

                    let swapCls = '';
                    if (swapping) {
                      if (swapping.a.row === r && swapping.a.col === c) {
                        swapCls = getSwapDirectionClass(swapping.a, swapping.b, swapping.invalid);
                      } else if (swapping.b.row === r && swapping.b.col === c) {
                        swapCls = getSwapDirectionClass(swapping.b, swapping.a, swapping.invalid);
                      }
                    }

                    const clsParts = ['mochi-cell'];
                    if (cell.cloud > 0) {
                      clsParts.push('is-cloud-slot');
                    } else {
                      if ((r + c) % 2 === 1) clsParts.push('is-alt');
                      if (cell.special === 'rainbow') clsParts.push('is-rainbow');
                      else if (cell.special === 'bomb') clsParts.push('is-bomb-slot');
                      else if (cell.special === 'lineH' || cell.special === 'lineV')
                        clsParts.push('is-rocket-slot');
                      else if (cell.lucky) clsParts.push('is-lucky-slot');
                      if (isSel) clsParts.push('is-selected-slot');
                      else if (isAdjacentToSel) clsParts.push('is-swap-target');
                      else if (isHintPartner && cell.special === 'none') clsParts.push('is-guided');
                    }

                    const tileWrapCls = ['mochi-tile-wrap'];
                    if (swapCls) tileWrapCls.push(swapCls);
                    else if (isPopping)
                      tileWrapCls.push(burstTier >= 3 ? 'is-shattering-mega' : 'is-shattering');
                    else if (isSel) tileWrapCls.push('is-selected-hop');
                    else if (isDropping && cell.cloud === 0 && cell.dropRows > 0)
                      tileWrapCls.push(`is-drop-${cell.dropRows}`);

                    const spriteSrc =
                      cell.special === 'rainbow'
                        ? SPECIAL_SPRITES.rainbow
                        : MOCHI_SPRITES[cell.color];
                    const tileLabel =
                      cell.cloud === 2
                        ? '双层云朵棉花糖'
                        : cell.cloud === 1
                          ? '云朵棉花糖'
                          : cell.special === 'rainbow'
                            ? '彩虹星云大福'
                            : cell.special === 'bomb'
                              ? '爆浆炸弹'
                              : cell.special === 'lineH' || cell.special === 'lineV'
                                ? '奶油火箭'
                                : MOCHI_NAMES[cell.color];
                    const shardPalette =
                      cell.cloud > 0
                        ? CLOUD_SHARDS
                        : cell.special === 'rainbow'
                          ? ['#FF629F', '#FFD24C', '#6BD4FF']
                          : SHARD_COLORS[cell.color];
                    const shardScaleCls = burstTier >= 3 ? ' is-big-shard' : '';

                    return (
                      <View
                        key={key}
                        className={clsParts.join(' ')}
                        ariaLabel={`点击选择或交换${tileLabel}`}
                        onClickCatch={(event) => {
                          event.stopPropagation();
                          handleTileClick(r, c);
                        }}
                      >
                        {cell.cloud === 0 && cell.special === 'rainbow' && !isPopping ? (
                          <View className="rainbow-halo-ring" />
                        ) : null}

                        <View
                          key={
                            isDropping && cell.cloud === 0 && cell.dropRows > 0
                              ? `drop-${cell.id}-${dropWave}`
                              : `tile-${cell.id}`
                          }
                          className={tileWrapCls.join(' ')}
                        >
                          {cell.cloud > 0 ? (
                            <View className="cloud-sprite-wrap">
                              <Image
                                className="cloud-sprite"
                                src={cell.cloud === 2 ? CLOUD_SPRITES.double : CLOUD_SPRITES.single}
                                mode="aspectFit"
                              />
                              {cell.cloud === 2 ? (
                                <View className="cloud-layer-badge">
                                  <Text className="cloud-layer-text">2</Text>
                                </View>
                              ) : null}
                            </View>
                          ) : (
                            <>
                              <Image
                                className={
                                  cell.special === 'rainbow'
                                    ? 'mochi-sprite is-rainbow-hero'
                                    : 'mochi-sprite'
                                }
                                src={spriteSrc}
                                mode="aspectFit"
                              />

                              {/* Special & Lucky Badges */}
                              {cell.special === 'lineH' ? (
                                <View className="sp-badge is-sp-pink">
                                  <Text className="sp-badge-text">行</Text>
                                </View>
                              ) : null}
                              {cell.special === 'lineV' ? (
                                <View className="sp-badge is-sp-sky">
                                  <Text className="sp-badge-text">列</Text>
                                </View>
                              ) : null}
                              {cell.special === 'bomb' ? (
                                <View className="sp-badge is-sp-amber">
                                  <Text className="sp-badge-text">爆</Text>
                                </View>
                              ) : null}
                              {cell.lucky && cell.special === 'none' ? (
                                <View className="lucky-badge">
                                  <Text className="lucky-badge-text">×2</Text>
                                </View>
                              ) : null}
                            </>
                          )}
                        </View>

                        {/* Escalating Shatter Splash Rings + Flying Soft-Clay Fragments */}
                        {isPopping ? (
                          <View className="shatter-layer">
                            <View
                              className={
                                burstTier >= 3 ? 'shatter-ring is-ring-mega' : 'shatter-ring'
                              }
                              style={{ borderColor: shardPalette[0] }}
                            />
                            {burstTier >= 2 ? (
                              <View
                                className="shatter-ring-inner"
                                style={{ borderColor: shardPalette[2] }}
                              />
                            ) : null}
                            <View
                              className={`shard-bit shard-1${shardScaleCls}`}
                              style={{ backgroundColor: shardPalette[0] }}
                            />
                            <View
                              className={`shard-bit shard-2${shardScaleCls}`}
                              style={{ backgroundColor: shardPalette[2] }}
                            />
                            <View
                              className={`shard-bit shard-3${shardScaleCls}`}
                              style={{ backgroundColor: shardPalette[1] }}
                            />
                            <View
                              className={`shard-bit shard-4${shardScaleCls}`}
                              style={{ backgroundColor: shardPalette[0] }}
                            />
                            <View
                              className={`shard-bit shard-sm shard-5${shardScaleCls}`}
                              style={{ backgroundColor: shardPalette[2] }}
                            />
                            <View
                              className={`shard-bit shard-sm shard-6${shardScaleCls}`}
                              style={{ backgroundColor: shardPalette[1] }}
                            />
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      {cardData ? (
        <View className="widget-footer">
          <View
            className="reset-btn"
            ariaLabel="重玩本关"
            onClickCatch={(event) => {
              event.stopPropagation();
              loadTrialStage(stageIdx, false);
            }}
          >
            <Text className="reset-btn-text">重玩</Text>
          </View>

          <View
            className={
              stageStatus === 'won' ? 'widget-primary-cta is-excited' : 'widget-primary-cta'
            }
            ariaLabel={ctaText}
            onClickCatch={(event) => {
              event.stopPropagation();
              handleEnterLanding();
            }}
          >
            <View className="cta-gloss" />
            <Text className="widget-primary-cta-text">{ctaText}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
