# 🍡 糯米团子消消乐 · 抖音兴趣卡双层互动小游戏

基于 **React + TypeScript + Vite + HTML5 Canvas + Web Audio API** 打造的软糯治愈系消消乐小游戏，完整还原 **抖音兴趣卡（Feed 卡面轻试玩 + 落地页深度闯关）** 双层交互架构。

## ✨ 核心亮点

1. **抖音兴趣卡双层架构**
   - **卡面视图 (`src/card/FeedCardView.tsx`)**：模拟抖音信息流推荐页，严格遵守右侧 68pt 点赞/评论安全区、底部文案安全区与 `touch-action: pan-y`（纯点击零纵向滑动冲突），3 秒点爆超解压 5×5 团子盘面并无缝跳转落地页。
   - **落地页视图 (`src/pages/LandingGame/LandingGameView.tsx`)**：9:16 竖屏沉浸式完整消消乐，支持 8 大手工特色关卡 + 无尽自动生成关卡 + 无限步数解压模式。
2. **可爱软糯的手绘 Canvas 团子与弹簧物理**
   - 6 只原创软萌甜品小动物（草莓小兔、抹茶小蛙、芒果小鸡、蓝莓小熊、香芋小猫、焦糖柴犬），自带弹簧果冻形变（Squash & Stretch）、自然眨眼与实时情绪表情。
   - 看板娘「糯米猫团长」实时互动吐槽与欢呼。
3. **丰富有趣的特效与超级大招**
   - 4 连 → **奶油火箭**（整行/整列激光）
   - 2×2 田字 → **寻宝小蜜蜂**（扑扇翅膀飞向目标格精准爆破）
   - L / T 型 → **爆浆大福炸弹**（3×3 震屏大爆炸）
   - 5 连 → **彩虹星云大福**（吸光全屏同色团子）
   - **任意 2 个特效互换**：触发 5×5 超级爆浆、3行3列巨型激光、彩虹火箭雨、6 只寻宝蜂群、双彩虹全屏星爆等大招！
   - **草莓奶昔 FEVER 狂热时刻**：攒满能量槽自动触发 4 步得分 ×2 并空降免费彩虹大福！
4. **纯 Web Audio API 合成治愈 ASMR 音效**
   - 零外部音频文件、秒开加载：音阶递增五声气泡音、威化脆裂声、棉花糖噗噗声、八音盒轻音乐与 FEVER 升调变奏。

## 🚀 本地运行

```bash
npm install
npm run dev
```

构建生产包（纯前端静态产物，体积轻巧，便于接入抖音兴趣卡或 H5 容器）：

```bash
npm run build
```

## 📱 接入抖音兴趣卡（`@open-dy/interest-card-cli`）参考流程

```bash
# 1. 安装官方 CLI（需 Node.js >= 22）
npx -y --registry https://registry.npmjs.org/ --@open-dy:registry=https://registry.npmjs.org/ @open-dy/interest-card-cli@beta install --skip-login --json

# 2. 登录抖音创作者中心授权
interest-card-cli login --json

# 3. 拉取云端兴趣卡模板工程，将本项目的 src/card 与 src/pages/LandingGame 对应接入
interest-card-cli pull <项目链接或ID> ./my-card

# 4. 本地预览、合规校验并推送提审
interest-card-cli preview
interest-card-cli verify
interest-card-cli push
```
