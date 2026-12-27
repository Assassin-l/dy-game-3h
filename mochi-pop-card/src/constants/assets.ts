export const MOCHI_SPRITES = {
  0: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/f5636ac67859.png',
  1: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/f19a3a05a3ac.png',
  2: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/619172e9a7d2.png',
  3: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/4522491c5d92.png',
  4: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/85ee7625c8e0.png',
  5: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/43d5fd938bf3.png',
} as const;

export const CLOUD_SPRITES = {
  single: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/95cc2cb327e5.png',
  double: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/7d0f4e1cfd0a.png',
} as const;

export const SPECIAL_SPRITES = {
  rainbow: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/7782b6996193.png',
  mascot: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/0fd161052bcf.png',
  mascotHappy: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/11e2b1626760.png',
} as const;

export const WORDART_SPRITES = {
  shop: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/b53f0be53e4c.png',
  burst: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/e2ae74d6bacb.png',
} as const;

export const BOOSTER_SPRITES = {
  hammer: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/6a16431a0f0e.png',
  rainbow: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/195adb583032.png',
  shuffle: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/42942db345fa.png',
  reset: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/314a611c3634.png',
} as const;

export const LANDING_PATISSERIE_BG =
  'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/ab4212d15e3b.jpg';

export const GAME_SFX = {
  pop: 'https://lf-aihub.douyinvod.com/obj/developer/card_7723660790721104680_ext/3408af60652d.wav',
  special: 'https://lf-aihub.douyinvod.com/obj/developer/card_7723660790721104680_ext/c634d3823478.wav',
  win: 'https://lf-aihub.douyinvod.com/obj/developer/card_7723660790721104680_ext/8dfb56d331f2.wav',
} as const;

export type MochiColor = 0 | 1 | 2 | 3 | 4 | 5;

export const MOCHI_META: Record<
  MochiColor,
  { name: string; shortName: string; tint: string; border: string; glow: string }
> = {
  0: { name: '草莓小兔', shortName: '草莓兔', tint: '#FFF0F4', border: '#FF9DB8', glow: '#FF7EA3' },
  1: { name: '可可小猴', shortName: '可可猴', tint: '#FAF0E8', border: '#C78E65', glow: '#A66A42' },
  2: { name: '奶油小羊', shortName: '奶油羊', tint: '#FFFBEB', border: '#FFE07D', glow: '#F5C142' },
  3: { name: '海盐萨摩耶', shortName: '萨摩耶', tint: '#EFF8FF', border: '#7CC8FF', glow: '#38BDF8' },
  4: { name: '抹茶小刺猬', shortName: '小刺猬', tint: '#ECFBF0', border: '#7CE095', glow: '#4FD172' },
  5: { name: '焦糖柴犬', shortName: '焦糖柴', tint: '#FFF3E8', border: '#FFB47D', glow: '#FF944D' },
};
