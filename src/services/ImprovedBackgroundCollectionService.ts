/**
 * BACKGROUND COLLECTION ORCHESTRATOR
 *
 * Real, resilient background data collection on both platforms:
 *
 * Android (hybrid):
 *  1) `react-native-background-actions` foreground service:
 *     - persistent notification
 *     - sleeps `COLLECTION_INTERVAL_MS` (15 min) between snapshots
 *     - survives app swipe-away as long as user grants notifications + lets us
 *       avoid battery optimization
 *  2) `react-native-background-fetch` periodic safety-net:
 *     - kicks a snapshot every ~15 min via WorkManager
 *     - re-registers automatically after device boot (`startOnBoot: true`)
 *     - covers the case where OEM task killers stop the foreground service
 *
 * iOS:
 *  - `react-native-background-fetch` BGTaskScheduler (~15 min, OS-controlled)
 *  - HeadlessJS task survives termination
 *
 * Catch-up (foreground or app launch):
 *  - On every foreground transition, call `catchUp()` to fill gaps using
 *    Health Connect / HealthKit + usage stats + stored location contexts.
 *  - If we missed >24h, also re-collect yesterday's ML feature window.
 *
 * Observability:
 *  - Every snapshot run is appended to `BackgroundCollectionStatus` so the
 *    dashboard can show real "what's happening" diagnostics.
 *
 * Single canonical entrypoint:
 *  - Call `BackgroundCollectionOrchestrator.start(userId)` exactly once after
 *    auth. All other entrypoints (dashboard mount, headless task, foreground
 *    resume) go through `ensureReady()` which is idempotent.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, AppState, AppStateStatus, PermissionsAndroid } from 'react-native';
import BackgroundFetch from 'react-native-background-fetch';
import BackgroundService from 'react-native-background-actions';
import UnifiedMLDataCollector from './UnifiedMLDataCollector';
import ImprovedLocationService from './ImprovedLocationService';
import ImprovedActivityService from './ImprovedActivityService';
import ImprovedUnlockTracker from './ImprovedUnlockTracker';
import UnifiedDatabaseService from './UnifiedDatabaseService';
import ContinuousTrackingService from './ContinuousTrackingService';
import HealthDataAggregator from './HealthDataAggregator';
import AndroidHealthConnectService from './AndroidHealthConnectService';
import MLDataSyncService from './MLDataSyncService';
import BackgroundCollectionStatus, {
  SnapshotRunEntry,
  SnapshotSourceResult,
  SnapshotTrigger,
} from './BackgroundCollectionStatus';

const COLLECTION_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const SCHEDULE_KEY = 'bg_collection_schedule_v2';
const PER_SOURCE_TIMEOUT_MS = 25 * 1000; // 25s per source — well under iOS 30s window
/** Min interval between automatic ML feature extractions after snapshots (per user). */
const ML_FEATURE_EXTRACT_THROTTLE_MS = 45 * 60 * 1000;
const ML_LAST_FEATURE_EXTRACT_PREFIX = 'ml_bg_last_feature_extract_ms_';

interface CollectionSchedule {
  isRunning: boolean;
  userId: string | null;
  lastCollectionTimestamp: number | null;
  lastCatchUpTimestamp: number | null;
  collectionCount: number;
}

/**
 * Wrap a promise with a timeout. Resolves with the result or rejects with
 * a "timeout" error after `ms`. Used per-source so one stuck call cannot
 * stall the entire 15-minute snapshot loop.
 */
function withTimeout<T>(label: string, promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`[timeout] ${label} > ${ms}ms`));
    }, ms);
    promise
      .then(value => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch(err => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

class BackgroundCollectionOrchestrator {
  private static instance: BackgroundCollectionOrchestrator;
  userId: string | null = null;
  private isRunning: boolean = false;
  private isStarting: boolean = false;
  private appStateSubscription: any = null;
  private servicesInitialized: boolean = false;
  private androidFetchConfigured: boolean = false;

  private constructor() {}

  static getInstance(): BackgroundCollectionOrchestrator {
    if (!BackgroundCollectionOrchestrator.instance) {
      BackgroundCollectionOrchestrator.instance = new BackgroundCollectionOrchestrator();
    }
    return BackgroundCollectionOrchestrator.instance;
  }

  /**
   * Canonical entrypoint. Call exactly once after auth.
   * Idempotent — repeated calls for the same user short-circuit.
   */
  async start(userId: string): Promise<void> {
    if (this.isRunning && this.userId === userId) {
      console.log('[BGOrchestrator] Already running for user', userId);
      return;
    }

    if (this.isStarting) {
      console.log('[BGOrchestrator] Start already in progress, skipping');
      return;
    }

    this.isStarting = true;
    this.userId = userId;

    try {
      console.log('[BGOrchestrator] Starting background collection');
      console.log(`  Platform: ${Platform.OS}, User: ${userId}`);

      await this.ensureReady('app_launch');

      // Platform-specific *primary* mechanism.
      if (Platform.OS === 'ios') {
        await this.configureBackgroundFetch();
      } else if (Platform.OS === 'android') {
        await this.startAndroidForegroundService();
        // Android hybrid: also configure BackgroundFetch as a safety-net so
        // that even if the foreground service dies (OEM kill, low memory),
        // a periodic WorkManager job still fires snapshots.
        await this.configureBackgroundFetch();
      }

      this.setupAppStateListener();

      this.isRunning = true;

      await this.saveSchedule({
        isRunning: true,
        userId,
        lastCollectionTimestamp: null,
        lastCatchUpTimestamp: null,
        collectionCount: 0,
      });

      // Start the ML data sync loop in the background (non-blocking).
      MLDataSyncService.initialize().catch(err =>
        console.warn('[BGOrchestrator] MLDataSyncService init warning:', err)
      );

      // Initial snapshot so the user sees fresh data immediately.
      await this.collectSnapshot('app_launch');

      console.log('[BGOrchestrator] Background collection started successfully');
    } catch (error) {
      console.error('[BGOrchestrator] Failed to start:', error);
    } finally {
      this.isStarting = false;
    }
  }

  /**
   * Stop all background collection. Used on logout / explicit user disable.
   */
  async stop(): Promise<void> {
    try {
      if (Platform.OS === 'android') {
        try {
          await BackgroundService.stop();
        } catch (e) {
          console.warn('[BGOrchestrator] BackgroundService.stop error:', e);
        }
      }

      try {
        BackgroundFetch.stop();
      } catch (e) {
        console.warn('[BGOrchestrator] BackgroundFetch.stop error:', e);
      }

      try {
        await ContinuousTrackingService.stop();
      } catch (error) {
        console.warn('[BGOrchestrator] ContinuousTrackingService stop error:', error);
      }

      if (this.appStateSubscription) {
        this.appStateSubscription.remove();
        this.appStateSubscription = null;
      }

      this.isRunning = false;

      await this.saveSchedule({
        isRunning: false,
        userId: this.userId,
        lastCollectionTimestamp: null,
        lastCatchUpTimestamp: null,
        collectionCount: 0,
      });

      console.log('[BGOrchestrator] Stopped');
    } catch (error) {
      console.error('[BGOrchestrator] Error stopping:', error);
    }
  }

  /**
   * Idempotent setup that *every* entrypoint runs (app launch, headless task,
   * foreground service loop, BackgroundFetch fallback, foreground resume,
   * manual collect tap). Safe to call repeatedly.
   *
   * - Restores `userId` from AsyncStorage if missing (covers headless context).
   * - Initializes SQLite, location, unlock tracker, and continuous activity
   *   tracking on Android.
   * - Each step swallows its own error so a single failure can't break the
   *   pipeline.
   */
  async ensureReady(_trigger: SnapshotTrigger = 'foreground_service'): Promise<void> {
    if (!this.userId) {
      try {
        const saved = await AsyncStorage.getItem(SCHEDULE_KEY);
        if (saved) {
          const schedule = JSON.parse(saved) as CollectionSchedule;
          if (schedule.userId) {
            this.userId = schedule.userId;
            console.log('[BGOrchestrator] ensureReady: restored userId from schedule');
          }
        }
      } catch (e) {
        console.warn('[BGOrchestrator] ensureReady: failed to restore userId:', e);
      }
    }

    // Database first — every saver path requires it.
    try {
      await UnifiedDatabaseService.initialize();
    } catch (e) {
      console.warn('[BGOrchestrator] ensureReady: DB init error:', e);
    }

    if (this.servicesInitialized) {
      return;
    }

    // Foundational collectors. ImprovedActivityService is *not* started here on
    // Android — ContinuousTrackingService owns sensors to avoid double subs.
    const steps: { name: string; init: () => Promise<unknown> }[] = [
      { name: 'Location', init: () => ImprovedLocationService.initialize() },
      { name: 'UnlockTracker', init: () => ImprovedUnlockTracker.initialize() },
      { name: 'HealthAggregator', init: () => HealthDataAggregator.initialize() },
    ];

    for (const step of steps) {
      try {
        await step.init();
        console.log(`  [BGOrchestrator] ${step.name} initialized`);
      } catch (error) {
        console.warn(`  [BGOrchestrator] ${step.name} init failed:`, error);
      }
    }

    if (Platform.OS === 'android' && this.userId) {
      try {
        await ContinuousTrackingService.start(this.userId);
        console.log('  [BGOrchestrator] ContinuousTrackingService started');
      } catch (error) {
        console.warn('  [BGOrchestrator] ContinuousTrackingService start failed:', error);
      }
    }

    this.servicesInitialized = true;
  }

  /**
   * Called on EVERY app foreground.
   * - Fills gaps using Health Connect + usage stats + stored contexts.
   * - If the app was closed for >24h, also re-collects yesterday's ML
   *   features so the dashboard stays continuous.
   */
  async catchUp(userId?: string): Promise<void> {
    const uid = userId || this.userId;
    if (!uid) {
      console.warn('[BGOrchestrator] catchUp called without userId');
      return;
    }
    this.userId = uid;

    try {
      console.log('[BGOrchestrator] Catching up — filling data gaps');

      await this.ensureReady('catch_up');

      const schedule = await this.getSchedule();
      const lastCollection = schedule.lastCollectionTimestamp || 0;
      const gapMinutes = lastCollection > 0
        ? Math.round((Date.now() - lastCollection) / 60000)
        : Infinity;
      console.log(
        `[BGOrchestrator] catchUp: last collection ${gapMinutes === Infinity ? 'never' : `${gapMinutes}m ago`}`
      );

      // 1. Health gap fill — Health Connect / HealthKit can give us
      //    retroactive data spanning hours/days, which is the core of the
      //    "hybrid backfill" model.
      await this.fillHealthGap(uid);

      // 2. Snapshot now (sensors + phone usage + location).
      await this.collectSnapshot('foreground_resume');

      // 3. Today's ML features.
      const todayStr = this.getTodayDate();
      try {
        await UnifiedMLDataCollector.collectFeaturesForDate(todayStr);
      } catch (error) {
        console.warn('[BGOrchestrator] Feature collection error:', error);
      }

      // 4. If we missed >24h, also re-collect yesterday so the dashboard
      //    has a complete previous day to compare against.
      if (gapMinutes > 24 * 60) {
        const yesterday = this.getYesterdayDate();
        console.log(`[BGOrchestrator] catchUp: backfilling features for ${yesterday}`);
        try {
          await UnifiedMLDataCollector.collectFeaturesForDate(yesterday);
        } catch (error) {
          console.warn('[BGOrchestrator] Yesterday feature collection error:', error);
        }
      }

      const updatedSchedule = await this.getSchedule();
      await this.saveSchedule({
        ...updatedSchedule,
        lastCatchUpTimestamp: Date.now(),
      });

      console.log('[BGOrchestrator] CatchUp complete');
    } catch (error) {
      console.error('[BGOrchestrator] CatchUp error:', error);
    }
  }

  /**
   * Lightweight data snapshot. The single source of truth for "do work":
   * - Foreground service loop calls this every 15 minutes.
   * - BackgroundFetch fallback calls this when OS gives us a window.
   * - HeadlessJS task calls this when the app is terminated.
   * - Catch-up on foreground also calls this.
   * - Manual user "Collect Now" tap calls this.
   *
   * Per-source timeouts ensure a single hung call cannot freeze the loop.
   * Every run is appended to BackgroundCollectionStatus for observability.
   */
  async collectSnapshot(trigger: SnapshotTrigger = 'foreground_service'): Promise<SnapshotRunEntry | null> {
    if (!this.userId) {
      console.warn('[BGOrchestrator] collectSnapshot: no userId — skipping');
      return null;
    }

    const startedAt = Date.now();
    const errors: SnapshotRunEntry['errors'] = {};
    const sources: SnapshotRunEntry['sources'] = {
      activity: 'skipped',
      phone_usage: 'skipped',
      location: 'skipped',
    };

    try {
      await this.ensureReady(trigger);

      const tasks: { key: keyof SnapshotRunEntry['sources']; run: () => Promise<SnapshotSourceResult> }[] = [
        { key: 'activity', run: () => this.collectActivity() },
        { key: 'phone_usage', run: () => this.collectPhoneUsage() },
        { key: 'location', run: () => this.collectLocation() },
      ];

      const results = await Promise.allSettled(
        tasks.map(t =>
          withTimeout(t.key, t.run(), PER_SOURCE_TIMEOUT_MS)
            .then(result => ({ key: t.key, result, error: undefined as Error | undefined }))
            .catch(err => ({ key: t.key, result: 'error' as SnapshotSourceResult, error: err as Error }))
        )
      );

      for (const r of results) {
        if (r.status !== 'fulfilled') continue;
        const { key, result, error } = r.value;
        sources[key] = result;
        if (error) {
          const message = (error.message || String(error)).slice(0, 200);
          (errors as any)[key] = message;
        }
      }

      const succeeded = Object.values(sources).filter(v => v === 'ok' || v === 'empty').length;
      console.log(
        `[BGOrchestrator] Snapshot (${trigger}): ${succeeded}/${tasks.length} sources collected`
      );

      const schedule = await this.getSchedule();
      await this.saveSchedule({
        ...schedule,
        lastCollectionTimestamp: Date.now(),
        collectionCount: (schedule.collectionCount || 0) + 1,
      });
    } catch (error: any) {
      console.error('[BGOrchestrator] Snapshot error:', error);
      errors.activity = errors.activity || (error?.message?.slice(0, 200) ?? 'snapshot_error');
    }

    const successCount = Object.values(sources).filter(v => v === 'ok').length;
    const totalSources = Object.keys(sources).length;
    const entry: SnapshotRunEntry = {
      timestamp: startedAt,
      durationMs: Date.now() - startedAt,
      trigger,
      sources,
      errors: Object.keys(errors).length > 0 ? errors : undefined,
      successCount,
      totalSources,
    };

    BackgroundCollectionStatus.appendRun(entry).catch(() => undefined);

    await this.maybeRefreshMlFeaturesAfterSnapshot(trigger, entry);

    return entry;
  }

  /**
   * After a snapshot, refresh today's ML feature row (AsyncStorage) so the
   * ML dashboard Data Quality card and backend sync have material to upload.
   * Throttled to avoid heavy work every 15 minutes.
   */
  private async maybeRefreshMlFeaturesAfterSnapshot(
    trigger: SnapshotTrigger,
    entry: SnapshotRunEntry
  ): Promise<void> {
    if (!this.userId) return;

    const anyData =
      entry.sources.activity === 'ok' ||
      entry.sources.phone_usage === 'ok' ||
      entry.sources.location === 'ok';
    if (!anyData) {
      console.log(
        `[BGOrchestrator] ML feature extract skipped — no ok sources (trigger=${trigger})`
      );
      return;
    }

    try {
      const key = `${ML_LAST_FEATURE_EXTRACT_PREFIX}${this.userId}`;
      const lastRaw = await AsyncStorage.getItem(key);
      const last = lastRaw ? parseInt(lastRaw, 10) : 0;
      if (last > 0 && Date.now() - last < ML_FEATURE_EXTRACT_THROTTLE_MS) {
        console.log(
          `[BGOrchestrator] ML feature extract throttled (${Math.round((Date.now() - last) / 60000)}m since last)`
        );
        return;
      }

      await UnifiedMLDataCollector.initialize(this.userId);
      const todayStr = this.getTodayDate();
      await UnifiedMLDataCollector.collectFeaturesForDate(todayStr);
      await AsyncStorage.setItem(key, String(Date.now()));
      console.log(`[BGOrchestrator] ML features refreshed for ${todayStr} (trigger=${trigger})`);
    } catch (e) {
      console.warn('[BGOrchestrator] ML feature extract after snapshot failed:', e);
    }
  }

  /**
   * Fill gaps using retroactive APIs (Health Connect / HealthKit + usage
   * stats). Called by `catchUp()`. Storing into SQLite so the dashboard's
   * 7-day trends and the ML features for today/yesterday include the
   * back-filled values.
   */
  private async fillHealthGap(uid: string): Promise<void> {
    try {
      const today = this.getTodayDate();
      const snapshot = await withTimeout(
        'health_aggregator_today',
        HealthDataAggregator.collectForDate(today),
        PER_SOURCE_TIMEOUT_MS
      );
      if (snapshot) {
        await UnifiedDatabaseService.saveHealthData(uid, snapshot);
      }
    } catch (e) {
      console.warn('[BGOrchestrator] fillHealthGap (today) error:', e);
    }

    // If we missed >24h, also pull yesterday so the trend chart isn't
    // missing a chunk in the middle.
    try {
      const schedule = await this.getSchedule();
      const lastCollection = schedule.lastCollectionTimestamp || 0;
      if (Date.now() - lastCollection > 24 * 60 * 60 * 1000) {
        const yesterday = this.getYesterdayDate();
        const snapshot = await withTimeout(
          'health_aggregator_yesterday',
          HealthDataAggregator.collectForDate(yesterday),
          PER_SOURCE_TIMEOUT_MS
        );
        if (snapshot) {
          await UnifiedDatabaseService.saveHealthData(uid, snapshot);
        }
      }
    } catch (e) {
      console.warn('[BGOrchestrator] fillHealthGap (yesterday) error:', e);
    }
  }

  async getScheduleStatus(): Promise<CollectionSchedule> {
    return this.getSchedule();
  }

  getIsRunning(): boolean {
    return this.isRunning;
  }

  // ==================== PLATFORM-SPECIFIC SETUP ====================

  /**
   * Configure react-native-background-fetch.
   * - iOS: BGTaskScheduler ~15 min OS-controlled windows.
   * - Android: WorkManager periodic — used here as a safety-net under the
   *   foreground service (so we still get periodic work if the FGS dies).
   */
  private async configureBackgroundFetch(): Promise<void> {
    if (this.androidFetchConfigured && Platform.OS === 'android') return;

    try {
      const status = await BackgroundFetch.configure(
        {
          minimumFetchInterval: 15,
          stopOnTerminate: false,
          startOnBoot: true,
          enableHeadless: true,
          // Android-specific options are ignored on iOS.
          requiredNetworkType: BackgroundFetch.NETWORK_TYPE_NONE,
          requiresCharging: false,
          requiresDeviceIdle: false,
          requiresBatteryNotLow: false,
          requiresStorageNotLow: false,
        },
        async (taskId: string) => {
          console.log('[BGOrchestrator] BackgroundFetch event:', taskId, 'platform:', Platform.OS);
          try {
            await this.collectSnapshot('background_fetch');
          } catch (error) {
            console.error('[BGOrchestrator] BackgroundFetch error:', error);
          }
          BackgroundFetch.finish(taskId);
        },
        async (taskId: string) => {
          console.warn('[BGOrchestrator] BackgroundFetch timeout:', taskId);
          BackgroundFetch.finish(taskId);
        }
      );

      this.androidFetchConfigured = Platform.OS === 'android';
      console.log(`[BGOrchestrator] BackgroundFetch configured, status: ${status}`);
    } catch (error) {
      console.error('[BGOrchestrator] BackgroundFetch config error:', error);
    }
  }

  private async ensureAndroidNotificationPermission(): Promise<void> {
    if (Platform.OS !== 'android') return;

    const ver = typeof Platform.Version === 'number'
      ? Platform.Version
      : parseInt(String(Platform.Version), 10);
    if (ver < 33) return;

    try {
      const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
      if (!perm) return;
      const result = await PermissionsAndroid.request(perm);
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        console.warn(
          '[BGOrchestrator] POST_NOTIFICATIONS denied — Android 13+ may block the wellness foreground service'
        );
      }
    } catch (e) {
      console.warn('[BGOrchestrator] Notification permission request failed:', e);
    }
  }

  private async startAndroidForegroundService(): Promise<void> {
    try {
      const isRunning = BackgroundService.isRunning();
      if (isRunning) {
        console.log('[BGOrchestrator] Android service already running');
        return;
      }

      await this.ensureAndroidNotificationPermission();

      const options = {
        taskName: 'TrivanaHealth',
        taskTitle: 'Trivana Wellness Tracking',
        taskDesc: 'Monitoring your wellness patterns',
        taskIcon: { name: 'ic_launcher', type: 'mipmap' },
        color: '#5E72E4',
        linkingURI: 'trivana://home',
        parameters: { userId: this.userId },
      };

      await BackgroundService.start(this.androidBackgroundLoop.bind(this), options);

      console.log('[BGOrchestrator] Android foreground service started');
    } catch (error) {
      console.error('[BGOrchestrator] Android service start error:', error);
    }
  }

  private async androidBackgroundLoop(_taskData: any): Promise<void> {
    while (BackgroundService.isRunning()) {
      try {
        const entry = await this.collectSnapshot('foreground_service');

        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const succeeded = entry?.successCount ?? 0;
        const total = entry?.totalSources ?? 3;
        await BackgroundService.updateNotification({
          taskDesc: `Last collected: ${timeStr} (${succeeded}/${total} sources)`,
        });
      } catch (error) {
        console.error('[BGOrchestrator] Android loop error:', error);
      }

      await this.sleep(COLLECTION_INTERVAL_MS);
    }
  }

  // ==================== DATA COLLECTION ====================

  private async collectActivity(): Promise<SnapshotSourceResult> {
    try {
      const data = await ImprovedActivityService.getCurrentActivity();
      if (!data) return 'empty';

      const now = Date.now();

      await AsyncStorage.setItem(
        `activity_latest_${this.getTodayDate()}`,
        JSON.stringify({ ...data, timestamp: now })
      );

      if (this.userId) {
        await UnifiedDatabaseService.saveActivityEntry(
          this.userId,
          data.activity,
          data.confidence,
          now,
          Math.round(COLLECTION_INTERVAL_MS / 1000),
          'background_snapshot'
        );
      }
      return 'ok';
    } catch (error) {
      console.warn('[BGOrchestrator] Activity collection error:', error);
      throw error;
    }
  }

  private async collectPhoneUsage(): Promise<SnapshotSourceResult> {
    try {
      const data = await ImprovedUnlockTracker.getUnlockData();
      if (!data) return 'empty';

      await AsyncStorage.setItem(
        `phone_usage_latest_${this.getTodayDate()}`,
        JSON.stringify({ ...data, timestamp: Date.now() })
      );

      if (this.userId) {
        await UnifiedDatabaseService.savePhoneUsage(this.userId, data);
      }
      return 'ok';
    } catch (error) {
      console.warn('[BGOrchestrator] Phone usage collection error:', error);
      throw error;
    }
  }

  private async collectLocation(): Promise<SnapshotSourceResult> {
    try {
      ImprovedLocationService.captureNow();
      return 'ok';
    } catch (error) {
      console.warn('[BGOrchestrator] Location collection error:', error);
      throw error;
    }
  }

  // ==================== APP STATE LISTENER ====================

  private setupAppStateListener(): void {
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }

    let lastState: AppStateStatus = AppState.currentState;

    this.appStateSubscription = AppState.addEventListener(
      'change',
      async (nextState: AppStateStatus) => {
        if (lastState.match(/inactive|background/) && nextState === 'active') {
          console.log('[BGOrchestrator] App foregrounded — running catchUp');
          await this.catchUp();
        }
        lastState = nextState;
      }
    );
  }

  // ==================== UTILITIES ====================

  private getTodayDate(): string {
    return this.formatDate(new Date());
  }

  private getYesterdayDate(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return this.formatDate(d);
  }

  private formatDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  private async getSchedule(): Promise<CollectionSchedule> {
    try {
      const saved = await AsyncStorage.getItem(SCHEDULE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      isRunning: false,
      userId: null,
      lastCollectionTimestamp: null,
      lastCatchUpTimestamp: null,
      collectionCount: 0,
    };
  }

  private async saveSchedule(schedule: CollectionSchedule): Promise<void> {
    try {
      await AsyncStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
    } catch (error) {
      console.error('[BGOrchestrator] Save schedule error:', error);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Headless task handler for `react-native-background-fetch`.
 * Runs on iOS when the app is terminated (BGTaskScheduler) and on Android
 * when the periodic WorkManager job fires while the JS engine is dead.
 *
 * Calls into the orchestrator via `ensureReady() + collectSnapshot()` so the
 * exact same code path that runs while the app is open also runs from a
 * headless context.
 */
export async function headlessBackgroundFetchTask(event: {
  taskId: string;
  timeout: boolean;
}): Promise<void> {
  const { taskId, timeout } = event;

  if (timeout) {
    console.log('[HeadlessTask] Timeout, finishing:', taskId);
    BackgroundFetch.finish(taskId);
    return;
  }

  try {
    console.log('[HeadlessTask] Executing:', taskId);
    const orchestrator = BackgroundCollectionOrchestrator.getInstance();
    await orchestrator.ensureReady('headless_task');
    await orchestrator.collectSnapshot('headless_task');
  } catch (error) {
    console.error('[HeadlessTask] Error:', error);
  }

  BackgroundFetch.finish(taskId);
}

export default BackgroundCollectionOrchestrator.getInstance();
export { BackgroundCollectionOrchestrator };
