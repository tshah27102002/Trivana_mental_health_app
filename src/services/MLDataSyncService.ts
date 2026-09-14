/**
 * ML DATA SYNC SERVICE
 * Automatically syncs locally collected ML feature data to backend
 * Handles offline scenarios, retry logic, and sync status tracking
 *
 * Why this exists (high level):
 * - Mobile collection is designed to work offline and under OS background limits, so we treat the device as
 *   the source of truth first and upload opportunistically.
 * - The backend stores one ML feature document per user per day (YYYYMMDD). Uploads are therefore idempotent
 *   and safe to retry (upsert-by-day).
 * - We keep lightweight sync state in AsyncStorage so the UI can show progress/diagnostics and so we can
 *   resume after app restarts without re-uploading everything.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import BackgroundTimer from 'react-native-background-timer';
import NetInfo from '@react-native-community/netinfo';
import * as Keychain from 'react-native-keychain';
import UnifiedMLDataCollector, { MLRawFeatureData } from './UnifiedMLDataCollector';
import { mlDataAPI } from './mlDataAPI';

export interface SyncStatus {
  lastSyncTime: number | null;
  lastSyncDate: string | null;
  pendingSyncDates: string[];
  failedSyncDates: string[];
  totalSynced: number;
  totalFailed: number;
  /** Last upload error message (e.g. 401, validation) for dashboard UX */
  lastSyncError: string | null;
  lastSyncHttpStatus: number | null;
  lastSyncAttemptAt: number | null;
}

function defaultSyncStatus(): SyncStatus {
  return {
    lastSyncTime: null,
    lastSyncDate: null,
    pendingSyncDates: [],
    failedSyncDates: [],
    totalSynced: 0,
    totalFailed: 0,
    lastSyncError: null,
    lastSyncHttpStatus: null,
    lastSyncAttemptAt: null,
  };
}

function formatMlSyncError(error: any): { message: string; httpStatus: number | null } {
  // We keep a short, readable message for the UI (SyncStatusCard) and logs.
  // The raw Axios error object is too large/noisy to store in AsyncStorage.
  const httpStatus =
    typeof error?.response?.status === 'number' ? error.response.status : null;
  const data = error?.response?.data;

  if (httpStatus === 401) {
    return {
      message:
        // Simple explanation for non-technical users: the app needs a valid login session to upload.
        'Unauthorized (401). Please log in again — ML uploads require an active session.',
      httpStatus: 401,
    };
  }

  if (data?.message && typeof data.message === 'string') {
    return { message: `${data.message}`.slice(0, 500), httpStatus };
  }

  if (Array.isArray(data?.errors)) {
    const parts = data.errors.map((e: any) =>
      typeof e === 'string' ? e : e?.msg || e?.message || JSON.stringify(e)
    );
    return { message: parts.join('; ').slice(0, 500), httpStatus };
  }

  const base = error?.message || 'Unknown sync error';
  return { message: base.slice(0, 500), httpStatus };
}

function normalizeYYYYMMDD(input: unknown): string | null {
  // Many parts of the app talk about a "day" in different formats.
  // We convert everything to YYYYMMDD so we can compare/sort reliably and match backend expectations.
  if (input == null) return null;
  const raw = String(input).trim();
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (/^\d{8}$/.test(digitsOnly)) return digitsOnly;
  return null;
}

function getNormalizedDate(feature: Partial<MLRawFeatureData>): string | null {
  return normalizeYYYYMMDD((feature as any)?.day ?? feature.date);
}

class MLDataSyncService {
  private static instance: MLDataSyncService;
  private isInitialized = false;
  private syncInterval: any = null;
  /**
   * We sync hourly to balance:
   * - battery/network usage (uploads are heavier than local collection)
   * - freshness for the dashboard/backend insights
   *
   * Snapshots can happen every ~15m, but feature extraction + upload doesn't need that cadence.
   */
  private readonly SYNC_INTERVAL = 60 * 60 * 1000; // 1 hour
  private readonly SYNC_STATUS_KEY = 'ml_data_sync_status';
  private isSyncing = false;

  private constructor() {}

  static getInstance(): MLDataSyncService {
    if (!MLDataSyncService.instance) {
      MLDataSyncService.instance = new MLDataSyncService();
    }
    return MLDataSyncService.instance;
  }

  /**
   * Initialize sync service
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('📡 MLDataSyncService already initialized');
      return;
    }

    console.log('\n📡 ═══════════════════════════════════════════════════════');
    console.log('📡 INITIALIZING ML DATA SYNC SERVICE');
    console.log('📡 ═══════════════════════════════════════════════════════\n');

    // Start the repeating sync loop.
    // We intentionally don't block app startup here: if sync is slow or fails, the app should still open normally.
    this.startPeriodicSync();

    // Sync shortly after app start to flush any pending days from prior offline sessions.
    // The delay gives AuthContext time to restore credentials into Keychain.
    setTimeout(() => {
      this.syncPendingData();
    }, 5000); // Wait 5 seconds after app start

    this.isInitialized = true;
    console.log('✅ ML Data Sync Service initialized\n');
  }

  /**
   * Start periodic background sync
   */
  private startPeriodicSync(): void {
    console.log(`📡 Starting periodic sync (every ${this.SYNC_INTERVAL / 60000} minutes)`);

    /**
     * BackgroundTimer is used instead of `setInterval` because React Native timers are frequently paused
     * when the app is backgrounded. The actual "background execution" guarantees still depend on platform
     * policy, but this increases the chance we run when the OS permits JS execution.
     */
    this.syncInterval = BackgroundTimer.setInterval(() => {
      this.syncPendingData();
    }, this.SYNC_INTERVAL);
  }

  /**
   * Sync all pending data to backend
   */
  async syncPendingData(): Promise<void> {
    if (this.isSyncing) {
      console.log('📡 Sync already in progress, skipping...');
      return;
    }

    // Guard against overlapping runs:
    // - interval timer could fire while a previous upload is still running
    // - user could manually trigger "sync now" from the dashboard
    this.isSyncing = true;

    console.log('\n📡 ═══════════════════════════════════════════════════════');
    console.log('📡 SYNCING ML DATA TO BACKEND');
    console.log('📡 ═══════════════════════════════════════════════════════');

    try {
      // Hard gate on connectivity to avoid hammering retries + producing misleading UI errors.
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        console.log('   ⚠️  No network connection, sync deferred');
        console.log('📡 ═══════════════════════════════════════════════════════\n');
        this.isSyncing = false;
        return;
      }

      // SyncStatus is intentionally UI-friendly: it’s not a perfect replication log, it’s a "what should I try next"
      // record that keeps uploads incremental across restarts.
      let syncStatus = await this.getSyncStatus();
      try {
        const creds = await Keychain.getGenericPassword();
        const tokenPresent =
          !!creds && typeof creds !== 'boolean' && typeof creds.password === 'string' && creds.password.length > 0;
        console.log(`   🔐 Auth token for ML sync: ${tokenPresent ? 'present' : 'MISSING'}`);
      } catch {
        console.log('   🔐 Auth token for ML sync: unknown (keychain error)');
      }

      console.log(`   📊 Sync Status:`);
      console.log(`      Last sync: ${syncStatus.lastSyncDate || 'Never'}`);
      console.log(`      Pending: ${syncStatus.pendingSyncDates.length} days`);
      console.log(`      Failed: ${syncStatus.failedSyncDates.length} days`);

      // Read the local store (AsyncStorage/SQLite via UnifiedMLDataCollector) and decide what should be uploaded.
      // This service does NOT calculate features; it only uploads what collection already produced.
      const allData = await UnifiedMLDataCollector.getAllCollectedData();

      if (allData.length === 0) {
        console.log('   ℹ️  No data to sync');
        console.log('📡 ═══════════════════════════════════════════════════════\n');
        this.isSyncing = false;
        return;
      }

      console.log(`   📦 Found ${allData.length} days of collected data`);

      // Normalize dates and drop corrupted records so one bad local row can't poison a whole upload batch.
      // We compare days lexicographically as strings (YYYYMMDD), so normalization is required.
      const validData: MLRawFeatureData[] = [];
      const invalidDates: Array<{ raw: any; normalized: string | null }> = [];
      for (const row of allData) {
        const norm = getNormalizedDate(row);
        if (!norm) {
          invalidDates.push({ raw: (row as any)?.day ?? row.date, normalized: null });
          continue;
        }
        // Ensure the stored object uses the normalized day format for comparisons below.
        if (row.date !== norm) {
          validData.push({ ...(row as any), date: norm } as MLRawFeatureData);
        } else {
          validData.push(row);
        }
      }
      if (invalidDates.length > 0) {
        const sample = invalidDates.slice(0, 5).map(x => String(x.raw)).join(', ');
        console.warn(
          `[MLDataSync] Skipping ${invalidDates.length} corrupted local ML rows (bad day/date). Sample: ${sample}`
        );
      }

      /**
       * Decide what to upload:
       * - "new" rows after lastSyncDate
       * - explicit retries for failed days
       *
       * Note: backend uses upsert-by-day, so duplicates are safe; this is just to reduce network cost.
       */
      const unsyncedData = validData.filter(data =>
        !syncStatus.pendingSyncDates.includes(data.date) &&
        (syncStatus.lastSyncDate === null || data.date > syncStatus.lastSyncDate)
      );

      // Also retry failed syncs
      const retryData = validData.filter(data =>
        syncStatus.failedSyncDates.includes(data.date)
      );

      const dataToSync = [...unsyncedData, ...retryData];

      if (dataToSync.length === 0) {
        console.log('   ✅ All data already synced');
        console.log('📡 ═══════════════════════════════════════════════════════\n');
        this.isSyncing = false;
        return;
      }

      console.log(`   📤 Syncing ${dataToSync.length} days (${unsyncedData.length} new, ${retryData.length} retries)`);

      /**
       * Batch uploads to reduce request overhead while keeping payload sizes bounded.
       * 7 days is a pragmatic tradeoff: small enough for mobile networks/timeouts, large enough to be efficient.
       *
       * Important: batches are safe because the backend upserts each day. If we re-send a day, it just updates
       * the same document rather than creating duplicates.
       */
      const batchSize = 7;
      let syncedCount = 0;
      let failedCount = 0;

      for (let i = 0; i < dataToSync.length; i += batchSize) {
        const batch = dataToSync.slice(i, i + batchSize);
        syncStatus = await this.getSyncStatus();

        try {
          await mlDataAPI.submitBatchFeatures(batch);
          syncedCount += batch.length;

          syncStatus = await this.getSyncStatus();
          await this.updateSyncStatus({
            ...syncStatus,
            lastSyncTime: Date.now(),
            lastSyncDate: batch[batch.length - 1].date,
            // We currently clear pendingSyncDates on success because the service derives "pending" from local data
            // + lastSyncDate/failed list. If you later add explicit "enqueue day X" behavior, use this field.
            pendingSyncDates: [],
            failedSyncDates: syncStatus.failedSyncDates.filter(
              d => !batch.some(b => b.date === d)
            ),
            totalSynced: syncStatus.totalSynced + batch.length,
            totalFailed: syncStatus.totalFailed,
            lastSyncError: null,
            lastSyncHttpStatus: null,
            lastSyncAttemptAt: Date.now(),
          });

          console.log(`   ✅ Batch ${Math.floor(i / batchSize) + 1} synced (${batch.length} days)`);
        } catch (error: any) {
          const { message, httpStatus } = formatMlSyncError(error);
          console.error(`   ❌ Batch ${Math.floor(i / batchSize) + 1} failed:`, message, httpStatus ?? '');

          // We mark every day in the batch as "failed" so we can retry later.
          // This is intentionally conservative: if only one day caused the error, a later retry will still succeed
          // because the backend validates/upserts per item.
          failedCount += batch.length;
          syncStatus = await this.getSyncStatus();
          const failedDates = Array.from(
            new Set([...syncStatus.failedSyncDates, ...batch.map(b => b.date)])
          );
          await this.updateSyncStatus({
            ...syncStatus,
            // Failed days are tracked so the dashboard can show "retry needed" and so we can re-attempt later.
            failedSyncDates: failedDates,
            totalFailed: syncStatus.totalFailed + batch.length,
            lastSyncError: message,
            lastSyncHttpStatus: httpStatus,
            lastSyncAttemptAt: Date.now(),
          });
        }

        // Small delay between batches to avoid bursts that can trip rate limits or spike battery usage.
        if (i + batchSize < dataToSync.length) {
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }

      console.log(`\n   📊 Sync Complete:`);
      console.log(`      ✅ Synced: ${syncedCount} days`);
      console.log(`      ❌ Failed: ${failedCount} days`);
      console.log('📡 ═══════════════════════════════════════════════════════\n');

    } catch (error: any) {
      console.error('❌ Sync error:', error.message);
      console.log('📡 ═══════════════════════════════════════════════════════\n');
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Force sync specific date
   */
  async syncDate(dateString: string): Promise<boolean> {
    console.log(`\n📡 Force syncing date: ${dateString}`);

    try {
      const data = await UnifiedMLDataCollector.getFeatures(dateString);

      if (!data) {
        console.log('   ⚠️  No data found for this date');
        return false;
      }

      await mlDataAPI.submitDailyFeatures(data);

      // Update sync status
      const syncStatusOk = await this.getSyncStatus();
      await this.updateSyncStatus({
        ...syncStatusOk,
        lastSyncTime: Date.now(),
        lastSyncDate: dateString,
        failedSyncDates: syncStatusOk.failedSyncDates.filter(d => d !== dateString),
        totalSynced: syncStatusOk.totalSynced + 1,
        lastSyncError: null,
        lastSyncHttpStatus: null,
        lastSyncAttemptAt: Date.now(),
      });

      console.log(`   ✅ Date ${dateString} synced successfully`);
      return true;
    } catch (error: any) {
      const { message, httpStatus } = formatMlSyncError(error);
      console.error(`   ❌ Failed to sync date ${dateString}:`, message);

      // Add to failed dates
      const syncStatusErr = await this.getSyncStatus();
      await this.updateSyncStatus({
        ...syncStatusErr,
        // Keep the date in a set so we don't duplicate entries on repeated failures.
        failedSyncDates: Array.from(new Set([...syncStatusErr.failedSyncDates, dateString])),
        totalFailed: syncStatusErr.totalFailed + 1,
        lastSyncError: message,
        lastSyncHttpStatus: httpStatus,
        lastSyncAttemptAt: Date.now(),
      });

      return false;
    }
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<SyncStatus> {
    try {
      const data = await AsyncStorage.getItem(this.SYNC_STATUS_KEY);
      if (data) {
        const parsed = JSON.parse(data) as Partial<SyncStatus>;
        return { ...defaultSyncStatus(), ...parsed };
      }
    } catch (error) {
      console.error('Error getting sync status:', error);
    }

    return defaultSyncStatus();
  }

  /**
   * Update sync status
   */
  private async updateSyncStatus(status: SyncStatus): Promise<void> {
    try {
      await AsyncStorage.setItem(this.SYNC_STATUS_KEY, JSON.stringify(status));
    } catch (error) {
      console.error('Error updating sync status:', error);
    }
  }

  /**
   * Clear sync status (for testing)
   */
  async clearSyncStatus(): Promise<void> {
    await AsyncStorage.removeItem(this.SYNC_STATUS_KEY);
    console.log('🗑️  Sync status cleared');
  }

  /**
   * Retry all failed syncs
   */
  async retryFailedSyncs(): Promise<void> {
    console.log('\n📡 Retrying all failed syncs...');

    const syncStatus = await this.getSyncStatus();

    if (syncStatus.failedSyncDates.length === 0) {
      console.log('   ℹ️  No failed syncs to retry');
      return;
    }

    console.log(`   🔄 Retrying ${syncStatus.failedSyncDates.length} failed syncs`);

    for (const date of syncStatus.failedSyncDates) {
      await this.syncDate(date);
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s between retries
    }

    console.log('   ✅ Retry complete');
  }

  /**
   * Cleanup service
   */
  cleanup(): void {
    if (this.syncInterval) {
      BackgroundTimer.clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    this.isInitialized = false;
    console.log('📡 ML Data Sync Service cleaned up');
  }
}

export default MLDataSyncService.getInstance();
export { MLDataSyncService };
