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
  cardTitle: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/5171f862a934.png',
  tap: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/1fc24e7f6c99.png',
  burst: 'https://lf-aihub.douyinpic.com/obj/developer/card_7723660790721104680_ext/e2ae74d6bacb.png',
} as const;

export const CARD_SFX = {
  pop: 'https://lf-aihub.douyinvod.com/obj/developer/card_7723660790721104680_ext/3408af60652d.wav',
  special: 'https://lf-aihub.douyinvod.com/obj/developer/card_7723660790721104680_ext/c634d3823478.wav',
  win: 'https://lf-aihub.douyinvod.com/obj/developer/card_7723660790721104680_ext/8dfb56d331f2.wav',
} as const;

export type MochiId = keyof typeof MOCHI_SPRITES;

export const MOCHI_NAMES: Record<MochiId, string> = {
  0: '草莓小兔',
  1: '可可小猴',
  2: '奶油小羊',
  3: '海盐萨摩耶',
  4: '抹茶小刺猬',
  5: '焦糖柴犬',
};
