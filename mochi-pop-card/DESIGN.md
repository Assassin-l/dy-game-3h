# 糯米团子消消乐 · 设计交付稿

Surface: both

## 视觉方向

- **主视觉**：以一套手捏日系 3D 软黏土风甜品小动物团子（草莓小兔、抹茶小蛙、芒果小鸡、蓝莓小熊、香芋小猫、焦糖柴犬、彩虹星云大福）与戴小金冠的「糯米猫团长」为核心主角。兴趣卡卡面直接呈现可即时点爆的 5×5 奶油烤盘团子矩阵，占卡面约 66% 视觉重心；落地页延续同一套手捏黏土团子与草莓奶油甜品屋世界观，展开 6×6 / 7×7 完整闯关棋盘与特效合体玩法。
- **构图**：
  - 兴趣卡卡面采用「紧凑状态条 + 居高弹性的 5×5 奶油团子盘面 + 唯一底部闯关胶囊按钮」三段结构；看板娘「糯米猫团长」坐镇左上角与解压进度/得分并排，核心 5×5 团子盘面作为唯一主体直接铺开在暖白奶霜底板上，底部保留唯一跳转到落地页的主行动按钮（严格遵守个人页作品有且仅有一个落地页跳转入口规范）。
  - 落地页采用一屏无滚动甜品工坊构图：顶部与 `<CustomNavSpace />` 融为同一暖草莓奶油渐变天幕，紧接紧凑看板娘语音栏 + 目标/分数/步数仪表带 + 奶昔 FEVER 狂热槽 + 居中饱满可玩棋盘 + 底部软软锤/彩虹棒/大旋风道具操作栏（无底部页面切换导航条）。
- **背景利用**：宿主 9:16 背景图顶部展现阳光洒满的和果子甜品桌，向下平滑过渡至丝绒梅子玫瑰深底（`#683143`）。卡面底板采用高明度暖奶霜实感面板（`rgba(255, 250, 247, 0.96)` + 1px 樱花粉描边），与深莓玫瑰背景形成明暗分层与甜品托盘质感，底板内不再层层嵌套厚重圆角面板。
- **标题与关键字**：禁用纯系统默认黑字堆砌；核心分数、连爆提示（`软糯暴击`、`爆浆超解压`）使用粗字重暖莓红（`#E23D78`）与奶金高光强调，主按钮使用草莓蜜桃渐变胶囊 + 奶油白粗体字，对比度均超过 5:1。
- **高光动效**：仅用 `transform` / `opacity`——团子消除瞬间先弹性挤压再爆散，新掉落团子带果冻弹跳落位（240ms），连消/爆浆横幅弹入上浮（480ms），底部主按钮在玩家完成 2 次卡面试玩后轻柔呼吸提醒。
- **记忆点**：不是静态封面图或 emoji 占位，用户在信息流里点一下发光的彩虹星云大福，就能立刻炸开整片手捏黏土小团子、听见治愈泡泡音并把解压指数推向 100%，随后带着当前试玩得分无缝进入落地页解锁 8 大趣味关卡。

## 任务与核心交互

- **任务**：打造可爱、解压、动画音效丰富、极易上手且有深度连消爽感的「糯米团子消消乐」个人页作品（兴趣卡卡面轻试玩 + 兴趣卡落地页完整闯关与无尽解压双模式）。
- **视觉方向与参考依据**：Playful Soft-Clay Japanese Patisserie（日系手捏软黏土甜品玩具风），明快奶油粉与暖焦糖色系；保留高识别度圆润大福轮廓与光泽眼神，双端共用全部 8 只透明底 3D 软黏土角色素材。
- **唯一可见视觉重点**：摆满手捏 3D 软黏土动物大福与发光彩虹星云大福的奶油甜品消除棋盘——卡面呈现 5×5 即点即爆试玩盘面并搭配冠冕糯米猫实时反馈，落地页承接同一套黏土团子与糯米猫团长展开 6×6 / 7×7 交换三消、特效合体与 8 关闯关。
- **设计取舍**：
  - 卡面采用**纯点击连消（Tap-to-Pop 2+ 同色或点爆彩虹大福）**，完全不依赖拖拽/滑动，100% 遵循个人页作品仅用点击的交互红线且杜绝与信息流上下滑冲突；落地页同时支持**点选两格交换**与**手势轻划交换**，并可原地双击引爆特效。
  - 全部角色图标均采用经 chroma-key 质检通过的真实透明底 3D 黏土 PNG，不使用任何 emoji 或粗糙几何块充当角色主体。

## OpenCard 主题（面板材质与完整语义 Token）

面板材质：暖白奶霜和果子托盘（高不透明度浅奶油实感面板，压在丝绒莓果玫瑰 9:16 背景上形成清甜明亮的主次焦点）。

| Token | 最终值 | 用途 |
| --- | --- | --- |
| `--widget-bg` | `rgba(255, 250, 248, 0.96)` | 卡面奶霜托盘底板 |
| `--widget-border` | `rgba(255, 198, 218, 0.92)` | 1px 樱花粉描边 |
| `--widget-shadow` | `0 12px 28px rgba(56, 18, 32, 0.28)` | 托盘柔和浮起投影 |
| `--text-primary` | `#422532` | 主文案、分数与强调信息 |
| `--text-secondary` | `#74495B` | 副引导文案、状态提示 |
| `--text-tertiary` | `#9A6E80` | 辅助说明与标签 |
| `--text-disabled` | `#C7AAB6` | 禁用态文字 |
| `--text-inverse` | `#FFFFFF` | 主按钮与深色强调底上文字 |
| `--bg-primary` | `#FFE6EF` | 进度槽底、活跃提示胶囊 |
| `--bg-default` | `#FFF3EE` | 棋盘暖杏奶底格 |
| `--bg-subtle` | `#FFF8FA` | 棋盘浅粉交替格 |
| `--line-primary` | `#FF7EA8` | 选中与发光推荐格描边 |
| `--line-default` | `#FFD3E2` | 柔和分组边线 |
| `--line-subtle` | `#F7E3EA` | 棋盘细格分隔 |
| `--item-bg` | `#FFF6F8` | 团子格默认底面 |
| `--item-border` | `#FFE0EA` | 团子格柔和边 |
| `--item-text` | `#422532` | 格内标签字 |
| `--item-selected-bg` | `#FFE4EE` | 推荐连消团子高亮底 |
| `--item-selected-border` | `#FF6E9E` | 推荐团子聚焦边 |
| `--item-selected-text` | `#D83470` | 聚焦反馈字 |
| `--result-bg` | `#FFF1F6` | 试玩满级/连爆结果反馈区 |
| `--result-border` | `#FFB8D0` | 结果区边界 |
| `--cta-bg` | `#FF5E96` | 唯一底部跳转主按钮背景 |
| `--cta-fg` | `#FFFFFF` | 主按钮高对比白字 |
| `--status-warning` | `#E8920C` | 焦糖威化与步数提示 |
| `--status-success` | `#23A657` | 解压满格与达标绿 |
| `--status-info` | `#3E86E5` | 蓝莓熊与连击提示 |
| `--status-error` | `#E8436A` | 紧急状态提示 |
| `--status-success-bg` | `#E8FAEE` | 达标浅绿底 |
| `--status-success-border` | `#8EE0A8` | 达标绿边 |
| `--status-error-bg` | `#FFE8EE` | 异常浅红底 |
| `--status-error-border` | `#FF9EB5` | 异常红边 |

## 素材计划

| ID | 用途/消费页面 | 来源/生产方式 | 显示尺寸/相对比例 | 透明/朝向/锚点 | 状态 | 资源映射位置 |
| --- | --- | --- | --- | --- | --- | --- |
| `mochi-bunny` | 草莓小兔团子（卡面 5×5 棋盘 + 落地页棋盘/目标徽标） | 本地 3D 软黏土生图 + 绿幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 86% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-frog` | 抹茶小蛙团子（卡面 5×5 棋盘 + 落地页棋盘/目标徽标） | 本地 3D 软黏土生图 + 品红幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 86% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-chick` | 芒果小鸡团子（卡面 5×5 棋盘 + 落地页棋盘/目标徽标） | 本地 3D 软黏土生图 + 绿幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 86% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-bear` | 蓝莓小熊团子（卡面 5×5 棋盘 + 落地页棋盘/目标徽标） | 本地 3D 软黏土生图 + 绿幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 86% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-kitty` | 香芋小猫团子（卡面 5×5 棋盘 + 落地页棋盘/目标徽标） | 本地 3D 软黏土生图 + 绿幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 86% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-shiba` | 焦糖柴犬团子（落地页进阶关卡团子/目标徽标） | 本地 3D 软黏土生图 + 品红幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 86% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-rainbow` | 彩虹星云大福特效（卡面爆浆大招 + 落地页 5 连彩虹特效） | 本地 3D 软黏土生图 + 品红幕抠图质检 + 256px 裁切 + `transfer-file` | 1:1 居中填充格内 90% | 透明底 PNG，正面朝前，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |
| `mochi-mascot` | 糯米猫团长看板娘（卡面顶部/结果徽章 + 落地页实时互动管家） | 本地 3D 软黏土生图 + 品红幕抠图质检 + 256px 裁切 + `transfer-file` | 40px–72px 等比方图 | 透明底 PNG，正面微笑，中心锚点 | ready | `opencard/src/constants/assets.ts` / `src/constants/assets.ts` |

## 代表素材与全套检查

- 全部 8 张透明底 3D 软黏土团子与看板娘均已完成 `chroma_key.py` 抠图（`borderOpaqueRatio: 0.0`、`edgeSpillRatio: 0.0`），并逐张实读棋盘格/纯黑/纯白三联质检图：轮廓清晰圆润、无绿边/品红边、无空洞、眼神光斑与色彩风格高度统一，紧裁切至 256×256 后主体占比饱满。
- 宿主 9:16 甜品屋背景图已通过 `asset card-background` 合成并实读确认，底部平滑衔接丝绒梅子玫瑰色，仅写入 `feed/feed-card.json`。

## OpenCard 设计

- Layout: 无（游戏互动棋盘采用 widget 最小骨架扩展）
- Components: 紧凑看板娘状态条 + 5×5 纯点击连消盘面 + 解压结果条 + 唯一底部闯关按钮
- 分区：
  - `widget-header`：看板娘糯米猫小头像 + 一句实时互动状态文案 + 得分/解压度紧凑指标（不重复宿主标题「捏爆软糯团子消消乐」）。
  - `widget-body`（挂唯一 `__lynx_timing_actual_fmp`）：居中接收余高的 5×5 奶霜团子试玩盘面；每格以 `<Image mode="aspectFit" />` 展示真实 3D 软黏土团子，发光推荐格与彩虹星云大福带高亮框与脉冲光圈；支持点击 2+ 同色团子连消、点爆彩虹大福清大片、以及达成 3 次连爆后的「今日解压 100%」庆贺结果态（保留继续揉捏/重置按钮）。
  - `widget-footer`：唯一一个跳转落地页的胶囊主按钮（调用 SDK `navigateToMiniProgram`，携带当前试玩得分 `trialScore` 参数进入落地页），严格满足个人页作品「有且仅有一个落地页跳转入口」。
- Header 内 Tag：无。
- 变体与状态：
  - `initial`（开局试玩态）：5×5 精选高连消盘面，中央放置发光彩虹星云大福并附带轻柔「点我爆浆」浮标提示，顶部显示「点一下同色团子或彩虹大福」。
  - `result`（连爆解压达成态，点击消除 ≥ 3 次或解压度达 100%）：顶部展示「今日解压 100% · 揉爆 N 颗团子」，盘面正上方弹出暖莓红得分庆贺条并展示糯米猫团长欢呼，底部主按钮强化为「带着 XXX 分进完整 8 关」，同时仍可继续在盘面点消或点击「换一盘」刷新。
  - Loading / Empty：复用 `widget-body widget-adaptive` 与 `widget-state-message`，保留奶霜底板。
- 交互：
  - 5×5 团子格 | `onClick` 点击 | 2+ 同色团子立即弹跳消除、重排补落、触发轻震动与得分/解压度上涨；点击彩虹星云大福直接引爆 3×3 + 全屏同色消除并展示「爆浆超解压」浮标。
  - 「换一盘」轻量按钮 | `onClick` 点击 | 卡内就地刷新一盘新团子，不跳转落地页。
  - 底部主按钮「进入完整 8 关」 | `onClick` 点击 | 唯一落地页跳转入口，经 `navigateToMiniProgram` 携带 `trialScore` 跳转 `pages/index/index`。
- 两档布局：
  - 小档（343×300）：通过 `taro.createSelectorQuery()` 实测容器高度，当槽高 `<= 335px` 时进入紧凑档——隐藏副说明条、压缩头部至单行 34px、棋盘以正方形定比适配剩余高度（约 196×196px），每只团子保持 1:1 比例不被压扁，底部保留 38px 唯一主按钮，总高严格 `<= 300px` 无裁切。
  - 中档（370×442，弹性兼容更大屏）：头部展开看板娘气泡与彩色解压进度条，中部 5×5 奶油棋盘接收全部余高放大至约 286×286px 让 3D 黏土团子清晰饱满，下方附带轻量「换一盘」与饱满 44px 底部主按钮，无多余空带。
- 参考资产：无外部固定模板照搬，遵循 `opencard/src/pages/index/index.css` 预置壳层并在同目录追加业务样式。
- 背景：按 `widget.md` 与 `asset card-background` 写入 `feed/feed-card.json`。

## MicroApp（兴趣卡落地页）设计

- **风格与视觉连续性**：延续卡面同一套日系 3D 软黏土甜品屋视觉语言，底色采用暖草莓奶油渐变（`#FFEBF2` → `#FFF7EC` → `#FFEDF4`），与顶部 `<CustomNavSpace />` 连成同一连续视觉面，顶部导航文字设为 `'black'`。
- **页面结构（一屏无滚动，无底部页面切换导航条）**：
  1. 顶部操作行：关卡选择胶囊（点击弹出 8 大手工关 + 无尽关卡抽屉）、模式切换胶囊（闯关 / 无尽解压）、音效开关与特效图鉴按钮。
  2. 看板娘互动带：3D 软黏土「糯米猫团长」实时随连消/FEVER/通关切换可爱评语与弹跳动画。
  3. 紧凑仪表条 + 草莓奶昔 FEVER 狂热槽：目标团子/威化/棉花糖进度（使用同一套 3D 黏土团子图）、实时分数与三星条、剩余步数（无尽模式为 `∞`）。
  4. 居中饱满可玩消除棋盘（6×6 / 7×7 / 8×7）：手绘奶霜托盘内渲染 3D 软黏土团子图片（带缩放挤压弹性动效、选中光圈、4 连奶油火箭条纹箭头、2×2 寻宝小蜜蜂翅膀、L/T 爆浆炸弹光晕、5 连彩虹星云大福、焦糖威化格、蓬松棉花糖），支持**点选两格交换** + **轻划交换** + **双击特效原地引爆** + **任意两特效互换大招** + 真实平台 WAV 泡泡音效与手机轻震动！
  5. 底部纯业务道具操作栏（非页面切换导航）：软软锤、彩虹棒、大旋风、重开本关。
  6. 胜利结算弹层 / 步数耗尽免费续 5 步弹层 / 8 关选关弹层 / 特效合成图鉴弹层。

## 验收交接

- 功能与几何（待验证）：小档（343×300）与中档（370×442）两档下 5×5 棋盘完整居中、团子 1:1 比例无压扁、点击连消和彩虹爆浆实时更新分数与解压度、卡内唯一跳转按钮可带 `trialScore` 进入落地页；落地页一屏完整无纵向滚动、交换/连消/特效/道具/选关/无尽解压均可正常操作且控制台零报错。
- 视觉（待验证）：小档、中档、落地页首屏三张图视觉语言连贯，透明底 3D 黏土团子无杂边，主次焦点鲜明，无大块空带或重叠裁切。

## 视觉交接契约

```json
{
  "surface": "both",
  "mode": "image",
  "nativeReason": null,
  "basis": "糯米团子消消乐以具象可爱的 3D 软黏土动物大福角色与甜品屋看板娘为核心玩法载体，必须使用统一美术风格的真实透明底角色素材承载卡面 5x5 即时点消棋盘与落地页完整消消乐棋盘。",
  "visualFocus": "摆满手捏 3D 软黏土动物团子与发光彩虹星云大福的奶油甜品棋盘；卡面居中呈现 5x5 即点即爆试玩盘面配冠冕糯米猫实时反馈，落地页承接同一套 3D 黏土团子展开 6x6/7x7 交换三消、特效合体与 8 关闯关。",
  "assets": [
    {
      "id": "mochi-bunny",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：樱花粉软黏土草莓小兔团子圆润饱满、双耳清晰、眼神高光自然，棋盘格/黑/白底均无绿边与毛刺。"
    },
    {
      "id": "mochi-frog",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：抹茶绿小蛙团子头顶嫩芽与腮红清晰立体，品红幕抠图干净无品红残留。"
    },
    {
      "id": "mochi-chick",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：芒果黄小鸡布丁团子头顶羽簇与橙色小嘴可爱辨识度高，边缘锐利透明。"
    },
    {
      "id": "mochi-bear",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：天蓝蓝莓小熊团子圆耳与奶白鼻口质感细腻，绿幕抠图无杂色。"
    },
    {
      "id": "mochi-kitty",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：香芋紫小猫麻薯尖耳胡须与笑脸清晰，透明边缘干净完整。"
    },
    {
      "id": "mochi-shiba",
      "role": "subject",
      "status": "ready",
      "resourceFile": "src/constants/assets.ts",
      "observation": "经三联质检图确认：焦糖柴犬团子奶白豆眉与软萌表情鲜明，用于落地页进阶关卡，无品红边缘残留。"
    },
    {
      "id": "mochi-rainbow",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：柔和马卡龙彩虹漩涡星眼大福带金色小星星，视觉焦点突出，抠图边缘平滑无杂色。"
    },
    {
      "id": "mochi-mascot",
      "role": "subject",
      "status": "ready",
      "resourceFile": "opencard/src/constants/assets.ts",
      "observation": "经三联质检图确认：戴小金冠与奶油蝴蝶结的糯米猫团长甜美讨喜，三底质检零残留，小尺寸头像仍清晰可辨。"
    }
  ],
  "states": [
    {
      "surface": "OpenCard",
      "state": "initial",
      "focalContent": "5x5 奶油甜品烤盘内整齐排布的 3D 软黏土动物团子与中央发光彩虹星云大福，顶部配有糯米猫团长与实时得分/解压度指示，底部放置唯一进入完整闯关的主按钮。",
      "assetIds": ["mochi-bunny", "mochi-frog", "mochi-chick", "mochi-bear", "mochi-kitty", "mochi-rainbow", "mochi-mascot"],
      "small": "343x300 小档经真实容器高度测量进入紧凑态：顶部收拢为单行 34px 糯米猫头像+得分与解压度，隐藏次要提示行，5x5 棋盘严格保持 1:1 正方形约 192x192px 居中不压扁每只团子，底部保留 38px 唯一跳转主按钮，总高严格不超 300px 且零裁切。",
      "larger": "370x442 中档由中部棋盘容器以 flex:1 1 0 与 min-height:0 真正接收余高，5x5 奶油烤盘放大至约 276x276px 让每只 3D 黏土团子细腻饱满，同时顶部展开彩色解压进度条与糯米猫互动短句，下方保留换一盘轻量操作与 44px 主按钮，无空带。"
    },
    {
      "surface": "OpenCard",
      "state": "result",
      "focalContent": "玩家点爆 3 次以上或触发彩虹星云大福后进入解压庆贺反馈态：盘面顶部浮现暖莓红连爆得分徽章与糯米猫欢呼评语，解压指数达到 100%，仍可在 5x5 盘面继续畅消或带着试玩得分点击唯一主按钮进入落地页。",
      "assetIds": ["mochi-mascot", "mochi-rainbow", "mochi-bunny", "mochi-frog", "mochi-chick", "mochi-bear", "mochi-kitty"],
      "small": "343x300 小档保持 1:1 正方形棋盘不挤压，将解压达成反馈浓缩至单行高亮徽章（100% 满格 + 得分），底部主按钮文案动态升级为带分进入完整 8 关，文字与按钮完整无裁切。",
      "larger": "370x442 中档展开糯米猫团长庆贺语、100% 彩色解压满格条与揉爆总数统计，下方棋盘继续全尺寸可点消并可一键换盘，主按钮高亮呼吸引导进入落地页。"
    },
    {
      "surface": "MicroApp",
      "state": "result",
      "focalContent": "落地页首屏与关卡胜利/连消状态延续同一套 3D 软黏土动物团子、焦糖柴犬与皇冠糯米猫团长，一屏内完整呈现关卡目标、三星分数条、奶昔 FEVER 狂热槽、6x6/7x7 交互消除棋盘与底部软软锤/彩虹棒/大旋风道具栏。",
      "assetIds": ["mochi-mascot", "mochi-bunny", "mochi-frog", "mochi-chick", "mochi-bear", "mochi-kitty", "mochi-shiba", "mochi-rainbow"],
      "small": "小屏手机一屏无滚动自适应布局，压缩顶部间距保证棋盘正方形完整显示且目标/步数/道具按钮热区不小于 44px。",
      "larger": "大屏手机由中部棋盘区域自然放大接收余高，3D 软黏土团子与特效光效更清晰饱满，顶部导航避让区与暖草莓奶油背景连为一体。"
    }
  ]
}
```
