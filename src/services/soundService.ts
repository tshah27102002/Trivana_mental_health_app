/**
 * Sound Service
 * Plays soothing audio feedback for rewards, achievements, and activity completion.
 * Uses react-native-sound with pre-loaded WAV files.
 */

import Sound from 'react-native-sound';
import { Platform } from 'react-native';

// Enable playback in silent mode on iOS
Sound.setCategory('Playback', true);

export type SoundType = 'reward' | 'achievement' | 'levelup' | 'streak' | 'complete' | 'wellness';

class SoundService {
  private sounds: Map<SoundType, Sound | null> = new Map();
  private loaded: boolean = false;
  private muted: boolean = false;
  private volume: number = 0.7;

  constructor() {
    this.preload();
  }

  /**
   * Pre-load all sound files for instant playback
   */
  private preload() {
    const soundSources: Record<SoundType, any> = {
      reward: require('../assets/sounds/reward_chime.wav'),
      achievement: require('../assets/sounds/achievement.wav'),
      levelup: require('../assets/sounds/levelup.wav'),
      streak: require('../assets/sounds/streak.wav'),
      complete: require('../assets/sounds/complete.wav'),
      wellness: require('../assets/sounds/wellness_chime.wav'),
    };

    Object.entries(soundSources).forEach(([type, source]) => {
      try {
        const sound = new Sound(source, (error) => {
          if (error) {
            console.warn(`⚠️ [SoundService] Failed to load sound ${type}:`, error?.message);
            this.sounds.set(type as SoundType, null);
          } else {
            sound.setVolume(this.volume);
            this.sounds.set(type as SoundType, sound);
          }
        });
      } catch (err) {
        console.warn(`⚠️ [SoundService] Error initializing sound ${type}:`, err);
        this.sounds.set(type as SoundType, null);
      }
    });

    this.loaded = true;
  }

  /**
   * Play a sound effect by type
   */
  play(type: SoundType): void {
    if (this.muted) return;

    const sound = this.sounds.get(type);
    if (!sound) {
      // Silently skip if sound not loaded
      return;
    }

    try {
      // Reset to beginning and play
      sound.stop(() => {
        sound.setCurrentTime(0);
        sound.play((success) => {
          if (!success) {
            console.warn(`⚠️ [SoundService] Playback failed for ${type}`);
          }
        });
      });
    } catch (err) {
      // Never crash the app over audio
      console.warn(`⚠️ [SoundService] Play error:`, err);
    }
  }

  /**
   * Play the matching sound for a reward toast type
   */
  playForRewardType(toastType: string): void {
    const typeMap: Record<string, SoundType> = {
      achievement: 'achievement',
      levelup: 'levelup',
      reward: 'reward',
      quest: 'achievement',
      streak: 'streak',
    };

    const soundType = typeMap[toastType] || 'reward';
    this.play(soundType);
  }

  /**
   * Set the volume for all sounds (0.0 – 1.0)
   */
  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.sounds.forEach((sound) => {
      if (sound) {
        sound.setVolume(this.volume);
      }
    });
  }

  /**
   * Mute / unmute all sounds
   */
  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  /**
   * Check if sounds are muted
   */
  isMuted(): boolean {
    return this.muted;
  }

  /**
   * Release all sound resources (call on app shutdown)
   */
  release(): void {
    this.sounds.forEach((sound) => {
      if (sound) {
        sound.release();
      }
    });
    this.sounds.clear();
    this.loaded = false;
  }
}

export const soundService = new SoundService();
export default soundService;
