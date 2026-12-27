export type MochiColor = 0 | 1 | 2 | 3 | 4 | 5;

export type SpecialType = 'none' | 'lineH' | 'lineV' | 'bomb' | 'bee' | 'rainbow';

export type MochiExpression = 'idle' | 'happy' | 'excited' | 'surprised' | 'pop';

export interface MochiPalette {
  id: MochiColor;
  name: string;
  shortName: string;
  body: string;
  bodyLight: string;
  bodyDark: string;
  cheek: string;
  accent: string;
  glow: string;
}

export const MOCHI_PALETTES: Record<MochiColor, MochiPalette> = {
  0: {
    id: 0,
    name: '草莓小兔',
    shortName: '草莓兔',
    body: '#FF85A1',
    bodyLight: '#FFB8C9',
    bodyDark: '#E05378',
    cheek: '#FF4D79',
    accent: '#FFE5EC',
    glow: 'rgba(255, 133, 161, 0.55)',
  },
  1: {
    id: 1,
    name: '抹茶小蛙',
    shortName: '抹茶蛙',
    body: '#72D68E',
    bodyLight: '#B4F0C3',
    bodyDark: '#41A861',
    cheek: '#FF94A8',
    accent: '#E9FCEF',
    glow: 'rgba(114, 214, 142, 0.55)',
  },
  2: {
    id: 2,
    name: '芒果小鸡',
    shortName: '芒果鸡',
    body: '#FFD05B',
    bodyLight: '#FFE9A3',
    bodyDark: '#E39F1E',
    cheek: '#FF8A65',
    accent: '#FFF8DE',
    glow: 'rgba(255, 208, 91, 0.58)',
  },
  3: {
    id: 3,
    name: '蓝莓小熊',
    shortName: '蓝莓熊',
    body: '#6FB4FF',
    bodyLight: '#B5D9FF',
    bodyDark: '#3E82D6',
    cheek: '#FF9BB3',
    accent: '#E8F3FF',
    glow: 'rgba(111, 180, 255, 0.55)',
  },
  4: {
    id: 4,
    name: '香芋小猫',
    shortName: '香芋猫',
    body: '#B892FF',
    bodyLight: '#DEC9FF',
    bodyDark: '#8258D9',
    cheek: '#FF9EC7',
    accent: '#F4ECFF',
    glow: 'rgba(184, 146, 255, 0.55)',
  },
  5: {
    id: 5,
    name: '焦糖柴犬',
    shortName: '焦糖柴',
    body: '#FF9E5E',
    bodyLight: '#FFC9A3',
    bodyDark: '#D96D2B',
    cheek: '#FF7070',
    accent: '#FFF0E3',
    glow: 'rgba(255, 158, 94, 0.55)',
  },
};

export interface Tile {
  id: number;
  color: MochiColor;
  special: SpecialType;
  /** Visual position in grid coordinates (col, row) */
  x: number;
  y: number;
  /** Velocity for falling bounce */
  vy: number;
  /** Spring squash & stretch */
  scaleX: number;
  scaleY: number;
  velScaleX: number;
  velScaleY: number;
  rotation: number;
  alpha: number;
  /** Idle personality animation */
  wobblePhase: number;
  blinkTimer: number;
  blinkAmount: number;
  expression: MochiExpression;
  /** Highlight/popping visual state */
  highlight: number;
  spawnAnim: number;
}

export interface Cell {
  row: number;
  col: number;
  active: boolean;
  /** 0 = none, 1 = crispy wafer, 2 = caramel double pudding */
  wafer: 0 | 1 | 2;
  /** 0 = none, 1 = fluffy marshmallow, 2 = glazed marshmallow */
  marshmallow: 0 | 1 | 2;
  tile: Tile | null;
}

export interface GridPos {
  row: number;
  col: number;
}

export type GoalKind = 'mochi' | 'wafer' | 'marshmallow' | 'score';

export interface LevelGoal {
  kind: GoalKind;
  color?: MochiColor;
  target: number;
  label: string;
}

export interface LevelGoalProgress extends LevelGoal {
  current: number;
}

export interface LevelConfig {
  id: number;
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  colorCount: number;
  moves: number;
  starScores: [number, number, number];
  goals: LevelGoal[];
  /** Optional shape mask: '.' = active, '#' = empty cutout */
  mask?: string[];
  /** Optional wafer map: '1' or '2' */
  wafers?: string[];
  /** Optional marshmallow map: '1' or '2' */
  marshmallows?: string[];
  /** Optional pre-placed special tiles */
  presetSpecials?: Array<{ row: number; col: number; special: SpecialType; color?: MochiColor }>;
  /** Optional tutorial hint text */
  tip?: string;
}

export type BoosterType = 'hammer' | 'rainbow' | 'shuffle';

export type MascotMood = 'idle' | 'happy' | 'excited' | 'fever' | 'worried' | 'victory';

export type GameStatus = 'playing' | 'bonus_party' | 'won' | 'lost';

export type GameMode = 'levels' | 'zen';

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

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  secondaryColor?: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  rotation: number;
  vRot: number;
  shape: 'circle' | 'star' | 'heart' | 'confetti' | 'crumb' | 'puff' | 'ring';
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  life: number;
  maxLife: number;
  rainbow?: boolean;
}

export interface ShockwaveEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  subText?: string;
  color: string;
  strokeColor: string;
  scale: number;
  life: number;
  maxLife: number;
  vy: number;
}

export interface FlyingOrb {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  t: number;
  duration: number;
  color: MochiColor;
  goalIndex: number;
}

export interface HomingBeeEffect {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  t: number;
  duration: number;
  color: MochiColor;
  payload: 'none' | 'line' | 'bomb';
  targetCell: GridPos;
  onArrive?: () => void;
  arrived?: boolean;
}

export interface GameHUDState {
  mode: GameMode;
  levelId: number;
  levelTitle: string;
  levelSubtitle: string;
  levelTip?: string;
  score: number;
  bestScore: number;
  starScores: [number, number, number];
  movesLeft: number;
  maxMoves: number;
  goals: LevelGoalProgress[];
  combo: number;
  maxCombo: number;
  feverProgress: number; // 0..100
  feverActive: boolean;
  feverTurnsLeft: number;
  status: GameStatus;
  mascotMood: MascotMood;
  mascotMessage: string;
  boosters: Record<BoosterType, number>;
  activeBooster: BoosterType | null;
  starsEarned: number;
  totalPopped: number;
}
