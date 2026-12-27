import {
  BeamEffect,
  Cell,
  FloatingText,
  FlyingOrb,
  GridPos,
  HintMove,
  HomingBeeEffect,
  MOCHI_PALETTES,
  MochiColor,
  MochiExpression,
  Particle,
  ShockwaveEffect,
  Tile,
} from './types';

export interface BoardLayout {
  boardX: number;
  boardY: number;
  cellSize: number;
  boardWidth: number;
  boardHeight: number;
  rows: number;
  cols: number;
}

export function computeBoardLayout(
  canvasWidth: number,
  canvasHeight: number,
  rows: number,
  cols: number,
  padding = 14
): BoardLayout {
  const availW = canvasWidth - padding * 2;
  const availH = canvasHeight - padding * 2;
  const cellSize = Math.floor(Math.min(availW / cols, availH / rows));
  const boardWidth = cellSize * cols;
  const boardHeight = cellSize * rows;
  const boardX = Math.floor((canvasWidth - boardWidth) / 2);
  const boardY = Math.floor((canvasHeight - boardHeight) / 2);

  return { boardX, boardY, cellSize, boardWidth, boardHeight, rows, cols };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rotation = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(size * 0.65, -size * 0.35, size * 1.15, size * 0.4, 0, size * 1.05);
  ctx.bezierCurveTo(-size * 1.15, size * 0.4, -size * 0.65, -size * 0.35, 0, size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the cozy dessert tray backdrop and each active board slot + wafer layers
 */
export function drawBoardBackdrop(
  ctx: CanvasRenderingContext2D,
  grid: Cell[][],
  layout: BoardLayout,
  time: number,
  feverActive: boolean
): void {
  const { boardX, boardY, cellSize, boardWidth, boardHeight } = layout;

  // Cozy cream wooden tray behind the entire grid
  ctx.save();
  const trayPad = 10;
  ctx.shadowColor = feverActive ? 'rgba(255, 130, 185, 0.38)' : 'rgba(182, 118, 135, 0.22)';
  ctx.shadowBlur = feverActive ? 26 : 18;
  ctx.shadowOffsetY = 8;

  const trayGrad = ctx.createLinearGradient(
    boardX - trayPad,
    boardY - trayPad,
    boardX + boardWidth + trayPad,
    boardY + boardHeight + trayPad
  );
  if (feverActive) {
    trayGrad.addColorStop(0, '#FFF2F9');
    trayGrad.addColorStop(0.5, '#FFF8E7');
    trayGrad.addColorStop(1, '#F3F0FF');
  } else {
    trayGrad.addColorStop(0, 'rgba(255, 251, 247, 0.94)');
    trayGrad.addColorStop(1, 'rgba(255, 239, 244, 0.94)');
  }
  drawRoundedRect(
    ctx,
    boardX - trayPad,
    boardY - trayPad,
    boardWidth + trayPad * 2,
    boardHeight + trayPad * 2,
    24
  );
  ctx.fillStyle = trayGrad;
  ctx.fill();

  // Tray cream border
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = feverActive ? 3.5 : 3;
  ctx.strokeStyle = feverActive
    ? `hsl(${(time * 90) % 360}, 92%, 75%)`
    : 'rgba(255, 200, 214, 0.85)';
  ctx.stroke();
  ctx.restore();

  // Draw individual slots + wafer layers
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (!cell.active) continue;

      const x = boardX + c * cellSize;
      const y = boardY + r * cellSize;
      const pad = 2.5;
      const isAlt = (r + c) % 2 === 0;

      // Soft pastel checkerboard slot
      drawRoundedRect(ctx, x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2, cellSize * 0.24);
      ctx.fillStyle = isAlt ? 'rgba(255, 228, 236, 0.55)' : 'rgba(255, 241, 230, 0.65)';
      ctx.fill();

      // Inner soft edge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Crispy Wafer / Double Caramel Pudding beneath tile
      if (cell.wafer === 1 || cell.wafer === 2) {
        drawWaferLayer(ctx, x + pad + 1, y + pad + 1, cellSize - (pad + 1) * 2, cell.wafer, time);
      }
    }
  }
}

function drawWaferLayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  level: 1 | 2,
  time: number
): void {
  ctx.save();
  const radius = size * 0.22;
  drawRoundedRect(ctx, x, y, size, size, radius);

  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  if (level === 2) {
    grad.addColorStop(0, '#FFB85C');
    grad.addColorStop(0.5, '#F28E36');
    grad.addColorStop(1, '#D86B1F');
  } else {
    grad.addColorStop(0, '#FFE2A8');
    grad.addColorStop(1, '#F5BD6E');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Waffle grid lines
  ctx.save();
  drawRoundedRect(ctx, x + 2, y + 2, size - 4, size - 4, radius * 0.8);
  ctx.clip();
  ctx.strokeStyle = level === 2 ? 'rgba(135, 58, 12, 0.35)' : 'rgba(196, 125, 42, 0.34)';
  ctx.lineWidth = 1.6;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + step * i, y);
    ctx.lineTo(x + step * i, y + size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y + step * i);
    ctx.lineTo(x + size, y + step * i);
    ctx.stroke();
  }

  // Glossy caramel pudding shimmer for level 2
  if (level === 2) {
    const shimmer = 0.25 + 0.12 * Math.sin(time * 3.5 + x * 0.05);
    ctx.fillStyle = `rgba(255, 250, 220, ${shimmer})`;
    ctx.beginPath();
    ctx.ellipse(x + size * 0.35, y + size * 0.26, size * 0.26, size * 0.12, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp golden crust rim
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.strokeStyle = level === 2 ? '#BA5414' : '#DC9742';
  ctx.lineWidth = level === 2 ? 2.4 : 1.8;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a fluffy kawaii Marshmallow blocker
 */
export function drawMarshmallow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  level: 1 | 2,
  time: number
): void {
  ctx.save();
  const bob = Math.sin(time * 2.8 + cx * 0.04) * 1.4;
  ctx.translate(cx, cy + bob);
  const r = size * 0.42;

  // Soft pillow drop shadow
  ctx.fillStyle = 'rgba(182, 130, 152, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.82, r * 0.88, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy cloud puff silhouette
  const bodyGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.15);
  bodyGrad.addColorStop(0, '#FFFFFF');
  bodyGrad.addColorStop(0.72, '#FFF5F8');
  bodyGrad.addColorStop(1, '#F2DDE6');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#E6C2D1';
  ctx.lineWidth = 2;

  ctx.beginPath();
  const puffs = [
    { x: -r * 0.42, y: -r * 0.22, rad: r * 0.48 },
    { x: r * 0.42, y: -r * 0.22, rad: r * 0.48 },
    { x: 0, y: -r * 0.35, rad: r * 0.54 },
    { x: -r * 0.44, y: r * 0.24, rad: r * 0.46 },
    { x: r * 0.44, y: r * 0.24, rad: r * 0.46 },
    { x: 0, y: r * 0.3, rad: r * 0.55 },
  ];
  for (const p of puffs) {
    ctx.moveTo(p.x + p.rad, p.y);
    ctx.arc(p.x, p.y, p.rad, 0, Math.PI * 2);
  }
  ctx.fill();

  // Outer smooth pillow body to hide inner seams
  drawRoundedRect(ctx, -r * 0.86, -r * 0.72, r * 1.72, r * 1.48, r * 0.65);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.stroke();

  // Strawberry glaze cap for level 2 marshmallow!
  if (level === 2) {
    ctx.fillStyle = '#FF8DB3';
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.22);
    ctx.quadraticCurveTo(-r * 0.72, -r * 0.84, 0, -r * 0.82);
    ctx.quadraticCurveTo(r * 0.72, -r * 0.84, r * 0.78, -r * 0.22);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.02, r * 0.26, -r * 0.25);
    ctx.quadraticCurveTo(0, -r * 0.02, -r * 0.26, -r * 0.25);
    ctx.quadraticCurveTo(-r * 0.5, -r * 0.02, -r * 0.78, -r * 0.22);
    ctx.closePath();
    ctx.fill();

    // Cute rainbow sugar sprinkles on glaze
    const sprinkles = [
      { x: -r * 0.36, y: -r * 0.52, c: '#FFF59D', a: 0.5 },
      { x: r * 0.05, y: -r * 0.6, c: '#A5F3FC', a: -0.4 },
      { x: r * 0.36, y: -r * 0.48, c: '#FEF08A', a: 0.7 },
    ];
    for (const sp of sprinkles) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.a);
      ctx.fillStyle = sp.c;
      drawRoundedRect(ctx, -r * 0.12, -r * 0.04, r * 0.24, r * 0.08, r * 0.04);
      ctx.fill();
      ctx.restore();
    }
  }

  // Cute sleepy marshmallow face (u ◡ u)
  ctx.strokeStyle = '#7E5C6B';
  ctx.lineWidth = Math.max(1.6, r * 0.09);
  ctx.lineCap = 'round';
  // Left sleepy eye
  ctx.beginPath();
  ctx.arc(-r * 0.28, r * 0.14, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Right sleepy eye
  ctx.beginPath();
  ctx.arc(r * 0.28, r * 0.14, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Tiny cute mouth
  ctx.beginPath();
  ctx.arc(0, r * 0.24, r * 0.08, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(255, 140, 175, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.46, r * 0.25, r * 0.13, r * 0.08, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.46, r * 0.25, r * 0.13, r * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a single bespoke, squishy kawaii Mochi Critter!
 */
export function drawMochiTile(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  cx: number,
  cy: number,
  cellSize: number,
  time: number,
  isSelected: boolean,
  isHinted: boolean,
  feverActive: boolean
): void {
  const palette = MOCHI_PALETTES[tile.color];
  const radius = cellSize * 0.405;

  // Idle subtle breathing & giggle
  const breathe = Math.sin(time * 2.6 + tile.wobblePhase) * 0.024;
  let sx = tile.scaleX * (1 + breathe);
  let sy = tile.scaleY * (1 - breathe);
  let offsetY = Math.sin(time * 2.6 + tile.wobblePhase) * 1.1;
  let rot = tile.rotation;

  if (isSelected) {
    const pulse = Math.sin(time * 10) * 0.055;
    sx *= 1.1 + pulse;
    sy *= 1.1 - pulse;
    offsetY -= 3.5 + Math.abs(Math.sin(time * 7)) * 3;
  } else if (isHinted) {
    const hop = Math.abs(Math.sin(time * 5.2));
    sx *= 1 + (1 - hop) * 0.08;
    sy *= 1 + hop * 0.09;
    offsetY -= hop * 5.5;
    rot += Math.sin(time * 10.4) * 0.08;
  }

  if (tile.special === 'bomb') {
    const pulse = Math.sin(time * 7.5 + tile.wobblePhase) * 0.055;
    sx *= 1.03 + pulse;
    sy *= 1.03 - pulse;
  }

  ctx.save();
  ctx.globalAlpha = tile.alpha;
  ctx.translate(cx, cy + offsetY);

  // Selected halo ring
  if (isSelected) {
    ctx.save();
    ctx.strokeStyle = '#FF6B9D';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(255, 107, 157, 0.55)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.16 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (isHinted) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 200, 60, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft mochi ground shadow (stays grounded slightly below)
  ctx.fillStyle = 'rgba(130, 82, 98, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.88, radius * 0.78 * sx, radius * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(rot);
  ctx.scale(sx, sy);

  // Draw Special BACK effects (Bomb aura / Bee wings / Rainbow halo)
  if (tile.special === 'bomb') {
    drawBombAura(ctx, radius, time);
  } else if (tile.special === 'bee') {
    drawBeeWings(ctx, radius, time);
  } else if (tile.special === 'rainbow') {
    drawRainbowMochi(ctx, radius, time, tile.expression);
    ctx.restore();
    return;
  }

  // Draw Animal Ears / Crest BEHIND body
  drawMochiEars(ctx, tile.color, radius, time, tile.wobblePhase);

  // Plump Daifuku Mochi Body (slightly squished soft trapezoid-oval)
  const bodyGrad = ctx.createRadialGradient(
    -radius * 0.3,
    -radius * 0.38,
    radius * 0.1,
    0,
    radius * 0.08,
    radius * 1.18
  );
  bodyGrad.addColorStop(0, palette.bodyLight);
  bodyGrad.addColorStop(0.58, palette.body);
  bodyGrad.addColorStop(1, palette.bodyDark);

  drawDaifukuPath(ctx, radius);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Subtle cream rim outline for crisp readability
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Glossy pudding highlight bubble top-left
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.32, -radius * 0.42, radius * 0.25, radius * 0.13, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-radius * 0.52, -radius * 0.22, radius * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Special Striped Cream Rocket overlay (clipped inside body!)
  if (tile.special === 'lineH' || tile.special === 'lineV') {
    drawRocketStripes(ctx, radius, tile.special, time);
  }

  // Draw Character Face Details
  const expr: MochiExpression =
    tile.expression !== 'idle'
      ? tile.expression
      : isSelected || feverActive
        ? 'excited'
        : isHinted
          ? 'happy'
          : 'idle';

  drawMochiFace(ctx, tile.color, radius, expr, tile.blinkAmount, feverActive);

  // Special FRONT badges (arrows / fuse / honey crown)
  if (tile.special === 'lineH' || tile.special === 'lineV') {
    drawRocketArrows(ctx, radius, tile.special, time);
  } else if (tile.special === 'bomb') {
    drawBombFuse(ctx, radius, time);
  } else if (tile.special === 'bee') {
    drawBeeCrown(ctx, radius, time);
  }

  ctx.restore();
}

function drawDaifukuPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.88);
  ctx.bezierCurveTo(r * 0.78, -r * 0.88, r * 1.04, -r * 0.22, r * 0.96, r * 0.34);
  ctx.bezierCurveTo(r * 0.9, r * 0.82, r * 0.48, r * 0.92, 0, r * 0.92);
  ctx.bezierCurveTo(-r * 0.48, r * 0.92, -r * 0.9, r * 0.82, -r * 0.96, r * 0.34);
  ctx.bezierCurveTo(-r * 1.04, -r * 0.22, -r * 0.78, -r * 0.88, 0, -r * 0.88);
  ctx.closePath();
}

function drawMochiEars(
  ctx: CanvasRenderingContext2D,
  color: MochiColor,
  r: number,
  time: number,
  phase: number
): void {
  const pal = MOCHI_PALETTES[color];
  const wiggle = Math.sin(time * 3.4 + phase) * 0.06;

  if (color === 0) {
    // Strawberry Bunny: cute tall pastel bunny ears + tiny strawberry leaf!
    ctx.save();
    // Left ear
    ctx.save();
    ctx.translate(-r * 0.36, -r * 0.74);
    ctx.rotate(-0.22 + wiggle);
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.26, r * 0.2, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.24, r * 0.1, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Right ear
    ctx.save();
    ctx.translate(r * 0.36, -r * 0.74);
    ctx.rotate(0.26 - wiggle);
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.24, r * 0.2, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.22, r * 0.1, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tiny green strawberry leaf crown
    ctx.fillStyle = '#6BD47F';
    ctx.beginPath();
    ctx.ellipse(-r * 0.1, -r * 0.92, r * 0.16, r * 0.08, -0.45, 0, Math.PI * 2);
    ctx.ellipse(r * 0.1, -r * 0.92, r * 0.16, r * 0.08, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (color === 1) {
    // Matcha Frog: cute round top eye domes + tiny sprout leaf!
    ctx.save();
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.arc(-r * 0.44, -r * 0.66, r * 0.3, 0, Math.PI * 2);
    ctx.arc(r * 0.44, -r * 0.66, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bodyLight;
    ctx.beginPath();
    ctx.arc(-r * 0.46, -r * 0.7, r * 0.15, 0, Math.PI * 2);
    ctx.arc(r * 0.42, -r * 0.7, r * 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Sprout stem + tiny leaf
    ctx.strokeStyle = '#389955';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.quadraticCurveTo(r * 0.04, -r * 1.05, r * 0.14, -r * 1.12);
    ctx.stroke();
    ctx.fillStyle = '#92EE88';
    ctx.beginPath();
    ctx.ellipse(r * 0.2, -r * 1.12, r * 0.16, r * 0.09, -0.3 + wiggle, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (color === 2) {
    // Mango Chick: fluffy golden crest feather tuft!
    ctx.save();
    ctx.fillStyle = '#FFB732';
    ctx.beginPath();
    ctx.ellipse(-r * 0.08, -r * 0.96, r * 0.13, r * 0.22, -0.35 + wiggle, 0, Math.PI * 2);
    ctx.ellipse(r * 0.1, -r * 0.94, r * 0.11, r * 0.18, 0.35 - wiggle, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (color === 3) {
    // Blueberry Bear: plump round bear ears with cream inner circles
    ctx.save();
    const earPositions = [-r * 0.58, r * 0.58];
    for (const ex of earPositions) {
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.arc(ex, -r * 0.64, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(ex, -r * 0.64, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (color === 4) {
    // Taro Kitty: perky triangular cat ears with soft pink inner ears
    ctx.save();
    // Left cat ear
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.35);
    ctx.lineTo(-r * 0.56, -r * 1.06);
    ctx.lineTo(-r * 0.12, -r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFC2DC';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.48);
    ctx.lineTo(-r * 0.52, -r * 0.9);
    ctx.lineTo(-r * 0.24, -r * 0.74);
    ctx.closePath();
    ctx.fill();

    // Right cat ear
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.moveTo(r * 0.72, -r * 0.35);
    ctx.lineTo(r * 0.56, -r * 1.06);
    ctx.lineTo(r * 0.12, -r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFC2DC';
    ctx.beginPath();
    ctx.moveTo(r * 0.6, -r * 0.48);
    ctx.lineTo(r * 0.52, -r * 0.9);
    ctx.lineTo(r * 0.24, -r * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (color === 5) {
    // Caramel Shiba: crisp rounded-triangle shiba ears
    ctx.save();
    for (const sign of [-1, 1]) {
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.moveTo(sign * r * 0.76, -r * 0.32);
      ctx.quadraticCurveTo(sign * r * 0.68, -r * 1.1, sign * r * 0.46, -r * 1.02);
      ctx.lineTo(sign * r * 0.15, -r * 0.76);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFF0DC';
      ctx.beginPath();
      ctx.moveTo(sign * r * 0.64, -r * 0.46);
      ctx.lineTo(sign * r * 0.5, -r * 0.88);
      ctx.lineTo(sign * r * 0.28, -r * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMochiFace(
  ctx: CanvasRenderingContext2D,
  color: MochiColor,
  r: number,
  expression: MochiExpression,
  blinkAmount: number,
  feverActive: boolean
): void {
  const pal = MOCHI_PALETTES[color];

  // Cream lower-face mask for Shiba & Bear snout
  if (color === 5) {
    ctx.fillStyle = 'rgba(255, 246, 232, 0.92)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.36, r * 0.62, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cute Shiba maro eyebrows!
    ctx.fillStyle = '#FFF5E4';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.34, r * 0.11, r * 0.065, -0.15, 0, Math.PI * 2);
    ctx.ellipse(r * 0.28, -r * 0.34, r * 0.11, r * 0.065, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (color === 3) {
    // Bear cream snout
    ctx.fillStyle = 'rgba(245, 250, 255, 0.94)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.26, r * 0.32, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cheeks
  ctx.fillStyle = pal.cheek;
  ctx.globalAlpha *= 0.45;
  ctx.beginPath();
  ctx.ellipse(-r * 0.48, r * 0.2, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.48, r * 0.2, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha /= 0.45;

  // Eye coordinates (Frog eyes sit a touch higher!)
  const eyeY = color === 1 ? -r * 0.26 : -r * 0.04;
  const eyeSpacing = color === 1 ? r * 0.36 : r * 0.32;
  const eyeR = r * 0.135;

  ctx.fillStyle = '#3B2835';
  ctx.strokeStyle = '#3B2835';
  ctx.lineWidth = Math.max(1.8, r * 0.095);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expression === 'pop') {
    // Adorable squeezed > < face!
    ctx.beginPath();
    ctx.moveTo(-eyeSpacing - eyeR * 0.8, eyeY - eyeR * 0.6);
    ctx.lineTo(-eyeSpacing + eyeR * 0.5, eyeY);
    ctx.lineTo(-eyeSpacing - eyeR * 0.8, eyeY + eyeR * 0.6);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(eyeSpacing + eyeR * 0.8, eyeY - eyeR * 0.6);
    ctx.lineTo(eyeSpacing - eyeR * 0.5, eyeY);
    ctx.lineTo(eyeSpacing + eyeR * 0.8, eyeY + eyeR * 0.6);
    ctx.stroke();
  } else if (expression === 'happy' || blinkAmount > 0.55) {
    // Happy curved ^ ^ eyes
    ctx.beginPath();
    ctx.arc(-eyeSpacing, eyeY + eyeR * 0.35, eyeR * 0.9, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeSpacing, eyeY + eyeR * 0.35, eyeR * 0.9, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    // Big shiny kawaii eyes!
    const squishY = 1 - blinkAmount * 0.7;
    for (const sign of [-1, 1]) {
      const ex = sign * eyeSpacing;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeR, eyeR * 1.08 * squishY, 0, 0, Math.PI * 2);
      ctx.fill();

      // Primary white eye sparkle
      ctx.fillStyle = '#FFFFFF';
      if (expression === 'excited' || feverActive) {
        drawFourPointStar(ctx, ex - eyeR * 0.25, eyeY - eyeR * 0.32, eyeR * 0.62, eyeR * 0.22);
      } else {
        ctx.beginPath();
        ctx.arc(ex - eyeR * 0.3, eyeY - eyeR * 0.32, eyeR * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + eyeR * 0.32, eyeY + eyeR * 0.3, eyeR * 0.19, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3B2835';
    }
  }

  // Mouth / Beak / Whiskers per animal
  const mouthY = color === 1 ? r * 0.16 : r * 0.22;
  if (color === 2) {
    // Cute Mango Chick orange beak!
    ctx.fillStyle = '#FF7E2E';
    ctx.beginPath();
    ctx.moveTo(0, mouthY - r * 0.12);
    ctx.lineTo(r * 0.16, mouthY + r * 0.04);
    ctx.lineTo(0, mouthY + r * 0.16);
    ctx.lineTo(-r * 0.16, mouthY + r * 0.04);
    ctx.closePath();
    ctx.fill();
  } else if (expression === 'surprised') {
    ctx.fillStyle = '#FF6B8B';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + r * 0.04, r * 0.11, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (color === 1) {
    // Wide cheerful frog smile
    ctx.beginPath();
    ctx.arc(0, mouthY - r * 0.04, r * 0.24, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else {
    // Bear / Shiba tiny button nose
    if (color === 3 || color === 5) {
      ctx.fillStyle = '#3B2835';
      ctx.beginPath();
      ctx.ellipse(0, mouthY - r * 0.06, r * 0.1, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cute `:3` / `ω` mouth!
    ctx.beginPath();
    ctx.arc(-r * 0.1, mouthY + r * 0.05, r * 0.1, 0.05 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.1, mouthY + r * 0.05, r * 0.1, 0.08 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();

    // Kitty whiskers for Taro Cat
    if (color === 4) {
      ctx.lineWidth = Math.max(1.2, r * 0.065);
      ctx.strokeStyle = 'rgba(59, 40, 53, 0.65)';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sign * r * 0.52, r * 0.1);
        ctx.lineTo(sign * r * 0.82, r * 0.04);
        ctx.moveTo(sign * r * 0.52, r * 0.22);
        ctx.lineTo(sign * r * 0.82, r * 0.26);
        ctx.stroke();
      }
    }
  }
}

function drawRocketStripes(
  ctx: CanvasRenderingContext2D,
  r: number,
  special: 'lineH' | 'lineV',
  time: number
): void {
  ctx.save();
  drawDaifukuPath(ctx, r);
  ctx.clip();

  const shift = ((time * 36) % (r * 0.7)) - r * 0.35;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  if (special === 'lineH') {
    for (let y = -r * 1.2; y <= r * 1.2; y += r * 0.52) {
      ctx.fillRect(-r * 1.2, y + shift * 0.3, r * 2.4, r * 0.2);
    }
  } else {
    for (let x = -r * 1.2; x <= r * 1.2; x += r * 0.52) {
      ctx.fillRect(x + shift * 0.3, -r * 1.2, r * 0.2, r * 2.4);
    }
  }
  ctx.restore();
}

function drawRocketArrows(
  ctx: CanvasRenderingContext2D,
  r: number,
  special: 'lineH' | 'lineV',
  time: number
): void {
  const pulse = Math.sin(time * 9) * r * 0.1;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FF5C93';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';

  const drawChevron = (x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(r * 0.28, 0);
    ctx.lineTo(-r * 0.1, -r * 0.22);
    ctx.lineTo(-r * 0.02, 0);
    ctx.lineTo(-r * 0.1, r * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  if (special === 'lineH') {
    drawChevron(r * 0.86 + pulse, 0, 0);
    drawChevron(-r * 0.86 - pulse, 0, Math.PI);
  } else {
    drawChevron(0, r * 0.86 + pulse, Math.PI / 2);
    drawChevron(0, -r * 0.86 - pulse, -Math.PI / 2);
  }
  ctx.restore();
}

function drawBombAura(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  ctx.save();
  const pulse = 1.08 + Math.sin(time * 8) * 0.1;
  const grad = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.35 * pulse);
  grad.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
  grad.addColorStop(0.6, 'rgba(255, 110, 145, 0.42)');
  grad.addColorStop(1, 'rgba(255, 110, 145, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.35 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBombFuse(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  ctx.save();
  // Sparkly candy star badge at top
  const rot = time * 4;
  ctx.fillStyle = '#FFE44D';
  ctx.strokeStyle = '#FF5D73';
  ctx.lineWidth = 1.6;
  drawFourPointStar(ctx, 0, -r * 0.88, r * 0.34, r * 0.14, rot);
  ctx.stroke();
  ctx.restore();
}

function drawBeeWings(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  const flap = Math.sin(time * 28) * 0.34;
  ctx.save();
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.translate(sign * r * 0.8, -r * 0.15);
    ctx.rotate(sign * (0.25 + flap));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.strokeStyle = '#7ED6FF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(sign * r * 0.25, -r * 0.08, r * 0.36, r * 0.22, sign * -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawBeeCrown(ctx: CanvasRenderingContext2D, r: number, time: number): void {
  ctx.save();
  const bob = Math.sin(time * 8) * 1.5;
  ctx.translate(0, -r * 0.96 + bob);
  ctx.fillStyle = '#FFD93D';
  ctx.strokeStyle = '#E08B00';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-r * 0.26, r * 0.12);
  ctx.lineTo(-r * 0.3, -r * 0.14);
  ctx.lineTo(-r * 0.1, 0);
  ctx.lineTo(0, -r * 0.2);
  ctx.lineTo(r * 0.1, 0);
  ctx.lineTo(r * 0.3, -r * 0.14);
  ctx.lineTo(r * 0.26, r * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRainbowMochi(
  ctx: CanvasRenderingContext2D,
  r: number,
  time: number,
  expression: MochiExpression
): void {
  // Radiant rotating pastel rainbow aura
  ctx.save();
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.38);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  halo.addColorStop(0.55, `hsla(${(time * 110) % 360}, 95%, 78%, 0.45)`);
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
  ctx.fill();

  // Rainbow gradient body
  const hue = (time * 85) % 360;
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, `hsl(${hue}, 96%, 80%)`);
  grad.addColorStop(0.33, `hsl(${(hue + 85) % 360}, 96%, 80%)`);
  grad.addColorStop(0.66, `hsl(${(hue + 175) % 360}, 96%, 80%)`);
  grad.addColorStop(1, `hsl(${(hue + 265) % 360}, 96%, 80%)`);

  drawDaifukuPath(ctx, r * 1.03);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Glossy candy shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.44, r * 0.28, r * 0.14, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Starry-eyed ecstatic kawaii face!
  ctx.fillStyle = '#3B2835';
  ctx.strokeStyle = '#3B2835';
  ctx.lineWidth = Math.max(1.8, r * 0.09);
  ctx.lineCap = 'round';
  for (const sign of [-1, 1]) {
    const ex = sign * r * 0.32;
    const ey = -r * 0.02;
    ctx.fillStyle = '#3B2835';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF9C4';
    drawFourPointStar(ctx, ex, ey, r * 0.13, r * 0.045, time * 2.5);
  }

  // Happy open smile
  ctx.fillStyle = '#FF6B9D';
  ctx.beginPath();
  if (expression === 'pop') {
    ctx.arc(0, r * 0.24, r * 0.18, 0, Math.PI * 2);
  } else {
    ctx.arc(0, r * 0.2, r * 0.18, 0, Math.PI);
  }
  ctx.fill();
  ctx.stroke();

  // Orbiting twinkling stars
  for (let i = 0; i < 3; i++) {
    const a = time * 3.2 + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * r * 1.04;
    const sy = Math.sin(a) * r * 0.92;
    ctx.fillStyle = '#FFFFFF';
    drawFourPointStar(ctx, sx, sy, r * 0.2, r * 0.07, -time * 4);
  }

  ctx.restore();
}

/**
 * Draws particles, laser beams, shockwaves, flying goal orbs, homing bees, and floating combo callouts
 */
export function drawVFXLayer(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  beams: BeamEffect[],
  shockwaves: ShockwaveEffect[],
  orbs: FlyingOrb[],
  bees: HomingBeeEffect[],
  texts: FloatingText[],
  time: number
): void {
  // 1. Beams (Rockets & Rainbow Zaps)
  for (const b of beams) {
    const p = 1 - b.life / b.maxLife;
    const alpha = Math.max(0, 1 - p * p);
    const width = b.width * (1 - p * 0.65);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';

    if (b.rainbow) {
      const grad = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
      grad.addColorStop(0, '#FF85A1');
      grad.addColorStop(0.25, '#FFD166');
      grad.addColorStop(0.5, '#72D68E');
      grad.addColorStop(0.75, '#6FB4FF');
      grad.addColorStop(1, '#B892FF');
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = b.color;
    }

    ctx.lineWidth = width;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    // Inner bright cream core
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = width * 0.42;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Shockwave rings
  for (const s of shockwaves) {
    const p = 1 - s.life / s.maxLife;
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.lineWidth * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Particles
  for (const pt of particles) {
    const p = 1 - pt.life / pt.maxLife;
    const alpha = Math.max(0, pt.alpha * (1 - p * p));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);
    ctx.fillStyle = pt.color;

    if (pt.shape === 'circle' || pt.shape === 'puff') {
      const sz = pt.shape === 'puff' ? pt.size * (1 + p * 0.65) : pt.size * (1 - p * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.5, sz), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'star') {
      const sz = pt.size * (1 - p * 0.3);
      drawFourPointStar(ctx, 0, 0, sz, sz * 0.42);
    } else if (pt.shape === 'heart') {
      drawHeart(ctx, 0, -pt.size * 0.5, pt.size * (1 - p * 0.25));
    } else if (pt.shape === 'confetti') {
      const w = pt.size;
      const h = pt.size * (0.45 + 0.4 * Math.abs(Math.cos(pt.rotation * 2)));
      ctx.fillRect(-w / 2, -h / 2, w, h);
    } else if (pt.shape === 'crumb') {
      ctx.beginPath();
      ctx.moveTo(-pt.size * 0.5, -pt.size * 0.3);
      ctx.lineTo(pt.size * 0.5, -pt.size * 0.45);
      ctx.lineTo(pt.size * 0.35, pt.size * 0.5);
      ctx.lineTo(-pt.size * 0.4, pt.size * 0.35);
      ctx.closePath();
      ctx.fill();
    } else if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (0.8 + p * 1.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Flying Goal Collection Orbs
  for (const orb of orbs) {
    const u = Math.min(1, orb.t / orb.duration);
    const inv = 1 - u;
    const x = inv * inv * orb.startX + 2 * inv * u * orb.ctrlX + u * u * orb.endX;
    const y = inv * inv * orb.startY + 2 * inv * u * orb.ctrlY + u * u * orb.endY;
    const pal = MOCHI_PALETTES[orb.color];
    const sz = 11 * (1 - u * 0.25);

    ctx.save();
    ctx.shadowColor = pal.body;
    ctx.shadowBlur = 12;
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.arc(x, y, sz, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - sz * 0.3, y - sz * 0.3, sz * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Flying Homing Bees
  for (const bee of bees) {
    const u = Math.min(1, bee.t / bee.duration);
    const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const inv = 1 - ease;
    const x = inv * inv * bee.startX + 2 * inv * ease * bee.ctrlX + ease * ease * bee.endX;
    const y = inv * inv * bee.startY + 2 * inv * ease * bee.ctrlY + ease * ease * bee.endY;

    const pal = MOCHI_PALETTES[bee.color];
    ctx.save();
    ctx.translate(x, y);
    const scale = 1.15 + Math.sin(ease * Math.PI) * 0.38;
    ctx.scale(scale, scale);

    drawBeeWings(ctx, 16, time * 1.8);
    ctx.fillStyle = pal.body;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawBeeCrown(ctx, 15, time);
    if (bee.payload !== 'none') {
      ctx.fillStyle = '#FFE44D';
      drawFourPointStar(ctx, 0, 0, 9, 3.5, time * 6);
    }
    ctx.restore();
  }

  // 6. Floating Kawaii Combo Callouts
  for (const ft of texts) {
    const p = 1 - ft.life / ft.maxLife;
    const popScale = p < 0.18 ? 0.4 + (p / 0.18) * 0.78 : p < 0.32 ? 1.18 - ((p - 0.18) / 0.14) * 0.18 : 1;
    const alpha = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale * popScale, ft.scale * popScale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px "Fredoka", "Noto Sans SC", sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = ft.strokeColor;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);

    if (ft.subText) {
      ctx.font = '800 13px "Fredoka", "Noto Sans SC", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.subText, 0, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(ft.subText, 0, 22);
    }
    ctx.restore();
  }
}

/**
 * Helper to draw a small guide hand / arrow between two hint cells
 */
export function drawHintBridge(
  ctx: CanvasRenderingContext2D,
  hint: HintMove,
  layout: BoardLayout,
  time: number
): void {
  const x1 = layout.boardX + (hint.from.col + 0.5) * layout.cellSize;
  const y1 = layout.boardY + (hint.from.row + 0.5) * layout.cellSize;
  const x2 = layout.boardX + (hint.to.col + 0.5) * layout.cellSize;
  const y2 = layout.boardY + (hint.to.row + 0.5) * layout.cellSize;

  const t = (Math.sin(time * 4.5) + 1) / 2;
  const px = x1 + (x2 - x1) * t;
  const py = y1 + (y2 - y1) * t;

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Cute glowing paw dot gliding along the swap direction
  ctx.fillStyle = '#FF6B9D';
  ctx.shadowColor = 'rgba(255, 107, 157, 0.7)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(px, py, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function cellCenter(pos: GridPos, layout: BoardLayout): { x: number; y: number } {
  return {
    x: layout.boardX + (pos.col + 0.5) * layout.cellSize,
    y: layout.boardY + (pos.row + 0.5) * layout.cellSize,
  };
}
