/**
 * BACKGROUND COLLECTION STATUS
 *
 * Persists a rolling log of background snapshot runs so the dashboard can
 * show real "what just happened" diagnostics without having to scrape logcat.
 *
 * Design goals:
 * - Cheap, append-only, capped at MAX_LOG_ENTRIES so AsyncStorage stays small.
 * - Records *which sources* succeeded/failed plus an error excerpt.
 * - Records the trigger (foreground service loop, background fetch fallback,
 *   app launch, foreground resume, manual user tap, headless task).
 *
 * Read by:
 * - `ImprovedBackgroundCollectionService.collectSnapshot()` (write)
 * - `BackgroundCollectionStatus.getRunLog()` (UI read)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const RUN_LOG_KEY = 'bg_snapshot_run_log_v1';
const MAX_LOG_ENTRIES = 50;

export type SnapshotTrigger =
  | 'foreground_service'
  | 'background_fetch'
  | 'app_launch'
  | 'foreground_resume'
  | 'manual'
  | 'headless_task'
  | 'catch_up';

export type SnapshotSourceResult = 'ok' | 'empty' | 'timeout' | 'error' | 'skipped';

export interface SnapshotRunEntry {
  timestamp: number;
  durationMs: number;
  trigger: SnapshotTrigger;
  sources: {
    activity: SnapshotSourceResult;
    phone_usage: SnapshotSourceResult;
    location: SnapshotSourceResult;
    health?: SnapshotSourceResult;
    features?: SnapshotSourceResult;
  };
  errors?: Partial<Record<keyof SnapshotRunEntry['sources'], string>>;
  successCount: number;
  totalSources: number;
}

class BackgroundCollectionStatus {
  /**
   * Append a new snapshot run entry to the rolling log.
   * Runs in best-effort mode — never throws so background loops can't be
   * killed by AsyncStorage hiccups.
   */
  async appendRun(entry: SnapshotRunEntry): Promise<void> {
    try {
      const existing = await this.getRunLog();
      const updated = [entry, ...existing].slice(0, MAX_LOG_ENTRIES);
      await AsyncStorage.setItem(RUN_LOG_KEY, JSON.stringify(updated));
    } catch (error) {
      console.warn('[BGStatus] appendRun error:', error);
    }
  }

  /** Most recent first. */
  async getRunLog(): Promise<SnapshotRunEntry[]> {
    try {
      const raw = await AsyncStorage.getItem(RUN_LOG_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async getLatestRun(): Promise<SnapshotRunEntry | null> {
    const log = await this.getRunLog();
    return log.length > 0 ? log[0] : null;
  }

  /**
   * Returns rough health derived from the most recent runs.
   * - "ok": last run within 30 minutes and at least one source succeeded.
   * - "stale": last run > 30 min ago (likely service died / OEM kill).
   * - "degraded": last run recent but every source failed.
   * - "unknown": no runs yet.
   */
  async getHealth(): Promise<{
    state: 'ok' | 'stale' | 'degraded' | 'unknown';
    minutesSinceLastRun: number | null;
    consecutiveFailures: number;
  }> {
    const log = await this.getRunLog();
    if (log.length === 0) {
      return { state: 'unknown', minutesSinceLastRun: null, consecutiveFailures: 0 };
    }

    const last = log[0];
    const minutesSinceLastRun = Math.round((Date.now() - last.timestamp) / 60000);

    let consecutiveFailures = 0;
    for (const run of log) {
      if (run.successCount === 0) {
        consecutiveFailures += 1;
      } else {
        break;
      }
    }

    if (minutesSinceLastRun > 30) {
      return { state: 'stale', minutesSinceLastRun, consecutiveFailures };
    }
    if (last.successCount === 0) {
      return { state: 'degraded', minutesSinceLastRun, consecutiveFailures };
    }
    return { state: 'ok', minutesSinceLastRun, consecutiveFailures };
  }

  async clear(): Promise<void> {
    await AsyncStorage.removeItem(RUN_LOG_KEY);
  }
}

export default new BackgroundCollectionStatus();
export { BackgroundCollectionStatus };
