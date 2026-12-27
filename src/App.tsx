import React, { useState } from 'react';
import { FeedCardView } from './card/FeedCardView';
import { audioEngine } from './game/audioEngine';
import { LandingGameView } from './pages/LandingGame/LandingGameView';

type ViewMode = 'landing' | 'card';

export const App: React.FC = () => {
  const [view, setView] = useState<ViewMode>('landing');
  const [showSafeZone, setShowSafeZone] = useState(false);

  const switchView = (next: ViewMode) => {
    audioEngine.unlock();
    audioEngine.playButton();
    setView(next);
  };

  return (
    <div className="app-studio-bg">
      {/* Desktop Showcase Switcher Bar (demonstrating Douyin Interest Card dual-layer architecture) */}
      <div className="studio-toolbar">
        <div className="toolbar-brand">
          <span className="brand-dot">🍡</span>
          <span className="brand-title">糯米团子消消乐</span>
          <span className="brand-tag">抖音兴趣卡双层架构</span>
        </div>

        <div className="toolbar-tabs">
          <button
            type="button"
            className={`tb-tab ${view === 'card' ? 'active' : ''}`}
            onClick={() => switchView('card')}
          >
            📱 抖音兴趣卡 · 卡面试玩
          </button>
          <button
            type="button"
            className={`tb-tab ${view === 'landing' ? 'active' : ''}`}
            onClick={() => switchView('landing')}
          >
            🎮 落地页 · 完整消消乐
          </button>
          {view === 'card' && (
            <button
              type="button"
              className={`tb-safe ${showSafeZone ? 'active' : ''}`}
              onClick={() => setShowSafeZone((v) => !v)}
            >
              📐 {showSafeZone ? '隐藏安全区' : '显示安全区'}
            </button>
          )}
        </div>
      </div>

      {/* 9:16 Mobile Frame Container */}
      <div className="phone-stage">
        <div className="phone-bezel">
          {view === 'card' ? (
            <FeedCardView
              onEnterLanding={() => switchView('landing')}
              showSafeZone={showSafeZone}
            />
          ) : (
            <LandingGameView onBackToCard={() => switchView('card')} />
          )}
        </div>
      </div>
    </div>
  );
};

export default App;
