import type { CardData } from './types';

export const localCardData: CardData = {
  contractVersion: '1.0.0',
  displayMode: 'mochi-pop',
  views: {
    initial: {
      title: '软糯团子爆浆试玩',
      subtitle: '点一下发光彩虹大福或同色团子，瞬间解压',
      highlight: '点我爆浆',
    },
    expanded: {
      title: '今日解压满分',
      body: '糯米团子们被你揉得软乎乎的，快去完整版解锁 8 大趣味关卡和特效合体大招！',
      tags: ['治愈消除', '爆浆连击', '无尽解压'],
    },
  },
  userState: {
    hasExpanded: false,
  },
  meta: {
    source: 'packaged-local',
  },
};
