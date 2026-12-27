import type { MochiColor } from '@/constants/assets';

export type SpecialType = 'none' | 'lineH' | 'lineV' | 'bomb' | 'bee' | 'rainbow';

export type GoalKind = 'mochi' | 'wafer' | 'marshmallow';

export interface LevelGoal {
  kind: GoalKind;
  color?: MochiColor;
  target: number;
  label: string;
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
  mask?: string[];
  wafers?: string[];
  marshmallows?: string[];
  presetSpecials?: Array<{ row: number; col: number; special: SpecialType; color?: MochiColor }>;
  tip: string;
}

export const HANDCRAFTED_LEVELS: LevelConfig[] = [
  {
    id: 1,
    title: '软糯开张',
    subtitle: '轻松上手 · 感受爆浆连消',
    rows: 6,
    cols: 6,
    colorCount: 5,
    moves: 18,
    starScores: [1200, 2600, 4200],
    goals: [
      { kind: 'mochi', color: 0, target: 12, label: '草莓兔' },
      { kind: 'mochi', color: 1, target: 12, label: '可可猴' },
    ],
    tip: '轻划或点选交换 · 4连火箭 5连彩虹大福',
  },
  {
    id: 2,
    title: '脆脆威化',
    subtitle: '喀嚓喀嚓 · 敲碎酥脆威化格',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 22,
    starScores: [2000, 4000, 6200],
    goals: [{ kind: 'wafer', target: 13, label: '脆威化' }],
    wafers: [
      '.......',
      '..111..',
      '.11111.',
      '..111..',
      '.1...1.',
      '.......',
      '.......',
    ],
    tip: '在焦糖威化格上方消除团子，就能把酥脆威化全部敲碎！',
  },
  {
    id: 3,
    title: '蓬松云棉',
    subtitle: '噗噗吹散 · 软绵绵3D云朵棉花糖',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 23,
    starScores: [2400, 4800, 7200],
    goals: [
      { kind: 'marshmallow', target: 10, label: '云棉' },
      { kind: 'mochi', color: 2, target: 16, label: '奶油羊' },
    ],
    marshmallows: [
      '.......',
      '.......',
      '..111..',
      '.1...1.',
      '..111..',
      '..1.1..',
      '.......',
    ],
    tip: '在蓬松云棉旁边消除团子，或用小蜜蜂与炸弹就能把云朵棉花糖噗噗融化！',
  },
  {
    id: 4,
    title: '双招启蒙',
    subtitle: '特效互换 · 触发超级清屏大招',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 20,
    starScores: [3200, 6000, 9500],
    goals: [
      { kind: 'wafer', target: 16, label: '脆威化' },
      { kind: 'mochi', color: 4, target: 18, label: '小刺猬' },
    ],
    wafers: [
      '1.....1',
      '.11.11.',
      '.11.11.',
      '.......',
      '.11.11.',
      '.11.11.',
      '1.....1',
    ],
    presetSpecials: [
      { row: 3, col: 3, special: 'rainbow', color: 0 },
      { row: 3, col: 4, special: 'lineH', color: 4 },
    ],
    tip: '直接交换中间的彩虹星云大福和奶油火箭，见证满屏火箭雨奇迹！',
  },
  {
    id: 5,
    title: '双层布丁',
    subtitle: 'QQ弹弹 · 戳破双层焦糖威化',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 24,
    starScores: [3000, 5800, 8800],
    goals: [
      { kind: 'wafer', target: 18, label: '布丁威化' },
      { kind: 'mochi', color: 3, target: 20, label: '萨摩耶' },
    ],
    mask: [
      '#.....#',
      '.......',
      '.......',
      '.......',
      '.......',
      '.......',
      '#.....#',
    ],
    wafers: [
      '.......',
      '..111..',
      '.12221.',
      '.12221.',
      '.11111.',
      '.......',
      '.......',
    ],
    tip: '深色双层焦糖布丁需要消除2次，合成炸弹与火箭事半功倍！',
  },
  {
    id: 6,
    title: '柴犬派对',
    subtitle: '6色开启 · 焦糖柴犬闪亮登场',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 25,
    starScores: [3400, 6500, 9800],
    goals: [
      { kind: 'mochi', color: 5, target: 18, label: '焦糖柴' },
      { kind: 'marshmallow', target: 9, label: '云棉' },
    ],
    marshmallows: [
      '.......',
      '.1...1.',
      '..2.2..',
      '...1...',
      '..2.2..',
      '.1...1.',
      '.......',
    ],
    presetSpecials: [
      { row: 3, col: 1, special: 'bee', color: 5 },
      { row: 3, col: 5, special: 'bomb', color: 0 },
    ],
    tip: '草莓淋面双层云棉需要震碎2次，6种团子同屏挑战正式开启！',
  },
  {
    id: 7,
    title: '爱心麻薯塔',
    subtitle: '甜度爆表 · 爱心棋盘巧用蜜蜂',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 23,
    starScores: [3600, 7000, 10800],
    goals: [
      { kind: 'wafer', target: 19, label: '脆威化' },
      { kind: 'mochi', color: 0, target: 22, label: '草莓兔' },
    ],
    mask: [
      '#..#..#',
      '.......',
      '.......',
      '.......',
      '#.....#',
      '##...##',
      '###.###',
    ],
    wafers: [
      '.......',
      '.11.11.',
      '.12121.',
      '..121..',
      '..111..',
      '...2...',
      '.......',
    ],
    tip: '爱心尖尖不好直接三消？合成2×2寻宝小蜜蜂精准飞过去敲碎！',
  },
  {
    id: 8,
    title: '云棉城堡',
    subtitle: '三目标进阶 · 威化云棉双管齐下',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 25,
    starScores: [4200, 8200, 12500],
    goals: [
      { kind: 'wafer', target: 14, label: '脆威化' },
      { kind: 'marshmallow', target: 5, label: '云棉' },
      { kind: 'mochi', color: 2, target: 22, label: '奶油羊' },
    ],
    wafers: [
      '.......',
      '.11.11.',
      '.12.21.',
      '.......',
      '.12.21.',
      '.11.11.',
      '.......',
    ],
    marshmallows: [
      '.......',
      '.......',
      '...1...',
      '..121..',
      '...1...',
      '.......',
      '.......',
    ],
    presetSpecials: [
      { row: 0, col: 3, special: 'rainbow', color: 2 },
      { row: 6, col: 3, special: 'bomb', color: 0 },
    ],
    tip: '攒满草莓奶昔狂热槽，触发 FEVER 得分翻倍并空降彩虹大福！',
  },
  {
    id: 9,
    title: '萨摩耶雪屋',
    subtitle: '双棉厚墙 · 菱形雪屋突破战',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 22,
    starScores: [4400, 8400, 12800],
    goals: [
      { kind: 'marshmallow', target: 14, label: '云棉' },
      { kind: 'mochi', color: 3, target: 24, label: '萨摩耶' },
    ],
    mask: [
      '##...##',
      '#.....#',
      '.......',
      '.......',
      '.......',
      '#.....#',
      '##...##',
    ],
    marshmallows: [
      '.......',
      '..111..',
      '.12.21.',
      '.1.2.1.',
      '.12.21.',
      '..111..',
      '.......',
    ],
    tip: '优先打穿外圈1层云棉扩大操作空间，再连环引爆中心双棉！',
  },
  {
    id: 10,
    title: '刺猬迷宫',
    subtitle: '6色高压 · 迷宫通道精准穿墙',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 24,
    starScores: [4800, 9000, 13600],
    goals: [
      { kind: 'wafer', target: 20, label: '布丁威化' },
      { kind: 'marshmallow', target: 12, label: '云棉' },
      { kind: 'mochi', color: 4, target: 24, label: '小刺猬' },
    ],
    wafers: [
      '11...11',
      '12...21',
      '.......',
      '..222..',
      '.......',
      '12...21',
      '11...11',
    ],
    marshmallows: [
      '.......',
      '..1.1..',
      '.12.21.',
      '.......',
      '.12.21.',
      '..1.1..',
      '.......',
    ],
    tip: '四角落的双层威化距离较远，多合成奶油火箭和寻宝小蜜蜂远距离点杀！',
  },
  {
    id: 11,
    title: '十字甜心',
    subtitle: '异形窄道 · 步步精打细算',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 22,
    starScores: [4600, 8800, 13200],
    goals: [
      { kind: 'wafer', target: 24, label: '布丁威化' },
      { kind: 'mochi', color: 1, target: 26, label: '可可猴' },
    ],
    mask: [
      '##...##',
      '##...##',
      '.......',
      '.......',
      '.......',
      '##...##',
      '##...##',
    ],
    wafers: [
      '..121..',
      '..121..',
      '1122211',
      '2222222',
      '1122211',
      '..121..',
      '..121..',
    ],
    tip: '中路十字布满双层焦糖威化，抓紧合成十字激光一发横扫整条窄道！',
  },
  {
    id: 12,
    title: '双棉要塞',
    subtitle: '全双棉防线 · 强攻甜蜜堡垒',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 24,
    starScores: [5200, 9600, 14500],
    goals: [
      { kind: 'marshmallow', target: 14, label: '双层云棉' },
      { kind: 'mochi', color: 0, target: 24, label: '草莓兔' },
      { kind: 'mochi', color: 3, target: 24, label: '萨摩耶' },
    ],
    marshmallows: [
      '.......',
      '.22.22.',
      '.2...2.',
      '..2.2..',
      '.2...2.',
      '.22.22.',
      '.......',
    ],
    presetSpecials: [{ row: 3, col: 3, special: 'bomb', color: 3 }],
    tip: '14块全双层草莓云棉压阵！一定要消掉幸运金糖团子（×2）赚免费步数！',
  },
  {
    id: 13,
    title: '黄金回廊',
    subtitle: '中空环形 · 连锁下落大师考验',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 23,
    starScores: [5600, 10400, 15600],
    goals: [
      { kind: 'wafer', target: 24, label: '布丁威化' },
      { kind: 'marshmallow', target: 12, label: '云棉' },
    ],
    mask: [
      '.......',
      '.......',
      '..###..',
      '..#.#..',
      '..###..',
      '.......',
      '.......',
    ],
    wafers: [
      '1222221',
      '21...12',
      '2.....2',
      '2.....2',
      '2.....2',
      '21...12',
      '1222221',
    ],
    marshmallows: [
      '.......',
      '..121..',
      '.1...1.',
      '.2...2.',
      '.1...1.',
      '..121..',
      '.......',
    ],
    tip: '回廊四边互不相通，横纵奶油火箭可以隔空穿透中空区域轰碎对岸！',
  },
  {
    id: 14,
    title: '奶昔风暴',
    subtitle: '极限冲刺 · 双特效狂轰滥炸',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 22,
    starScores: [6000, 11200, 16800],
    goals: [
      { kind: 'marshmallow', target: 16, label: '双层云棉' },
      { kind: 'mochi', color: 4, target: 26, label: '小刺猬' },
      { kind: 'mochi', color: 2, target: 26, label: '奶油羊' },
    ],
    marshmallows: [
      '.......',
      '.2.2.2.',
      '2.1.1.2',
      '..2.2..',
      '2.1.1.2',
      '.2.2.2.',
      '.......',
    ],
    presetSpecials: [
      { row: 0, col: 3, special: 'lineV', color: 4 },
      { row: 6, col: 3, special: 'bomb', color: 2 },
    ],
    tip: '步数极紧！活用底部软软锤与彩虹棒，配合狂热槽×2打出一波宇宙大爆浆！',
  },
  {
    id: 15,
    title: '甜品终极王座',
    subtitle: 'BOSS终战 · 登顶糯米消除大师',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 25,
    starScores: [6800, 12600, 18800],
    goals: [
      { kind: 'wafer', target: 22, label: '布丁威化' },
      { kind: 'marshmallow', target: 13, label: '双层云棉' },
      { kind: 'mochi', color: 3, target: 30, label: '萨摩耶' },
    ],
    mask: [
      '.#.#.#.',
      '.......',
      '.......',
      '.......',
      '.......',
      '#.....#',
      '##...##',
    ],
    wafers: [
      '.......',
      '1212121',
      '.22222.',
      '..222..',
      '.22222.',
      '.12221.',
      '..222..',
    ],
    marshmallows: [
      '.......',
      '..2.2..',
      '.2...2.',
      '2.2.2.2',
      '.2...2.',
      '..222..',
      '.......',
    ],
    presetSpecials: [
      { row: 2, col: 3, special: 'rainbow', color: 3 },
      { row: 4, col: 3, special: 'bomb', color: 0 },
    ],
    tip: '皇冠终极 BOSS 关！合成双特效合体大招，一举扫平皇冠王座里的所有威化与双棉！',
  },
];

const LABELS: Record<MochiColor, string> = {
  0: '草莓兔',
  1: '可可猴',
  2: '奶油羊',
  3: '萨摩耶',
  4: '小刺猬',
  5: '焦糖柴',
};

export function getLevelConfig(levelId: number): LevelConfig {
  const found = HANDCRAFTED_LEVELS.find((l) => l.id === levelId);
  if (found) return found;

  const idx = levelId - 1;
  const colorCount = levelId % 3 === 0 ? 6 : 5;
  const rows = 7;
  const cols = 7;
  const wafers: string[] = [];
  const marshmallows: string[] = [];
  let waferTotal = 0;
  let marshTotal = 0;

  for (let r = 0; r < rows; r++) {
    let wRow = '';
    let mRow = '';
    for (let c = 0; c < cols; c++) {
      const symC = Math.min(c, cols - 1 - c);
      const symR = Math.min(r, rows - 1 - r);
      const hash = (symR * 7 + symC * 13 + idx * 17) % 19;
      if (hash === 3 || hash === 8) {
        const lvl = (idx + r) % 3 === 0 ? 2 : 1;
        wRow += String(lvl);
        waferTotal += lvl;
        mRow += '.';
      } else if (hash === 11 && r >= 1 && r <= rows - 2 && c >= 1 && c <= cols - 2) {
        const lvl = levelId > 15 && symR === 2 ? 2 : 1;
        mRow += String(lvl);
        marshTotal += lvl;
        wRow += '.';
      } else {
        wRow += '.';
        mRow += '.';
      }
    }
    wafers.push(wRow);
    marshmallows.push(mRow);
  }

  const primary = (idx % colorCount) as MochiColor;
  const secondary = ((idx + 2) % colorCount) as MochiColor;
  const goals: LevelGoal[] = [];
  if (waferTotal > 0) goals.push({ kind: 'wafer', target: waferTotal, label: '脆威化' });
  if (marshTotal > 0) goals.push({ kind: 'marshmallow', target: marshTotal, label: '云棉' });
  goals.push({
    kind: 'mochi',
    color: primary,
    target: 20 + Math.min(16, (levelId - 15) * 2),
    label: LABELS[primary],
  });
  if (goals.length < 2) {
    goals.push({
      kind: 'mochi',
      color: secondary,
      target: 18 + Math.min(14, (levelId - 15) * 2),
      label: LABELS[secondary],
    });
  }

  return {
    id: levelId,
    title: `甜品工坊 #${levelId}`,
    subtitle: '无限甜蜜闯关 · 越消越解压',
    rows,
    cols,
    colorCount,
    moves: 23 + (levelId % 4),
    starScores: [5000 + idx * 240, 9200 + idx * 420, 14000 + idx * 600],
    goals,
    wafers: waferTotal > 0 ? wafers : undefined,
    marshmallows: marshTotal > 0 ? marshmallows : undefined,
    presetSpecials: [{ row: 3, col: 3, special: levelId % 2 === 1 ? 'bee' : 'bomb', color: primary }],
    tip: '合成特效互换释放超级大招，轻松刷出高连消！',
  };
}

export const ZEN_LEVEL: LevelConfig = {
  id: 0,
  title: '无尽解压工坊',
  subtitle: '不限步数 · 随心揉捏软糯团子',
  rows: 7,
  cols: 7,
  colorCount: 5,
  moves: 999,
  starScores: [3000, 8000, 15000],
  goals: [],
  tip: '无步数压力！尽情合成火箭、炸弹和彩虹大福，享受软糯治愈泡泡音~',
};
