import Taro from '@tarojs/taro';
import { GAME_SFX } from '@/constants/assets';

export type SfxKind = 'pop' | 'special' | 'win';

class LandingSfxManager {
  private enabled = true;
  private activeCtx: Taro.InnerAudioContext | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.stopAll();
    }
  }

  public stopAll(): void {
    if (this.activeCtx) {
      try {
        this.activeCtx.stop();
        this.activeCtx.destroy();
      } catch {
        // Ignore cleanup errors
      }
      this.activeCtx = null;
    }
  }

  public play(kind: SfxKind, burstTier = 1): void {
    if (!this.enabled) return;

    const pulseCount = burstTier >= 4 ? 3 : burstTier === 3 ? 2 : 1;
    const vibType: 'light' | 'medium' | 'heavy' =
      burstTier >= 3 ? 'heavy' : kind === 'special' || burstTier === 2 ? 'medium' : 'light';

    const fireVibrate = () => {
      try {
        Taro.vibrateShort({ type: vibType }).catch((err) => {
          console.warn('[landing-sfx] vibrateShort failed', err);
        });
      } catch {
        // Ignore on environments without vibration
      }
    };

    fireVibrate();
    for (let i = 1; i < pulseCount; i++) {
      setTimeout(fireVibrate, i * 95);
    }

    const src = GAME_SFX[kind];
    if (!src) return;

    try {
      this.stopAll();
      const ctx = Taro.createInnerAudioContext();
      ctx.obeyMuteSwitch = false;
      ctx.src = src;
      ctx.onError((err) => {
        console.warn('[landing-sfx] audio playback error', { src, err });
      });
      this.activeCtx = ctx;
      ctx.play();
    } catch (err) {
      console.warn('[landing-sfx] createInnerAudioContext failed', { src, err });
    }
  }
}

export const landingSfx = new LandingSfxManager();
