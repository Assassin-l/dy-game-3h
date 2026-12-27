import type { MochiColor } from '@/constants/assets';
import type { LevelConfig, SpecialType } from './levels';

export interface GridPos {
  row: number;
  col: number;
}

export interface Tile {
  id: number;
  color: MochiColor;
  special: SpecialType;
  lucky?: boolean;
  fresh?: boolean;
  dropRows?: number;
}

export interface Cell {
  row: number;
  col: number;
  active: boolean;
  wafer: 0 | 1 | 2;
  marshmallow: 0 | 1 | 2;
  tile: Tile | null;
}

export interface MatchGroup {
  cells: GridPos[];
  color: MochiColor;
  spawnSpecial: SpecialType;
  spawnPos: GridPos;
}

export interface HintMove {
  from: GridPos;
  to: GridPos;
  priority: number;
}

let tileIdCounter = 1;

export function makeTile(
  color: MochiColor,
  special: SpecialType = 'none',
  fresh = false,
  dropRows = 0,
  lucky = false
): Tile {
  return { id: tileIdCounter++, color, special, lucky, fresh, dropRows };
}

export function posKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function isAdjacent(a: GridPos, b: GridPos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function randomColor(colorCount: number, exclude: MochiColor[] = []): MochiColor {
  const pool: MochiColor[] = [];
  for (let i = 0; i < colorCount; i++) {
    const c = i as MochiColor;
    if (!exclude.includes(c)) pool.push(c);
  }
  if (pool.length === 0) return Math.floor(Math.random() * colorCount) as MochiColor;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function cloneBoard(grid: Cell[][]): Cell[][] {
  return grid.map((row) =>
    row.map((cell) => ({
      ...cell,
      tile: cell.tile ? { ...cell.tile } : null,
    }))
  );
}

export function buildBoard(config: LevelConfig): Cell[][] {
  const { rows, cols, colorCount, mask, wafers, marshmallows, presetSpecials } = config;
  const grid: Cell[][] = [];

  for (let r = 0; r < rows; r++) {
    const rowArr: Cell[] = [];
    for (let c = 0; c < cols; c++) {
      const active = !mask || mask[r]?.[c] !== '#';
      const wc = wafers?.[r]?.[c];
      const wafer: 0 | 1 | 2 = wc === '2' ? 2 : wc === '1' ? 1 : 0;
      const mc = marshmallows?.[r]?.[c];
      const marshmallow: 0 | 1 | 2 = mc === '2' ? 2 : mc === '1' ? 1 : 0;
      rowArr.push({
        row: r,
        col: c,
        active,
        wafer: active ? wafer : 0,
        marshmallow: active ? marshmallow : 0,
        tile: null,
      });
    }
    grid.push(rowArr);
  }

  if (presetSpecials) {
    for (const ps of presetSpecials) {
      const cell = grid[ps.row]?.[ps.col];
      if (cell && cell.active && cell.marshmallow === 0) {
        const col = ps.color ?? (Math.floor(Math.random() * colorCount) as MochiColor);
        cell.tile = makeTile(col, ps.special, false);
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (!cell.active || cell.marshmallow > 0 || cell.tile) continue;

      const forbidden: MochiColor[] = [];
      if (c >= 2) {
        const t1 = grid[r][c - 1].tile;
        const t2 = grid[r][c - 2].tile;
        if (t1 && t2 && t1.special !== 'rainbow' && t2.special !== 'rainbow' && t1.color === t2.color) {
          forbidden.push(t1.color);
        }
      }
      if (r >= 2) {
        const t1 = grid[r - 1][c].tile;
        const t2 = grid[r - 2][c].tile;
        if (t1 && t2 && t1.special !== 'rainbow' && t2.special !== 'rainbow' && t1.color === t2.color) {
          forbidden.push(t1.color);
        }
      }
      if (r >= 1 && c >= 1) {
        const tl = grid[r - 1][c - 1].tile;
        const t = grid[r - 1][c].tile;
        const l = grid[r][c - 1].tile;
        if (
          tl &&
          t &&
          l &&
          tl.special !== 'rainbow' &&
          t.special !== 'rainbow' &&
          l.special !== 'rainbow' &&
          tl.color === t.color &&
          t.color === l.color
        ) {
          forbidden.push(tl.color);
        }
      }

      cell.tile = makeTile(randomColor(colorCount, forbidden), 'none', false);
    }
  }

  if (!findBestHint(grid)) {
    shuffleBoard(grid, colorCount);
  }

  // Place 1 Golden Lucky Mochi (x2 wave score + free +1 move!) near upper-center so players spot it right away
  const luckyCandidates: Cell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.active && cell.marshmallow === 0 && cell.tile && cell.tile.special === 'none') {
        luckyCandidates.push(cell);
      }
    }
  }
  if (luckyCandidates.length > 0) {
    const centerR = Math.floor(rows / 3);
    const centerC = Math.floor(cols / 2);
    luckyCandidates.sort(
      (a, b) =>
        Math.abs(a.row - centerR) +
        Math.abs(a.col - centerC) -
        (Math.abs(b.row - centerR) + Math.abs(b.col - centerC))
    );
    const chosen = luckyCandidates[0];
    if (chosen.tile) {
      chosen.tile.lucky = true;
    }
  }

  return grid;
}

interface RawRun {
  cells: GridPos[];
  color: MochiColor;
  orientation: 'h' | 'v';
}

export function findMatches(
  grid: Cell[][],
  preferredSwapPositions: GridPos[] = [],
  swapDir?: 'h' | 'v'
): MatchGroup[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const lineRuns: RawRun[] = [];

  const getColor = (r: number, c: number): MochiColor | null => {
    const cell = grid[r]?.[c];
    if (!cell || !cell.active || cell.marshmallow > 0 || !cell.tile) return null;
    if (cell.tile.special === 'rainbow') return null;
    return cell.tile.color;
  };

  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const col = getColor(r, c);
      if (col === null) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < cols && getColor(r, end) === col) end++;
      if (end - c >= 3) {
        const cells: GridPos[] = [];
        for (let k = c; k < end; k++) cells.push({ row: r, col: k });
        lineRuns.push({ cells, color: col, orientation: 'h' });
      }
      c = end;
    }
  }

  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const col = getColor(r, c);
      if (col === null) {
        r++;
        continue;
      }
      let end = r + 1;
      while (end < rows && getColor(end, c) === col) end++;
      if (end - r >= 3) {
        const cells: GridPos[] = [];
        for (let k = r; k < end; k++) cells.push({ row: k, col: c });
        lineRuns.push({ cells, color: col, orientation: 'v' });
      }
      r = end;
    }
  }

  const visited = new Array(lineRuns.length).fill(false);
  const groups: MatchGroup[] = [];
  const lineCovered = new Set<string>();

  for (let i = 0; i < lineRuns.length; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = true;
    const comp: RawRun[] = [];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const run = lineRuns[cur];
      comp.push(run);
      const curKeys = new Set(run.cells.map((p) => posKey(p.row, p.col)));
      for (let j = 0; j < lineRuns.length; j++) {
        if (visited[j] || lineRuns[j].color !== run.color) continue;
        if (lineRuns[j].cells.some((p) => curKeys.has(posKey(p.row, p.col)))) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    const cellMap = new Map<string, GridPos>();
    const counts = new Map<string, number>();
    let maxH = 0;
    let maxV = 0;
    let hasH = false;
    let hasV = false;

    for (const run of comp) {
      if (run.orientation === 'h') {
        hasH = true;
        maxH = Math.max(maxH, run.cells.length);
      } else {
        hasV = true;
        maxV = Math.max(maxV, run.cells.length);
      }
      for (const p of run.cells) {
        const k = posKey(p.row, p.col);
        cellMap.set(k, p);
        lineCovered.add(k);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    }

    const cells = Array.from(cellMap.values());
    let spawnSpecial: SpecialType = 'none';
    if (maxH >= 5 || maxV >= 5) {
      spawnSpecial = 'rainbow';
    } else if (hasH && hasV) {
      spawnSpecial = 'bomb';
    } else if (maxH === 4 || maxV === 4) {
      spawnSpecial = swapDir ? (swapDir === 'h' ? 'lineH' : 'lineV') : maxH === 4 ? 'lineH' : 'lineV';
    }

    let spawnPos = cells[Math.floor(cells.length / 2)];
    const preferred = preferredSwapPositions.find((p) => cellMap.has(posKey(p.row, p.col)));
    if (preferred) {
      spawnPos = preferred;
    } else {
      for (const [k, cnt] of counts.entries()) {
        if (cnt > 1) {
          spawnPos = cellMap.get(k)!;
          break;
        }
      }
    }

    groups.push({ cells, color: comp[0].color, spawnSpecial, spawnPos });
  }

  // 2x2 square -> Homing Honey Bee
  const sqUsed = new Set<string>(lineCovered);
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const col = getColor(r, c);
      if (col === null) continue;
      if (getColor(r, c + 1) === col && getColor(r + 1, c) === col && getColor(r + 1, c + 1) === col) {
        const sq: GridPos[] = [
          { row: r, col: c },
          { row: r, col: c + 1 },
          { row: r + 1, col: c },
          { row: r + 1, col: c + 1 },
        ];
        if (sq.filter((p) => sqUsed.has(posKey(p.row, p.col))).length >= 2) continue;
        const sqMap = new Map(sq.map((p) => [posKey(p.row, p.col), p]));
        sq.forEach((p) => sqUsed.add(posKey(p.row, p.col)));
        const preferred = preferredSwapPositions.find((p) => sqMap.has(posKey(p.row, p.col)));
        groups.push({
          cells: sq,
          color: col,
          spawnSpecial: 'bee',
          spawnPos: preferred ?? sq[0],
        });
      }
    }
  }

  return groups;
}

export function isValidSwap(grid: Cell[][], a: GridPos, b: GridPos): boolean {
  if (!isAdjacent(a, b)) return false;
  const cA = grid[a.row]?.[a.col];
  const cB = grid[b.row]?.[b.col];
  if (!cA || !cB || !cA.active || !cB.active) return false;
  if (cA.marshmallow > 0 || cB.marshmallow > 0 || !cA.tile || !cB.tile) return false;
  if (cA.tile.special === 'rainbow' || cB.tile.special === 'rainbow') return true;
  if (cA.tile.special !== 'none' && cB.tile.special !== 'none') return true;

  const tmp = cA.tile;
  cA.tile = cB.tile;
  cB.tile = tmp;
  const ok = findMatches(grid).length > 0;
  cB.tile = cA.tile;
  cA.tile = tmp;
  return ok;
}

export function findBestHint(grid: Cell[][]): HintMove | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let best: HintMove | null = null;

  const evalPair = (a: GridPos, b: GridPos) => {
    const cA = grid[a.row][a.col];
    const cB = grid[b.row][b.col];
    if (!cA.active || !cB.active || cA.marshmallow > 0 || cB.marshmallow > 0 || !cA.tile || !cB.tile) {
      return;
    }
    const sA = cA.tile.special;
    const sB = cB.tile.special;
    let priority = 0;

    if (sA === 'rainbow' && sB === 'rainbow') priority = 100;
    else if ((sA === 'rainbow' && sB !== 'none') || (sB === 'rainbow' && sA !== 'none')) priority = 90;
    else if (sA !== 'none' && sB !== 'none') priority = 80;
    else if (sA === 'rainbow' || sB === 'rainbow') priority = 65;
    else {
      const tmp = cA.tile;
      cA.tile = cB.tile;
      cB.tile = tmp;
      const matches = findMatches(grid);
      cB.tile = cA.tile;
      cA.tile = tmp;
      if (matches.length === 0) return;
      for (const m of matches) {
        if (m.spawnSpecial === 'rainbow') priority += 55;
        else if (m.spawnSpecial === 'bomb') priority += 40;
        else if (m.spawnSpecial === 'lineH' || m.spawnSpecial === 'lineV') priority += 30;
        else if (m.spawnSpecial === 'bee') priority += 26;
        else priority += 10 + m.cells.length;
      }
    }

    if (priority > 0 && (!best || priority > best.priority)) {
      best = { from: a, to: b, priority };
    }
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols) evalPair({ row: r, col: c }, { row: r, col: c + 1 });
      if (r + 1 < rows) evalPair({ row: r, col: c }, { row: r + 1, col: c });
    }
  }
  return best;
}

export function applyGravityAndRefill(grid: Cell[][], colorCount: number): void {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  // Snapshot original row of every surviving tile so we know exact multi-row fall distance
  const originRowById = new Map<number, number>();
  let hasLuckyTile = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = grid[r][c].tile;
      if (tile) {
        tile.fresh = false;
        tile.dropRows = 0;
        originRowById.set(tile.id, r);
        if (tile.lucky) hasLuckyTile = true;
      }
    }
  }

  let spawnedLucky = false;
  const createRefillTile = (): Tile => {
    const makeLucky = !hasLuckyTile && !spawnedLucky && Math.random() < 0.14;
    if (makeLucky) spawnedLucky = true;
    return makeTile(randomColor(colorCount), 'none', true, 1, makeLucky);
  };

  let passChanged = true;
  let guard = 0;
  while (passChanged && guard < rows + 4) {
    passChanged = false;
    guard++;

    for (let c = 0; c < cols; c++) {
      for (let r = rows - 1; r >= 0; r--) {
        const dest = grid[r][c];
        if (!dest.active || dest.marshmallow > 0 || dest.tile) continue;
        for (let sr = r - 1; sr >= 0; sr--) {
          const src = grid[sr][c];
          if (!src.active) continue;
          if (src.marshmallow > 0) break;
          if (src.tile) {
            dest.tile = { ...src.tile, fresh: true };
            src.tile = null;
            passChanged = true;
            break;
          }
        }
      }
    }

    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const cell = grid[r][c];
        if (!cell.active) continue;
        if (cell.marshmallow > 0) break;
        if (!cell.tile) {
          cell.tile = createRefillTile();
          passChanged = true;
        }
      }
    }

    for (let r = rows - 1; r >= 1; r--) {
      for (let c = 0; c < cols; c++) {
        const dest = grid[r][c];
        if (!dest.active || dest.marshmallow > 0 || dest.tile) continue;
        for (const dc of [-1, 1]) {
          const diag = grid[r - 1]?.[c + dc];
          if (diag && diag.active && diag.marshmallow === 0 && diag.tile) {
            dest.tile = { ...diag.tile, fresh: true };
            diag.tile = null;
            passChanged = true;
            break;
          }
        }
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.active && cell.marshmallow === 0 && !cell.tile) {
        cell.tile = createRefillTile();
      }
    }
  }

  // Compute exact multi-row drop distance for every surviving and newly spawned tile
  for (let c = 0; c < cols; c++) {
    let spawnedInCol = 0;
    for (let r = 0; r < rows; r++) {
      const tile = grid[r][c].tile;
      if (tile && !originRowById.has(tile.id)) {
        spawnedInCol++;
      }
    }
    for (let r = 0; r < rows; r++) {
      const tile = grid[r][c].tile;
      if (!tile) continue;
      const origR = originRowById.get(tile.id);
      if (origR !== undefined) {
        const delta = r - origR;
        tile.dropRows = delta > 0 ? Math.min(6, delta) : 0;
        tile.fresh = delta > 0;
      } else {
        tile.dropRows = Math.min(6, Math.max(1, spawnedInCol));
        tile.fresh = true;
      }
    }
  }
}

export function shuffleBoard(grid: Cell[][], colorCount: number): void {
  const normalCells: Cell[] = [];
  for (const row of grid) {
    for (const cell of row) {
      if (cell.active && cell.marshmallow === 0 && cell.tile && cell.tile.special === 'none') {
        normalCells.push(cell);
      }
    }
  }
  if (normalCells.length < 3) return;

  for (let attempt = 0; attempt < 40; attempt++) {
    const tiles = normalCells.map((c) => c.tile!);
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = tiles[i];
      tiles[i] = tiles[j];
      tiles[j] = tmp;
    }
    for (let i = 0; i < normalCells.length; i++) {
      normalCells[i].tile = { ...tiles[i], fresh: false, dropRows: 0 };
    }
    if (findMatches(grid).length === 0 && findBestHint(grid)) return;
  }

  for (const cell of normalCells) {
    cell.tile!.color = randomColor(colorCount);
  }
  for (const cell of normalCells) {
    if (findMatches(grid).length === 0) break;
    cell.tile!.color = ((cell.tile!.color + 1) % colorCount) as MochiColor;
  }
}

export function getMostAbundantColor(grid: Cell[][], prefer?: MochiColor): MochiColor {
  const counts = new Map<MochiColor, number>();
  for (const row of grid) {
    for (const cell of row) {
      if (cell.active && cell.tile && cell.tile.special !== 'rainbow') {
        counts.set(cell.tile.color, (counts.get(cell.tile.color) ?? 0) + 1);
      }
    }
  }
  if (prefer !== undefined && (counts.get(prefer) ?? 0) >= 3) return prefer;
  let best: MochiColor = 0;
  let max = -1;
  for (const [k, v] of counts.entries()) {
    if (v > max) {
      max = v;
      best = k;
    }
  }
  return best;
}

export function pickBeeTarget(
  grid: Cell[][],
  neededColors: MochiColor[],
  excludes: Set<string>
): GridPos | null {
  const wafers: GridPos[] = [];
  const marshes: GridPos[] = [];
  const colors: GridPos[] = [];
  const others: GridPos[] = [];

  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (!cell.active) continue;
      const k = posKey(r, c);
      if (excludes.has(k)) continue;
      if (cell.wafer > 0 && cell.tile) wafers.push({ row: r, col: c });
      else if (cell.marshmallow > 0) marshes.push({ row: r, col: c });
      else if (cell.tile && neededColors.includes(cell.tile.color)) colors.push({ row: r, col: c });
      else if (cell.tile) others.push({ row: r, col: c });
    }
  }
  const pick = (arr: GridPos[]) => arr[Math.floor(Math.random() * arr.length)];
  if (wafers.length > 0) return pick(wafers);
  if (marshes.length > 0) return pick(marshes);
  if (colors.length > 0) return pick(colors);
  if (others.length > 0) return pick(others);
  return null;
}
