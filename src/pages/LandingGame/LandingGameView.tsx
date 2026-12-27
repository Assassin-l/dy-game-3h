import React, { useEffect, useRef, useState } from 'react';
import {
  MarshmallowIcon,
  MochiBadgeIcon,
  MochiMascot,
  WaferIcon,
} from '../../components/MochiIcons';
import { audioEngine } from '../../game/audioEngine';
import {
  loadStarsMap,
  loadUnlockedLevel,
  MochiGameController,
} from '../../game/gameController';
import { HANDCRAFTED_LEVELS } from '../../game/levels';
import { BoosterType, GameHUDState, GameMode } from '../../game/types';

interface LandingGameViewProps {
  onBackToCard: () => void;
}

const INITIAL_HUD: GameHUDState = {
  mode: 'levels',
  levelId: 1,
  levelTitle: '软糯开张',
  levelSubtitle: '轻松上手 · 感受爆浆连消',
  score: 0,
  bestScore: 0,
  starScores: [1200, 2600, 4200],
  movesLeft: 18,
  maxMoves: 18,
  goals: [],
  combo: 0,
  maxCombo: 0,
  feverProgress: 0,
  feverActive: false,
  feverTurnsLeft: 0,
  status: 'playing',
  mascotMood: 'idle',
  mascotMessage: '揉一揉小团子，烦恼全消掉~',
  boosters: { hammer: 2, rainbow: 1, shuffle: 2 },
  activeBooster: null,
  starsEarned: 0,
  totalPopped: 0,
};

export const LandingGameView: React.FC<LandingGameViewProps> = ({ onBackToCard }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<MochiGameController | null>(null);

  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);
  const [sfxOn, setSfxOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(true);
  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [unlockedLevel, setUnlockedLevel] = useState(() => loadUnlockedLevel());
  const [starsMap, setStarsMap] = useState<Record<number, number>>(() => loadStarsMap());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = new MochiGameController(canvas, (nextHud) => {
      setHud(nextHud);
      if (nextHud.status === 'won') {
        setUnlockedLevel(loadUnlockedLevel());
        setStarsMap(loadStarsMap());
      }
    });
    controllerRef.current = ctrl;

    const onResize = () => ctrl.resize();
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(() => ctrl.resize());
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, []);

  // Staggered star chimes when victory modal opens
  useEffect(() => {
    if (hud.status !== 'won') return;
    const timers: number[] = [];
    for (let i = 0; i < hud.starsEarned; i++) {
      timers.push(window.setTimeout(() => audioEngine.playStar(i), 380 + i * 260));
    }
    return () => timers.forEach((id) => clearTimeout(id));
  }, [hud.status, hud.starsEarned]);

  const handleSwitchMode = (mode: GameMode) => {
    audioEngine.unlock();
    audioEngine.playButton();
    if (mode === 'zen') {
      controllerRef.current?.startLevel(0, 'zen');
    } else {
      controllerRef.current?.startLevel(Math.max(1, hud.levelId || 1), 'levels');
    }
  };

  const handleSelectLevel = (id: number) => {
    audioEngine.unlock();
    audioEngine.playButton();
    setShowLevelPicker(false);
    controllerRef.current?.startLevel(id, 'levels');
  };

  const handleRestart = () => {
    audioEngine.unlock();
    audioEngine.playButton();
    controllerRef.current?.startLevel(hud.levelId, hud.mode);
  };

  const handleNextLevel = () => {
    audioEngine.unlock();
    audioEngine.playButton();
    controllerRef.current?.startLevel(hud.levelId + 1, 'levels');
  };

  const handleBooster = (type: BoosterType) => {
    controllerRef.current?.toggleBooster(type);
  };

  const toggleSfx = () => {
    audioEngine.unlock();
    const next = !sfxOn;
    setSfxOn(next);
    audioEngine.setSfxEnabled(next);
    if (next) audioEngine.playButton();
  };

  const toggleBgm = () => {
    audioEngine.unlock();
    const next = !bgmOn;
    setBgmOn(next);
    audioEngine.setBgmEnabled(next);
    audioEngine.playButton();
  };

  const maxStarScore = hud.starScores[2] || 4000;
  const scorePct = Math.min(100, Math.round((hud.score / maxStarScore) * 100));

  return (
    <div className={`landing-shell ${hud.feverActive ? 'landing-fever' : ''}`}>
      {/* Soft floating clouds & pastel backdrop */}
      <div className="bg-clouds" aria-hidden="true">
        <span className="cloud c1" />
        <span className="cloud c2" />
        <span className="cloud c3" />
      </div>

      {/* Top Navigation & Controls */}
      <header className="top-bar">
        <button
          type="button"
          className="pill-btn pill-back"
          onClick={() => {
            audioEngine.playButton();
            onBackToCard();
          }}
          title="切换至抖音兴趣卡卡面"
        >
          📱 卡面
        </button>

        <button
          type="button"
          className="level-title-pill"
          onClick={() => {
            audioEngine.unlock();
            audioEngine.playButton();
            setShowLevelPicker(true);
          }}
        >
          {hud.mode === 'zen' ? (
            <span>☁️ 无尽解压工坊</span>
          ) : (
            <>
              <span className="lvl-badge">第 {hud.levelId} 关</span>
              <span className="lvl-name">{hud.levelTitle}</span>
              <span className="lvl-caret">▾</span>
            </>
          )}
        </button>

        <div className="top-icons">
          <button
            type="button"
            className={`icon-circle ${sfxOn ? 'on' : 'off'}`}
            onClick={toggleSfx}
            title={sfxOn ? '关闭音效' : '开启音效'}
          >
            {sfxOn ? '🔊' : '🔇'}
          </button>
          <button
            type="button"
            className={`icon-circle ${bgmOn ? 'on' : 'off'}`}
            onClick={toggleBgm}
            title={bgmOn ? '关闭八音盒音乐' : '开启八音盒音乐'}
          >
            {bgmOn ? '🎵' : '🔕'}
          </button>
          <button
            type="button"
            className="icon-circle on"
            onClick={() => {
              audioEngine.playButton();
              setShowGuide(true);
            }}
            title="特效合成图鉴"
          >
            ?
          </button>
        </div>
      </header>

      {/* Mascot Companion + Mode Toggle */}
      <section className="mascot-strip">
        <MochiMascot mood={hud.mascotMood} />
        <div className="mascot-bubble">
          <p className="mascot-text">{hud.mascotMessage}</p>
        </div>
        <div className="mode-switch-mini">
          <button
            type="button"
            className={hud.mode === 'levels' ? 'active' : ''}
            onClick={() => handleSwitchMode('levels')}
          >
            闯关
          </button>
          <button
            type="button"
            className={hud.mode === 'zen' ? 'active' : ''}
            onClick={() => handleSwitchMode('zen')}
          >
            解压
          </button>
        </div>
      </section>

      {/* HUD Card: Goals + Score + Moves */}
      <section className="hud-dashboard">
        {/* Left: Level Goals or Zen Stats */}
        <div className="hud-goals">
          {hud.mode === 'levels' ? (
            hud.goals.map((g, idx) => {
              const remain = Math.max(0, g.target - g.current);
              const done = remain === 0;
              return (
                <div key={idx} className={`goal-chip ${done ? 'goal-done' : ''}`}>
                  {g.kind === 'mochi' && g.color !== undefined && (
                    <MochiBadgeIcon color={g.color} size={24} />
                  )}
                  {g.kind === 'wafer' && <WaferIcon size={22} />}
                  {g.kind === 'marshmallow' && <MarshmallowIcon size={22} />}
                  <span className="goal-count">{done ? '✓' : remain}</span>
                </div>
              );
            })
          ) : (
            <div className="zen-stats">
              <div className="zen-chip">
                <span className="zen-k">已消除</span>
                <span className="zen-v">{hud.totalPopped}</span>
              </div>
              <div className="zen-chip">
                <span className="zen-k">最高连消</span>
                <span className="zen-v">{hud.maxCombo}×</span>
              </div>
            </div>
          )}
        </div>

        {/* Center: Score & Star Bar */}
        <div className="hud-score-box">
          <div className="score-row">
            <span className="score-num">{hud.score.toLocaleString()}</span>
            {hud.combo >= 2 && <span className="combo-pill">{hud.combo}×连消</span>}
          </div>
          <div className="star-bar-track">
            <div className="star-bar-fill" style={{ width: `${scorePct}%` }} />
            <div className="star-markers">
              {[0, 1, 2].map((i) => {
                const reached = hud.score >= hud.starScores[i];
                return (
                  <span key={i} className={`mini-star ${reached ? 'lit' : ''}`}>
                    ★
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Moves Counter */}
        <div
          className={`hud-moves ${
            hud.mode === 'levels' && hud.movesLeft <= 4 ? 'moves-low' : ''
          }`}
        >
          <span className="moves-label">{hud.mode === 'zen' ? '无限' : '步数'}</span>
          <span className="moves-val">{hud.mode === 'zen' ? '∞' : hud.movesLeft}</span>
        </div>
      </section>

      {/* Strawberry Milkshake FEVER Gauge */}
      <div className={`fever-strip ${hud.feverActive ? 'fever-on' : ''}`}>
        <span className="fever-label">
          {hud.feverActive
            ? `🌈 FEVER 得分×2（剩 ${hud.feverTurnsLeft} 步）`
            : '🍓 奶昔狂热槽'}
        </span>
        <div className="fever-track">
          <div className="fever-fill" style={{ width: `${hud.feverProgress}%` }} />
        </div>
        <span className="fever-pct">{hud.feverProgress}%</span>
      </div>

      {/* Main Playable 60fps Canvas Board */}
      <main className="board-stage">
        {hud.activeBooster && (
          <div className="booster-banner">
            {hud.activeBooster === 'hammer'
              ? '🔨 请点击棋盘上任意团子或障碍物敲碎它！'
              : '🌈 请点击任意普通团子变成彩虹大福！'}
            <button
              type="button"
              onClick={() => handleBooster(hud.activeBooster!)}
              className="booster-cancel"
            >
              取消
            </button>
          </div>
        )}
        <canvas ref={canvasRef} className="game-canvas" />
      </main>

      {/* Bottom Cute Boosters Bar */}
      <footer className="booster-dock">
        <button
          type="button"
          className={`booster-btn ${hud.activeBooster === 'hammer' ? 'armed' : ''}`}
          onClick={() => handleBooster('hammer')}
          disabled={hud.status !== 'playing'}
        >
          <span className="b-icon">🔨</span>
          <span className="b-name">软软锤</span>
          <span className="b-badge">{hud.boosters.hammer}</span>
        </button>

        <button
          type="button"
          className={`booster-btn ${hud.activeBooster === 'rainbow' ? 'armed' : ''}`}
          onClick={() => handleBooster('rainbow')}
          disabled={hud.status !== 'playing'}
        >
          <span className="b-icon">🌈</span>
          <span className="b-name">彩虹棒</span>
          <span className="b-badge">{hud.boosters.rainbow}</span>
        </button>

        <button
          type="button"
          className="booster-btn"
          onClick={() => handleBooster('shuffle')}
          disabled={hud.status !== 'playing'}
        >
          <span className="b-icon">🌀</span>
          <span className="b-name">大旋风</span>
          <span className="b-badge">{hud.boosters.shuffle}</span>
        </button>

        <button type="button" className="booster-btn booster-reset" onClick={handleRestart}>
          <span className="b-icon">↺</span>
          <span className="b-name">重来</span>
        </button>
      </footer>

      {/* Victory Modal */}
      {hud.status === 'won' && (
        <div className="modal-backdrop">
          <div className="result-card win-card">
            <div className="result-ribbon">🎉 软糯大通关 🎉</div>
            <div className="big-stars">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`big-star ${n <= hud.starsEarned ? 'earned' : ''}`}
                  style={{ animationDelay: `${n * 0.16}s` }}
                >
                  ★
                </span>
              ))}
            </div>
            <h3 className="result-title">
              第 {hud.levelId} 关 · {hud.levelTitle}
            </h3>
            <div className="result-stats">
              <div className="r-stat">
                <span>本关得分</span>
                <strong>{hud.score.toLocaleString()}</strong>
              </div>
              <div className="r-stat">
                <span>最高连消</span>
                <strong>{hud.maxCombo}×</strong>
              </div>
              <div className="r-stat">
                <span>历史最高</span>
                <strong>{hud.bestScore.toLocaleString()}</strong>
              </div>
            </div>
            {hud.starsEarned === 3 && (
              <div className="bonus-gift">🎁 三星奖励：软软小木槌 +1！</div>
            )}
            <div className="result-actions">
              <button type="button" className="btn-secondary" onClick={handleRestart}>
                ↺ 再刷高分
              </button>
              <button type="button" className="btn-primary" onClick={handleNextLevel}>
                下一关 ✨ →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Out of Moves Modal */}
      {hud.status === 'lost' && (
        <div className="modal-backdrop">
          <div className="result-card lose-card">
            <div className="result-ribbon lose-ribbon">🥺 差一点点就成功啦</div>
            <MochiMascot mood="worried" />
            <h3 className="result-title">小团子们还在等你呢~</h3>
            <p className="result-desc">
              模拟抖音小游戏“激励续步”体验，点下方按钮立即免费续 5 步继续冲关！
            </p>
            <div className="result-actions">
              <button type="button" className="btn-secondary" onClick={handleRestart}>
                ↺ 重新挑战
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => controllerRef.current?.addExtraMoves(5)}
              >
                💖 免费续 +5 步
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Picker Modal */}
      {showLevelPicker && (
        <div className="modal-backdrop" onClick={() => setShowLevelPicker(false)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h3>🍰 选择甜品关卡</h3>
              <button
                type="button"
                className="close-x"
                onClick={() => setShowLevelPicker(false)}
              >
                ✕
              </button>
            </div>
            <div className="level-grid">
              {HANDCRAFTED_LEVELS.map((lvl) => {
                const locked = false; // Allow free exploration of all 8 handcrafted levels!
                const stars = starsMap[lvl.id] || 0;
                const isCur = hud.mode === 'levels' && hud.levelId === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={locked}
                    className={`lvl-tile ${isCur ? 'current' : ''} ${
                      lvl.id <= unlockedLevel ? 'unlocked' : ''
                    }`}
                    onClick={() => handleSelectLevel(lvl.id)}
                  >
                    <span className="lt-num">{lvl.id}</span>
                    <span className="lt-name">{lvl.title}</span>
                    <span className="lt-stars">
                      {'★'.repeat(stars)}
                      {'☆'.repeat(3 - stars)}
                    </span>
                  </button>
                );
              })}
              {/* Endless procedural stage button */}
              <button
                type="button"
                className="lvl-tile endless-tile"
                onClick={() => handleSelectLevel(Math.max(9, unlockedLevel))}
              >
                <span className="lt-num">#{Math.max(9, unlockedLevel)}</span>
                <span className="lt-name">无尽关卡</span>
                <span className="lt-stars">✨∞✨</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Special Combo Cheatsheet Modal */}
      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="sheet-card guide-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h3>✨ 软糯特效合成图鉴</h3>
              <button type="button" className="close-x" onClick={() => setShowGuide(false)}>
                ✕
              </button>
            </div>
            <ul className="guide-list">
              <li>
                <span className="g-emoji">🚀</span>
                <div>
                  <strong>4 连消 → 奶油火箭</strong>
                  <p>发射整行或整列奶油激光，唰地一下全部清光！</p>
                </div>
              </li>
              <li>
                <span className="g-emoji">🐝</span>
                <div>
                  <strong>2×2 田字消 → 寻宝小蜜蜂</strong>
                  <p>扑扇小翅膀精准飞向关卡目标（威化/棉花糖/指定团子）！</p>
                </div>
              </li>
              <li>
                <span className="g-emoji">💥</span>
                <div>
                  <strong>L 型 / T 型消 → 爆浆大福炸弹</strong>
                  <p>强力震屏 3×3 爆浆大爆炸，超解压！</p>
                </div>
              </li>
              <li>
                <span className="g-emoji">🌈</span>
                <div>
                  <strong>5 连消 → 彩虹星云大福</strong>
                  <p>和任意团子交换，吸光全屏同色团子！</p>
                </div>
              </li>
              <li className="guide-super">
                <span className="g-emoji">🎇</span>
                <div>
                  <strong>超级大招：任意 2 个特效互换！</strong>
                  <p>火箭+炸弹=3行3列巨型激光！彩虹+火箭=满屏火箭雨！双击特效也能原地引爆哦~</p>
                </div>
              </li>
            </ul>
            <button
              type="button"
              className="btn-primary full-w"
              onClick={() => setShowGuide(false)}
            >
              我学会啦，开消！🍬
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
