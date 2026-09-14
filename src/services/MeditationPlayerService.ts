// src/services/MeditationPlayerService.ts
import { Platform } from 'react-native';
import Sound from 'react-native-sound';

// Enable playback in silent mode — matches soundService.ts setup
Sound.setCategory('Playback', true);

class MeditationPlayerService {
  private sound: Sound | null = null;
  private _duration = 0;

  /**
   * Load a track by plain filename (e.g. 'smile.mp3').
   * Files must be in android/app/src/main/assets/ (or iOS main bundle).
   * react-native-sound v0.13.0 does NOT support require() — it only accepts
   * string filenames loaded via Sound.MAIN_BUNDLE.
   *
   * @param filename  Plain filename, e.g. 'smile.mp3'
   * @returns Duration in seconds once loaded
   */
  async load(filename: string): Promise<number> {
    return new Promise((resolve, reject) => {
      if (this.sound) {
        this.sound.release();
        this.sound = null;
      }
      // On Android, react-native-sound's MAIN_BUNDLE path strips the extension
      // and looks in res/raw/ — our files are in assets/ instead.
      // Passing "asset:/filename" bypasses the stripping and routes to
      // AssetManager.openFd(), which resolves correctly from android/app/src/main/assets/.
      const resolvedFilename = Platform.OS === 'android' ? `asset:/${filename}` : filename;
      console.log('[MeditationPlayerService] loading:', resolvedFilename);
      const s = new Sound(resolvedFilename, undefined, (err: any) => {
        if (err) {
          console.error('[MeditationPlayerService] Sound load error:', JSON.stringify(err));
          reject(new Error(typeof err === 'string' ? err : (err?.message ?? JSON.stringify(err))));
          return;
        }
        this.sound = s;
        this._duration = s.getDuration();
        console.log('[MeditationPlayerService] loaded OK, duration:', this._duration);
        resolve(this._duration);
      });
    });
  }

  /** Start playback. onComplete fires true when track ends naturally, false on error. */
  play(onComplete: (success: boolean) => void) {
    this.sound?.play(onComplete);
  }

  pause() {
    this.sound?.pause();
  }

  /** Resume after pause — same callback pattern as play(). */
  resume(onComplete: (success: boolean) => void) {
    this.sound?.play(onComplete);
  }

  /** Seek to absolute position in seconds (clamped to [0, duration]). */
  seek(seconds: number) {
    if (!this.sound) return;
    const clamped = Math.max(0, Math.min(seconds, this._duration));
    this.sound.setCurrentTime(clamped);
  }

  /** Seek forward or backward by delta seconds. */
  skip(deltaSec: number) {
    if (!this.sound) return;
    this.sound.getCurrentTime((t) => this.seek(t + deltaSec));
  }

  /** Returns current playback position in seconds. */
  getCurrentTime(): Promise<number> {
    return new Promise((resolve) => {
      if (!this.sound) { resolve(0); return; }
      this.sound.getCurrentTime((t) => resolve(t));
    });
  }

  get duration(): number {
    return this._duration;
  }

  stop() {
    this.sound?.stop();
  }

  /** Stop + release native resources. Call in component cleanup (useEffect return). */
  release() {
    this.sound?.stop();
    this.sound?.release();
    this.sound = null;
    this._duration = 0;
  }
}

export const meditationPlayerService = new MeditationPlayerService();
