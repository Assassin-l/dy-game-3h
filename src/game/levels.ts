import { LevelConfig, MochiColor } from './types';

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
      { kind: 'mochi', color: 1, target: 12, label: '抹茶蛙' },
    ],
    tip: '滑动或轻点相邻团子即可交换！4连出奶油火箭，2×2田字出寻宝小蜜蜂~',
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
    goals: [
      { kind: 'wafer', target: 13, label: '脆威化' },
    ],
    wafers: [
      '.......',
      '..111..',
      '.11111.',
      '..111..',
      '.1...1.',
      '.......',
      '.......',
    ],
    tip: '在焦糖威化格上方消除团子，就能听见超解压的“喀嚓”碎裂声！',
  },
  {
    id: 3,
    title: '棉花糖云朵',
    subtitle: '噗噗吹散 · 软绵绵棉花糖',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 24,
    starScores: [2400, 4800, 7200],
    goals: [
      { kind: 'marshmallow', target: 10, label: '棉花糖' },
      { kind: 'mochi', color: 2, target: 16, label: '芒果鸡' },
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
    tip: '在棉花糖旁边消除团子，或用小蜜蜂/炸弹就能把云朵棉花糖噗噗融化！',
  },
  {
    id: 4,
    title: '彩虹开幕式',
    subtitle: '开局王炸 · 特效互换超爽清屏',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 20,
    starScores: [3200, 6000, 9500],
    goals: [
      { kind: 'wafer', target: 16, label: '脆威化' },
      { kind: 'mochi', color: 4, target: 18, label: '香芋猫' },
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
    tip: '试试直接交换中间的【彩虹大福】和【奶油火箭】，见证满屏奇迹！',
  },
  {
    id: 5,
    title: '双层焦糖布丁',
    subtitle: 'QQ弹弹 · 戳破双层甜蜜布丁',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 25,
    starScores: [3000, 5800, 8800],
    goals: [
      { kind: 'wafer', target: 18, label: '布丁威化' },
      { kind: 'mochi', color: 3, target: 20, label: '蓝莓熊' },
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
    tip: '厚实的双层焦糖布丁需要消除2次，合成炸弹和火箭事半功倍！',
  },
  {
    id: 6,
    title: '柴犬甜品屋',
    subtitle: '新伙伴加入 · 焦糖柴犬闪亮登场',
    rows: 7,
    cols: 7,
    colorCount: 6,
    moves: 26,
    starScores: [3400, 6500, 9800],
    goals: [
      { kind: 'mochi', color: 5, target: 18, label: '焦糖柴' },
      { kind: 'marshmallow', target: 12, label: '棉花糖' },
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
    tip: '草莓糖霜棉花糖需要震碎2次~ 焦糖柴犬团子正式上线！',
  },
  {
    id: 7,
    title: '爱心麻薯塔',
    subtitle: '甜度爆表 · 爱心棋盘大挑战',
    rows: 7,
    cols: 7,
    colorCount: 5,
    moves: 24,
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
    tip: '在爱心尖尖处很难直接三消？合成2×2【寻宝小蜜蜂】精准飞过去！',
  },
  {
    id: 8,
    title: '糯米团子嘉年华',
    subtitle: '终极解压派对 · 满屏特效狂欢',
    rows: 8,
    cols: 7,
    colorCount: 6,
    moves: 28,
    starScores: [4500, 8500, 13000],
    goals: [
      { kind: 'wafer', target: 16, label: '脆威化' },
      { kind: 'marshmallow', target: 12, label: '棉花糖' },
      { kind: 'mochi', color: 2, target: 24, label: '芒果鸡' },
    ],
    wafers: [
      '.......',
      '.11.11.',
      '.12.21.',
      '.......',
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
      '..121..',
      '...1...',
      '.......',
      '.......',
    ],
    presetSpecials: [
      { row: 0, col: 3, special: 'rainbow', color: 2 },
      { row: 7, col: 3, special: 'bomb', color: 0 },
    ],
    tip: '攒满顶部草莓奶昔能量槽，触发【FEVER狂热时刻】得分翻倍并空降彩虹大福！',
  },
];

const MOCHI_LABELS: Record<MochiColor, string> = {
  0: '草莓兔',
  1: '抹茶蛙',
  2: '芒果鸡',
  3: '蓝莓熊',
  4: '香芋猫',
  5: '焦糖柴',
};

export function getLevelConfig(levelId: number): LevelConfig {
  const found = HANDCRAFTED_LEVELS.find((l) => l.id === levelId);
  if (found) return found;

  // Procedural endless level generator for level 9+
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
      const hash = ((symR * 7 + symC * 13 + idx * 17) % 19);
      if (hash === 3 || hash === 8) {
        const lvl = (idx + r) % 4 === 0 ? 2 : 1;
        wRow += String(lvl);
        waferTotal += lvl;
        mRow += '.';
      } else if (hash === 11 && r >= 1 && r <= rows - 2 && c >= 1 && c <= cols - 2) {
        const lvl = levelId > 11 && symR === 2 ? 2 : 1;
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

  const primaryColor = (idx % colorCount) as MochiColor;
  const secondaryColor = ((idx + 2) % colorCount) as MochiColor;
  const goals: LevelConfig['goals'] = [];
  if (waferTotal > 0) {
    goals.push({ kind: 'wafer', target: waferTotal, label: '脆威化' });
  }
  if (marshTotal > 0) {
    goals.push({ kind: 'marshmallow', target: marshTotal, label: '棉花糖' });
  }
  goals.push({
    kind: 'mochi',
    color: primaryColor,
    target: 18 + Math.min(14, (levelId - 8) * 2),
    label: MOCHI_LABELS[primaryColor],
  });
  if (goals.length < 2) {
    goals.push({
      kind: 'mochi',
      color: secondaryColor,
      target: 16 + Math.min(12, (levelId - 8) * 2),
      label: MOCHI_LABELS[secondaryColor],
    });
  }

  return {
    id: levelId,
    title: `甜点工坊 #${levelId}`,
    subtitle: '无限甜蜜闯关 · 越消越解压',
    rows,
    cols,
    colorCount,
    moves: 24 + (levelId % 4),
    starScores: [3500 + idx * 200, 6800 + idx * 350, 10500 + idx * 500],
    goals,
    wafers: waferTotal > 0 ? wafers : undefined,
    marshmallows: marshTotal > 0 ? marshmallows : undefined,
    presetSpecials:
      levelId % 2 === 1
        ? [{ row: 3, col: 3, special: 'bee', color: primaryColor }]
        : [{ row: 3, col: 3, special: 'bomb', color: primaryColor }],
  };
}

export const ZEN_LEVEL_CONFIG: LevelConfig = {
  id: 0,
  title: '无尽解压工坊',
  subtitle: '不限步数 · 随心揉捏软糯团子',
  rows: 7,
  cols: 7,
  colorCount: 5,
  moves: 999,
  starScores: [3000, 8000, 15000],
  goals: [],
  tip: '无步数压力！尽情合成大特效、刷爆连击，享受纯正的治愈泡泡音~',
};
