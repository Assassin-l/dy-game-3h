import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../game/audioEngine';
import { createTile, randomColor } from '../game/matchEngine';
import {
  BoardLayout,
  cellCenter,
  computeBoardLayout,
  drawBoardBackdrop,
  drawMochiTile,
  drawVFXLayer,
} from '../game/mochiRenderer';
import {
  BeamEffect,
  Cell,
  FloatingText,
  GridPos,
  MOCHI_PALETTES,
  MochiColor,
  Particle,
  ShockwaveEffect,
} from '../game/types';

interface FeedCardViewProps {
  onEnterLanding: () => void;
  showSafeZone: boolean;
}

const CARD_ROWS = 5;
const CARD_COLS = 5;

/**
 * Curated 5x5 dopamine-first starter layout for the Douyin Feed Card:
 * Guaranteed huge connected cluster + glowing Rainbow Bomb right in the center!
 * Strictly TAP-ONLY (zero vertical swipe conflict with Douyin's video Feed).
 */
function buildCuratedCardBoard(): Cell[][] {
  const layoutPattern: MochiColor[][] = [
    [1, 0, 0, 2, 3],
    [1, 0, 0, 2, 3],
    [4, 0, 0, 2, 4],
    [4, 1, 1, 3, 4],
    [2, 1, 3, 3, 4],
  ];

  const grid: Cell[][] = [];
  for (let r = 0; r < CARD_ROWS; r++) {
    const rowArr: Cell[] = [];
    for (let c = 0; c < CARD_COLS; c++) {
      const color = layoutPattern[r][c];
      const isCenterBomb = r === 1 && c === 2;
      const tile = createTile(color, r, c, isCenterBomb ? 'bomb' : 'none', r);
      tile.scaleX = 0.78;
      tile.scaleY = 1.22;
      tile.velScaleX = 5;
      tile.velScaleY = -5;
      rowArr.push({
        row: r,
        col: c,
        active: true,
        wafer: r >= 1 && r <= 3 && c >= 1 && c <= 3 ? 1 : 0,
        marshmallow: 0,
        tile,
      });
    }
    grid.push(rowArr);
  }
  return grid;
}

function findConnectedCluster(grid: Cell[][], start: GridPos): GridPos[] {
  const startTile = grid[start.row]?.[start.col]?.tile;
  if (!startTile) return [];
  const targetColor = startTile.color;
  const visited = new Set<string>();
  const queue: GridPos[] = [start];
  const result: GridPos[] = [];

  while (queue.length > 0) {
    const p = queue.shift()!;
    const key = `${p.row},${p.col}`;
    if (visited.has(key)) continue;
    const cell = grid[p.row]?.[p.col];
    if (!cell?.tile || cell.tile.color !== targetColor) continue;
    visited.add(key);
    result.push(p);

    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const nr = p.row + dr;
      const nc = p.col + dc;
      if (nr >= 0 && nr < CARD_ROWS && nc >= 0 && nc < CARD_COLS) {
        queue.push({ row: nr, col: nc });
      }
    }
  }
  return result;
}

function findBestCardCluster(grid: Cell[][]): GridPos[] {
  const seen = new Set<string>();
  let best: GridPos[] = [];
  for (let r = 0; r < CARD_ROWS; r++) {
    for (let c = 0; c < CARD_COLS; c++) {
      const k = `${r},${c}`;
      if (seen.has(k) || !grid[r][c].tile) continue;
      const cluster = findConnectedCluster(grid, { row: r, col: c });
      cluster.forEach((p) => seen.add(`${p.row},${p.col}`));
      if (cluster.length > best.length) {
        best = cluster;
      }
    }
  }
  return best;
}

export const FeedCardView: React.FC<FeedCardViewProps> = ({ onEnterLanding, showSafeZone }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tapsDone, setTapsDone] = useState(0);
  const [cardScore, setCardScore] = useState(0);
  const [stressRelief, setStressRelief] = useState(18);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(12860);
  const [resetSeed, setResetSeed] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grid = buildCuratedCardBoard();
    let cssW = 280;
    let cssH = 280;
    let layout: BoardLayout = computeBoardLayout(cssW, cssH, CARD_ROWS, CARD_COLS, 10);
    let elapsed = 0;
    let comboCount = 0;
    let shake = 0;
    let guideCluster = findBestCardCluster(grid);

    const particles: Particle[] = [];
    const beams: BeamEffect[] = [];
    const shockwaves: ShockwaveEffect[] = [];
    const texts: FloatingText[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layout = computeBoardLayout(cssW, cssH, CARD_ROWS, CARD_COLS, 10);
    };
    resize();
    window.addEventListener('resize', resize);

    const refillBoard = () => {
      for (let c = 0; c < CARD_COLS; c++) {
        let writeR = CARD_ROWS - 1;
        for (let r = CARD_ROWS - 1; r >= 0; r--) {
          if (grid[r][c].tile) {
            if (writeR !== r) {
              grid[writeR][c].tile = grid[r][c].tile;
              grid[r][c].tile = null;
            }
            writeR--;
          }
        }
        let spawnIdx = 0;
        for (let r = writeR; r >= 0; r--) {
          spawnIdx++;
          // Gently bias toward neighbor color so connected clusters stay super juicy!
          const belowColor = grid[r + 1]?.[c]?.tile?.color;
          const color =
            belowColor !== undefined && Math.random() < 0.34
              ? belowColor
              : randomColor(4);
          grid[r][c].tile = createTile(color, r, c, 'none', -0.6 - spawnIdx);
        }
      }
      guideCluster = findBestCardCluster(grid);
    };

    const handleTap = (e: PointerEvent) => {
      e.stopPropagation();
      audioEngine.unlock();
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const col = Math.floor((px - layout.boardX) / layout.cellSize);
      const row = Math.floor((py - layout.boardY) / layout.cellSize);
      if (row < 0 || row >= CARD_ROWS || col < 0 || col >= CARD_COLS) return;

      const cell = grid[row][col];
      if (!cell.tile) return;

      const cluster = findConnectedCluster(grid, { row, col });
      const hasBomb = cluster.some((p) => grid[p.row][p.col].tile?.special === 'bomb');

      if (cluster.length < 2 && !hasBomb) {
        audioEngine.playInvalid();
        cell.tile.velScaleX += 6;
        cell.tile.velScaleY -= 6;
        return;
      }

      // Expand blast if bomb is inside cluster!
      const popMap = new Map<string, GridPos>();
      cluster.forEach((p) => popMap.set(`${p.row},${p.col}`, p));
      if (hasBomb) {
        for (const p of cluster) {
          if (grid[p.row][p.col].tile?.special === 'bomb') {
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                const nr = p.row + dr;
                const nc = p.col + dc;
                if (nr >= 0 && nr < CARD_ROWS && nc >= 0 && nc < CARD_COLS) {
                  popMap.set(`${nr},${nc}`, { row: nr, col: nc });
                }
              }
            }
          }
        }
      }

      comboCount++;
      const popList = Array.from(popMap.values());
      const tapCenter = cellCenter({ row, col }, layout);

      if (hasBomb || popList.length >= 6) {
        audioEngine.playBomb();
        shake = 10;
        shockwaves.push({
          x: tapCenter.x,
          y: tapCenter.y,
          radius: 8,
          maxRadius: layout.cellSize * 2.5,
          color: '#FF85A1',
          lineWidth: 6,
          life: 0.35,
          maxLife: 0.35,
        });
      } else {
        audioEngine.playPop(Math.min(7, comboCount), popList.length);
        shake = Math.min(8, 3 + popList.length * 0.6);
      }

      for (const p of popList) {
        const targetCell = grid[p.row][p.col];
        const t = targetCell.tile;
        if (!t) continue;
        const pt = cellCenter(p, layout);
        const pal = MOCHI_PALETTES[t.color];
        if (targetCell.wafer > 0) {
          targetCell.wafer = 0;
          audioEngine.playWaferCrunch();
        }
        targetCell.tile = null;

        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
          const spd = 60 + Math.random() * 145;
          particles.push({
            x: pt.x,
            y: pt.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            size: 4.5 + Math.random() * 4.5,
            color: i % 2 === 0 ? pal.body : '#FFFFFF',
            alpha: 1,
            life: 0.45 + Math.random() * 0.25,
            maxLife: 0.7,
            gravity: 320,
            rotation: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 10,
            shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'heart' : 'circle',
          });
        }
      }

      const gained = popList.length * 80 + (hasBomb ? 260 : 0);
      texts.push({
        x: Math.max(70, Math.min(cssW - 70, tapCenter.x)),
        y: Math.max(40, tapCenter.y - 10),
        text: hasBomb ? '爆浆超解压! 💥' : popList.length >= 4 ? '软糯暴击! ✨' : '好治愈! 🍬',
        subText: `+${gained}`,
        color: '#FFF8B8',
        strokeColor: '#FF4F8B',
        scale: hasBomb ? 1.18 : 1.0,
        life: 0.9,
        maxLife: 0.9,
        vy: -42,
      });

      refillBoard();
      setTapsDone((prev) => prev + 1);
      setCardScore((prev) => prev + gained);
      setStressRelief((prev) => Math.min(100, prev + Math.min(35, popList.length * 6)));
    };

    canvas.addEventListener('pointerdown', handleTap);

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;

      if (shake > 0.1) shake *= Math.pow(0.002, dt);
      else shake = 0;

      // Update tile physics (substepped spring) & falling
      const springSteps = Math.max(1, Math.ceil(dt / 0.016));
      const subDt = dt / springSteps;
      for (let r = 0; r < CARD_ROWS; r++) {
        for (let c = 0; c < CARD_COLS; c++) {
          const t = grid[r][c].tile;
          if (!t) continue;
          for (let s = 0; s < springSteps; s++) {
            const ax = (1 - t.scaleX) * 220 - t.velScaleX * 18;
            const ay = (1 - t.scaleY) * 220 - t.velScaleY * 18;
            t.velScaleX = Math.max(-12, Math.min(12, t.velScaleX + ax * subDt));
            t.velScaleY = Math.max(-12, Math.min(12, t.velScaleY + ay * subDt));
            t.scaleX = Math.max(0.78, Math.min(1.24, t.scaleX + t.velScaleX * subDt));
            t.scaleY = Math.max(0.78, Math.min(1.24, t.scaleY + t.velScaleY * subDt));
          }

          t.x = c;
          if (t.y < r - 0.005) {
            t.vy += 46 * dt;
            t.y += t.vy * dt;
            if (t.y >= r) {
              t.y = r;
              const impact = Math.min(9, t.vy * 0.7);
              t.vy = 0;
              t.velScaleX += impact;
              t.velScaleY -= impact * 0.85;
            }
          } else {
            t.y = r;
            t.vy = 0;
          }

          t.blinkTimer -= dt;
          if (t.blinkTimer <= 0) {
            t.blinkAmount = Math.min(1, t.blinkAmount + dt * 10);
            if (t.blinkTimer <= -0.15) {
              t.blinkAmount = 0;
              t.blinkTimer = 2 + Math.random() * 4;
            }
          }
        }
      }

      // Update VFX
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
        else {
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rotation += p.vRot * dt;
        }
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        if (s.life <= 0) shockwaves.splice(i, 1);
        else {
          const p = 1 - s.life / s.maxLife;
          s.radius = s.maxRadius * (1 - Math.pow(1 - p, 3));
        }
      }
      for (let i = texts.length - 1; i >= 0; i--) {
        const ft = texts[i];
        ft.life -= dt;
        if (ft.life <= 0) texts.splice(i, 1);
        else {
          ft.y += ft.vy * dt;
          ft.vy *= Math.pow(0.2, dt);
        }
      }

      // Render
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.save();
      if (shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * shake * 1.8, (Math.random() - 0.5) * shake * 1.8);
      }
      drawBoardBackdrop(ctx, grid, layout, elapsed, comboCount >= 3);

      const guideSet = new Set(guideCluster.map((p) => `${p.row},${p.col}`));
      for (let r = 0; r < CARD_ROWS; r++) {
        for (let c = 0; c < CARD_COLS; c++) {
          const t = grid[r][c].tile;
          if (!t) continue;
          const cx = layout.boardX + (t.x + 0.5) * layout.cellSize;
          const cy = layout.boardY + (t.y + 0.5) * layout.cellSize;
          drawMochiTile(
            ctx,
            t,
            cx,
            cy,
            layout.cellSize,
            elapsed,
            false,
            guideSet.has(`${r},${c}`),
            comboCount >= 3
          );
        }
      }

      // Crisp bouncing "点我!" kawaii badge on the first tap!
      if (guideCluster.length > 0 && comboCount === 0) {
        const bombCell = guideCluster.find((p) => grid[p.row][p.col].tile?.special === 'bomb')
          ?? guideCluster[Math.floor(guideCluster.length / 2)];
        const pt = cellCenter(bombCell, layout);
        const bob = Math.sin(elapsed * 6.5) * 5;
        ctx.save();
        ctx.translate(pt.x, pt.y + layout.cellSize * 0.56 + bob);

        // Little upward triangle pointer
        ctx.fillStyle = '#FF4D8D';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(-6, -6);
        ctx.lineTo(6, -6);
        ctx.closePath();
        ctx.fill();

        // Glossy pill tag
        ctx.shadowColor = 'rgba(255, 77, 141, 0.45)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#FF4D8D';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-34, -7, 68, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 12px "Fredoka", "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('点我爆浆!', 0, 5.5);
        ctx.restore();
      }

      drawVFXLayer(ctx, particles, beams, shockwaves, [], [], texts, elapsed);
      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', handleTap);
    };
  }, [resetSeed]);

  return (
    <div className="dy-feed-shell">
      {/* Simulated Douyin Top Feed Navigation */}
      <div className="dy-top-bar">
        <span className="dy-tab">商城</span>
        <span className="dy-tab">关注</span>
        <span className="dy-tab dy-tab-active">推荐</span>
      </div>

      {/* Optional Douyin Safe-Area Guide Overlay */}
      {showSafeZone && (
        <div className="dy-safe-overlay" aria-hidden="true">
          <div className="safe-zone-top">顶部状态栏 & 推荐Tab 避让区</div>
          <div className="safe-zone-right">
            <span>右侧点赞/评论区 68pt 避让</span>
          </div>
          <div className="safe-zone-bottom">底部标题 / 音乐 / 进度条避让区</div>
        </div>
      )}

      {/* Center Safe-Area Interactive Interest Card */}
      <div className="dy-card-center">
        <div className="dy-card-panel">
          <div className="dy-card-header">
            <span className="dy-ai-badge">✨ 抖音兴趣卡 · 点一下就解压</span>
            <span className="dy-card-score">🔥 {cardScore}</span>
          </div>

          <h2 className="dy-card-title">糯米团子 · 爆浆连消</h2>
          <p className="dy-card-sub">
            {tapsDone === 0
              ? '点一下发光草莓团子，听听超治愈泡泡音 👇'
              : tapsDone < 3
                ? `已揉爆 ${tapsDone} 次！再点点看连环爆浆~`
                : '解压度已爆表！展开全屏解锁 8 大趣味关卡 ✨'}
          </p>

          {/* Stress Relief Progress Bar */}
          <div className="dy-relief-bar-wrap">
            <span className="dy-relief-label">今日解压指数</span>
            <div className="dy-relief-track">
              <div className="dy-relief-fill" style={{ width: `${stressRelief}%` }} />
            </div>
            <span className="dy-relief-pct">{stressRelief}%</span>
          </div>

          {/* 5x5 Zero-Swipe-Conflict Tap-Only Canvas */}
          <div className="dy-card-canvas-box">
            <canvas ref={canvasRef} className="dy-card-canvas" />
          </div>

          {/* CTA into Full Landing Page */}
          <div className="dy-card-actions">
            <button
              type="button"
              className={`dy-cta-btn ${tapsDone >= 2 ? 'dy-cta-pulse' : ''}`}
              onClick={() => {
                audioEngine.unlock();
                audioEngine.playButton();
                onEnterLanding();
              }}
            >
              <span>🎮 展开全屏 · 玩完整消消乐</span>
              <span className="dy-cta-arrow">→</span>
            </button>
            <button
              type="button"
              className="dy-replay-mini"
              title="重置试玩盘面"
              onClick={() => {
                audioEngine.playButton();
                setTapsDone(0);
                setCardScore(0);
                setStressRelief(18);
                setResetSeed((s) => s + 1);
              }}
            >
              ↺
            </button>
          </div>
        </div>
      </div>

      {/* Simulated Douyin Right Action Column (68px safe zone) */}
      <div className="dy-right-rail">
        <div className="dy-avatar-dot">🐱</div>
        <button
          type="button"
          className={`dy-rail-btn ${liked ? 'liked' : ''}`}
          onClick={() => {
            audioEngine.unlock();
            audioEngine.playSelect();
            setLiked((v) => !v);
            setLikeCount((c) => (liked ? c - 1 : c + 1));
          }}
        >
          <span className="dy-rail-icon">{liked ? '❤️' : '🤍'}</span>
          <span className="dy-rail-num">{(likeCount / 10000).toFixed(1)}w</span>
        </button>
        <div className="dy-rail-btn">
          <span className="dy-rail-icon">💬</span>
          <span className="dy-rail-num">842</span>
        </div>
        <div className="dy-rail-btn">
          <span className="dy-rail-icon">⭐</span>
          <span className="dy-rail-num">3.1k</span>
        </div>
        <div className="dy-rail-btn">
          <span className="dy-rail-icon">↗️</span>
          <span className="dy-rail-num">分享</span>
        </div>
      </div>

      {/* Simulated Douyin Bottom Caption Bar */}
      <div className="dy-bottom-meta">
        <div className="dy-author">@糯米团子甜品屋 · 互动兴趣卡</div>
        <div className="dy-caption">
          压力大就来捏爆软糯小团子🍬 轻点不卡滑动，全屏还能合体彩虹大招！ #解压小游戏 #消消乐
        </div>
        <div className="dy-disclaimer">
          <span>🎵 原声 · 八音盒泡泡音</span>
          <span className="dy-tag-ent">仅供娱乐</span>
        </div>
      </div>
    </div>
  );
};
