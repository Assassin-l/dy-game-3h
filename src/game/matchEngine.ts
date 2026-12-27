import {
  Cell,
  GridPos,
  HintMove,
  LevelConfig,
  MatchGroup,
  MochiColor,
  SpecialType,
  Tile,
} from './types';

let nextTileId = 1;

export function createTile(
  color: MochiColor,
  row: number,
  col: number,
  special: SpecialType = 'none',
  startY?: number
): Tile {
  return {
    id: nextTileId++,
    color,
    special,
    x: col,
    y: startY !== undefined ? startY : row,
    vy: 0,
    scaleX: 1,
    scaleY: 1,
    velScaleX: 0,
    velScaleY: 0,
    rotation: 0,
    alpha: 1,
    wobblePhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.5 + Math.random() * 4.5,
    blinkAmount: 0,
    expression: 'idle',
    highlight: 0,
    spawnAnim: 0,
  };
}

export function randomColor(colorCount: number, exclude: MochiColor[] = []): MochiColor {
  const pool: MochiColor[] = [];
  for (let i = 0; i < colorCount; i++) {
    const c = i as MochiColor;
    if (!exclude.includes(c)) pool.push(c);
  }
  if (pool.length === 0) return (Math.floor(Math.random() * colorCount) as MochiColor);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function isAdjacent(a: GridPos, b: GridPos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function posKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function buildInitialBoard(config: LevelConfig): Cell[][] {
  const { rows, cols, colorCount, mask, wafers, marshmallows, presetSpecials } = config;
  const grid: Cell[][] = [];

  for (let r = 0; r < rows; r++) {
    const rowArr: Cell[] = [];
    for (let c = 0; c < cols; c++) {
      const active = !mask || mask[r]?.[c] !== '#';
      const wChar = wafers?.[r]?.[c];
      const wafer: 0 | 1 | 2 = wChar === '2' ? 2 : wChar === '1' ? 1 : 0;
      const mChar = marshmallows?.[r]?.[c];
      const marshmallow: 0 | 1 | 2 = mChar === '2' ? 2 : mChar === '1' ? 1 : 0;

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

  // Place preset specials first
  if (presetSpecials) {
    for (const ps of presetSpecials) {
      const cell = grid[ps.row]?.[ps.col];
      if (cell && cell.active && cell.marshmallow === 0) {
        const col = ps.color ?? (Math.floor(Math.random() * colorCount) as MochiColor);
        const t = createTile(col, ps.row, ps.col, ps.special, ps.row);
        t.scaleX = 0.72;
        t.scaleY = 1.28;
        t.velScaleX = 6;
        t.velScaleY = -6;
        cell.tile = t;
      }
    }
  }

  // Fill remaining cells avoiding immediate 3-in-a-row or 2x2
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (!cell.active || cell.marshmallow > 0 || cell.tile) continue;

      const forbidden: MochiColor[] = [];
      // Left 2
      if (c >= 2) {
        const t1 = grid[r][c - 1].tile;
        const t2 = grid[r][c - 2].tile;
        if (t1 && t2 && t1.special !== 'rainbow' && t2.special !== 'rainbow' && t1.color === t2.color) {
          forbidden.push(t1.color);
        }
      }
      // Up 2
      if (r >= 2) {
        const t1 = grid[r - 1][c].tile;
        const t2 = grid[r - 2][c].tile;
        if (t1 && t2 && t1.special !== 'rainbow' && t2.special !== 'rainbow' && t1.color === t2.color) {
          forbidden.push(t1.color);
        }
      }
      // Top-left 2x2 avoidance
      if (r >= 1 && c >= 1) {
        const tl = grid[r - 1][c - 1].tile;
        const t = grid[r - 1][c].tile;
        const l = grid[r][c - 1].tile;
        if (
          tl && t && l &&
          tl.special !== 'rainbow' && t.special !== 'rainbow' && l.special !== 'rainbow' &&
          tl.color === t.color && t.color === l.color
        ) {
          forbidden.push(tl.color);
        }
      }

      const chosen = randomColor(colorCount, forbidden);
      const t = createTile(chosen, r, c, 'none', r);
      const wave = 0.22 + ((r + c) % 4) * 0.04;
      t.scaleX = 1 - wave;
      t.scaleY = 1 + wave;
      t.velScaleX = 5.5;
      t.velScaleY = -5.5;
      cell.tile = t;
    }
  }

  // Guarantee at least one valid move
  if (!findBestHint(grid)) {
    shuffleBoardTiles(grid, colorCount);
  }

  return grid;
}

interface RawRun {
  cells: GridPos[];
  color: MochiColor;
  orientation: 'h' | 'v' | 'square';
}

/**
 * Finds all valid match groups (3+, 4, 5, L/T, and 2x2 squares)
 * and decides which special each group creates.
 */
export function findMatches(
  grid: Cell[][],
  preferredSwapPositions: GridPos[] = [],
  swapDirection?: 'h' | 'v'
): MatchGroup[] {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const lineRuns: RawRun[] = [];

  const getMatchColor = (r: number, c: number): MochiColor | null => {
    const cell = grid[r]?.[c];
    if (!cell || !cell.active || cell.marshmallow > 0 || !cell.tile) return null;
    if (cell.tile.special === 'rainbow') return null;
    return cell.tile.color;
  };

  // Horizontal runs
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const color = getMatchColor(r, c);
      if (color === null) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < cols && getMatchColor(r, end) === color) {
        end++;
      }
      if (end - c >= 3) {
        const cells: GridPos[] = [];
        for (let k = c; k < end; k++) cells.push({ row: r, col: k });
        lineRuns.push({ cells, color, orientation: 'h' });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const color = getMatchColor(r, c);
      if (color === null) {
        r++;
        continue;
      }
      let end = r + 1;
      while (end < rows && getMatchColor(end, c) === color) {
        end++;
      }
      if (end - r >= 3) {
        const cells: GridPos[] = [];
        for (let k = r; k < end; k++) cells.push({ row: k, col: c });
        lineRuns.push({ cells, color, orientation: 'v' });
      }
      r = end;
    }
  }

  // Merge intersecting line runs of the same color via BFS
  const visited = new Array(lineRuns.length).fill(false);
  const groups: MatchGroup[] = [];
  const lineCoveredKeys = new Set<string>();

  for (let i = 0; i < lineRuns.length; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = true;
    const component: RawRun[] = [];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const run = lineRuns[cur];
      component.push(run);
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
    let maxH = 0;
    let maxV = 0;
    let hasH = false;
    let hasV = false;
    const keyCounts = new Map<string, number>();

    for (const run of component) {
      if (run.orientation === 'h') {
        hasH = true;
        maxH = Math.max(maxH, run.cells.length);
      } else if (run.orientation === 'v') {
        hasV = true;
        maxV = Math.max(maxV, run.cells.length);
      }
      for (const p of run.cells) {
        const k = posKey(p.row, p.col);
        cellMap.set(k, p);
        lineCoveredKeys.add(k);
        keyCounts.set(k, (keyCounts.get(k) ?? 0) + 1);
      }
    }

    const cells = Array.from(cellMap.values());
    let spawnSpecial: SpecialType = 'none';
    if (maxH >= 5 || maxV >= 5) {
      spawnSpecial = 'rainbow';
    } else if (hasH && hasV) {
      spawnSpecial = 'bomb';
    } else if (maxH === 4 || maxV === 4) {
      if (swapDirection) {
        spawnSpecial = swapDirection === 'h' ? 'lineH' : 'lineV';
      } else {
        spawnSpecial = maxH === 4 ? 'lineH' : 'lineV';
      }
    }

    // Choose spawn position: player's swapped tile > intersection > middle cell
    let spawnPos = cells[Math.floor(cells.length / 2)];
    const preferred = preferredSwapPositions.find((p) => cellMap.has(posKey(p.row, p.col)));
    if (preferred) {
      spawnPos = preferred;
    } else {
      for (const [k, count] of keyCounts.entries()) {
        if (count > 1) {
          spawnPos = cellMap.get(k)!;
          break;
        }
      }
    }

    groups.push({
      cells,
      color: component[0].color,
      spawnSpecial,
      spawnPos,
    });
  }

  // Detect 2x2 squares -> spawn adorable Homing Bee!
  const squareUsedKeys = new Set<string>(lineCoveredKeys);
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const color = getMatchColor(r, c);
      if (color === null) continue;
      if (
        getMatchColor(r, c + 1) === color &&
        getMatchColor(r + 1, c) === color &&
        getMatchColor(r + 1, c + 1) === color
      ) {
        const sqCells: GridPos[] = [
          { row: r, col: c },
          { row: r, col: c + 1 },
          { row: r + 1, col: c },
          { row: r + 1, col: c + 1 },
        ];
        // Skip if all 4 cells are already part of a bigger line special
        const overlapCount = sqCells.filter((p) => squareUsedKeys.has(posKey(p.row, p.col))).length;
        if (overlapCount >= 2) continue;

        const sqMap = new Map(sqCells.map((p) => [posKey(p.row, p.col), p]));
        sqCells.forEach((p) => squareUsedKeys.add(posKey(p.row, p.col)));
        const preferred = preferredSwapPositions.find((p) => sqMap.has(posKey(p.row, p.col)));
        const spawnPos = preferred ?? sqCells[0];

        groups.push({
          cells: sqCells,
          color,
          spawnSpecial: 'bee',
          spawnPos,
        });
      }
    }
  }

  return groups;
}

/**
 * Checks whether swapping posA and posB is a legal move
 * (either involves a special combo / rainbow, or produces at least 1 match).
 */
export function isValidSwap(grid: Cell[][], a: GridPos, b: GridPos): boolean {
  if (!isAdjacent(a, b)) return false;
  const cellA = grid[a.row]?.[a.col];
  const cellB = grid[b.row]?.[b.col];
  if (!cellA || !cellB || !cellA.active || !cellB.active) return false;
  if (cellA.marshmallow > 0 || cellB.marshmallow > 0) return false;
  if (!cellA.tile || !cellB.tile) return false;

  // Rainbow + anything is ALWAYS valid!
  if (cellA.tile.special === 'rainbow' || cellB.tile.special === 'rainbow') return true;
  // Special + Special is ALWAYS valid!
  if (cellA.tile.special !== 'none' && cellB.tile.special !== 'none') return true;

  // Temporarily swap and test matches
  const tmp = cellA.tile;
  cellA.tile = cellB.tile;
  cellB.tile = tmp;
  const matches = findMatches(grid);
  cellB.tile = cellA.tile;
  cellA.tile = tmp;

  return matches.length > 0;
}

/**
 * Finds the best available move for the smart hint system (prefers combos & 4/5 matches!).
 */
export function findBestHint(grid: Cell[][]): HintMove | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let best: HintMove | null = null;

  const evaluatePair = (a: GridPos, b: GridPos) => {
    const cellA = grid[a.row][a.col];
    const cellB = grid[b.row][b.col];
    if (!cellA.active || !cellB.active) return;
    if (cellA.marshmallow > 0 || cellB.marshmallow > 0) return;
    if (!cellA.tile || !cellB.tile) return;

    const spA = cellA.tile.special;
    const spB = cellB.tile.special;
    let priority = 0;

    if (spA === 'rainbow' && spB === 'rainbow') {
      priority = 100;
    } else if ((spA === 'rainbow' && spB !== 'none') || (spB === 'rainbow' && spA !== 'none')) {
      priority = 90;
    } else if (spA !== 'none' && spB !== 'none') {
      priority = 80;
    } else if (spA === 'rainbow' || spB === 'rainbow') {
      priority = 65;
    } else {
      const tmp = cellA.tile;
      cellA.tile = cellB.tile;
      cellB.tile = tmp;
      const matches = findMatches(grid);
      cellB.tile = cellA.tile;
      cellA.tile = tmp;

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
      if (c + 1 < cols) evaluatePair({ row: r, col: c }, { row: r, col: c + 1 });
      if (r + 1 < rows) evaluatePair({ row: r, col: c }, { row: r + 1, col: c });
    }
  }

  return best;
}

/**
 * Applies smooth gravity + diagonal slide around marshmallows + top refill.
 * Returns true if any tile moved or was spawned.
 */
export function applyGravityAndRefill(grid: Cell[][], colorCount: number): boolean {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  let changed = false;

  // Iterate until board settles (handles vertical drops + diagonal slide past marshmallows)
  let passChanged = true;
  let guard = 0;
  while (passChanged && guard < rows + 4) {
    passChanged = false;
    guard++;

    // 1. Vertical column drop
    for (let c = 0; c < cols; c++) {
      for (let r = rows - 1; r >= 0; r--) {
        const dest = grid[r][c];
        if (!dest.active || dest.marshmallow > 0 || dest.tile) continue;

        // Look up in same column until hitting a marshmallow blocker
        for (let sr = r - 1; sr >= 0; sr--) {
          const src = grid[sr][c];
          if (!src.active) continue;
          if (src.marshmallow > 0) break; // blocked above
          if (src.tile) {
            dest.tile = src.tile;
            src.tile = null;
            passChanged = true;
            changed = true;
            break;
          }
        }
      }
    }

    // 2. Top refill into highest open active cells per column
    for (let c = 0; c < cols; c++) {
      let spawnStack = 0;
      for (let r = 0; r < rows; r++) {
        const cell = grid[r][c];
        if (!cell.active) continue;
        if (cell.marshmallow > 0) break; // blocked below top by marshmallow
        if (!cell.tile) {
          spawnStack++;
          const col = randomColor(colorCount);
          const startY = -0.8 - spawnStack * 1.05;
          cell.tile = createTile(col, r, c, 'none', startY);
          passChanged = true;
          changed = true;
        }
      }
    }

    // 3. Diagonal slide around marshmallows into still-empty pockets
    for (let r = rows - 1; r >= 1; r--) {
      for (let c = 0; c < cols; c++) {
        const dest = grid[r][c];
        if (!dest.active || dest.marshmallow > 0 || dest.tile) continue;

        const dirs = Math.random() < 0.5 ? [-1, 1] : [1, -1];
        for (const dc of dirs) {
          const nc = c + dc;
          const diag = grid[r - 1]?.[nc];
          if (diag && diag.active && diag.marshmallow === 0 && diag.tile) {
            dest.tile = diag.tile;
            diag.tile = null;
            passChanged = true;
            changed = true;
            break;
          }
        }
      }
    }
  }

  // Final safety: if an isolated pocket exists (completely walled by marshmallows), fill directly
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.active && cell.marshmallow === 0 && !cell.tile) {
        cell.tile = createTile(randomColor(colorCount), r, c, 'none', r - 1.2);
        changed = true;
      }
    }
  }

  return changed;
}

/**
 * Shuffles regular tiles on the board until no immediate matches exist AND a valid move exists.
 */
export function shuffleBoardTiles(grid: Cell[][], colorCount: number): void {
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
    // Fisher-Yates shuffle of tile references
    const tiles = normalCells.map((c) => c.tile!);
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = tiles[i];
      tiles[i] = tiles[j];
      tiles[j] = tmp;
    }
    for (let i = 0; i < normalCells.length; i++) {
      normalCells[i].tile = tiles[i];
      tiles[i].scaleX = 0.65;
      tiles[i].scaleY = 1.35;
    }

    if (findMatches(grid).length === 0 && findBestHint(grid)) {
      return;
    }
  }

  // Guaranteed fallback: craft an explicit 3-match swap opportunity cleanly
  for (const cell of normalCells) {
    cell.tile!.color = randomColor(colorCount);
  }
  // Strip accidental matches
  for (const cell of normalCells) {
    if (findMatches(grid).length === 0) break;
    cell.tile!.color = ((cell.tile!.color + 1) % colorCount) as MochiColor;
  }
  if (!findBestHint(grid) && normalCells.length >= 4) {
    // Find 4 nearby tiles to guarantee at least one valid swap
    const targetColor = normalCells[0].tile!.color;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[0].length - 2; c++) {
        const a = grid[r][c];
        const b = grid[r][c + 1];
        const d = grid[r + 1]?.[c + 2];
        const e = grid[r][c + 2];
        if (
          a.tile?.special === 'none' &&
          b.tile?.special === 'none' &&
          d?.tile?.special === 'none' &&
          e.tile?.special === 'none'
        ) {
          a.tile.color = targetColor;
          b.tile.color = targetColor;
          d.tile.color = targetColor;
          e.tile.color = ((targetColor + 1) % colorCount) as MochiColor;
          return;
        }
      }
    }
  }
}

/**
 * Picks the highest-priority target cell for a Homing Bee to strike!
 */
export function pickBeeTarget(
  grid: Cell[][],
  neededColors: MochiColor[],
  excludeKeys: Set<string> = new Set()
): GridPos | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  const marshTargets: GridPos[] = [];
  const waferTargets: GridPos[] = [];
  const colorTargets: GridPos[] = [];
  const fallbackTargets: GridPos[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (!cell.active) continue;
      const k = posKey(r, c);
      if (excludeKeys.has(k)) continue;

      if (cell.marshmallow > 0) {
        marshTargets.push({ row: r, col: c });
      } else if (cell.wafer > 0 && cell.tile) {
        waferTargets.push({ row: r, col: c });
      } else if (cell.tile && neededColors.includes(cell.tile.color)) {
        colorTargets.push({ row: r, col: c });
      } else if (cell.tile) {
        fallbackTargets.push({ row: r, col: c });
      }
    }
  }

  const pickRandom = (arr: GridPos[]) => arr[Math.floor(Math.random() * arr.length)];
  if (waferTargets.length > 0) return pickRandom(waferTargets);
  if (marshTargets.length > 0) return pickRandom(marshTargets);
  if (colorTargets.length > 0) return pickRandom(colorTargets);
  if (fallbackTargets.length > 0) return pickRandom(fallbackTargets);
  return null;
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
  if (prefer !== undefined && (counts.get(prefer) ?? 0) >= 3) {
    return prefer;
  }
  let bestColor: MochiColor = 0;
  let bestCount = -1;
  for (const [col, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestColor = col;
    }
  }
  return bestColor;
}
