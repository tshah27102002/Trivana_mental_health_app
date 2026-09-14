/**
 * IMPROVED UNLOCK TRACKER
 * - Android: Uses @justdice/react-native-usage-stats
 * - iOS: Uses AppState listeners (NEW - fixes iOS returning 0)
 * - Implements getUnlockHistory with timestamps (CRITICAL for correlation)
 * - Comprehensive debug logging
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, AppState, AppStateStatus } from 'react-native';
import BackgroundTimer from 'react-native-background-timer';

// Android usage stats
let usageStatsModule: any = null;
try {
  if (Platform.OS === 'android') {
    const usageStatsLibrary = require('@justdice/react-native-usage-stats');
    usageStatsModule = {
      checkForPermission: usageStatsLibrary.checkForPermission,
      queryUsageStats: usageStatsLibrary.queryUsageStats,
      showUsageAccessSettings: usageStatsLibrary.showUsageAccessSettings,
      EventFrequency: usageStatsLibrary.EventFrequency,
    };
  }
} catch (error) {
  console.warn('�  Usage stats library not available:', error);
  usageStatsModule = null;
}

export interface UnlockMetrics {
  unlockCount: number;
  totalScreenTime: number; // milliseconds
  averageSessionTime: number; // milliseconds
  firstUnlockTime?: number;
  lastUnlockTime?: number;
}

export interface UnlockEvent {
  timestamp: number;
  screenTime: number; // milliseconds
}

export interface PhoneUsageSnapshot {
  date: string;
  totalScreenTimeMs: number;
  unlockCount: number;
  topApps: { packageName: string; timeMs: number }[];
  hourlyDistribution: number[]; // 24-element array (ms per hour)
  longestSessionMs: number;
  source: 'usage_stats' | 'app_state_proxy';
  confidence: number;
  timestamp: number;
}

class ImprovedUnlockTracker {
  private static instance: ImprovedUnlockTracker;
  private isInitialized = false;

  // iOS tracking
  private iosUnlockEvents: UnlockEvent[] = [];
  private iosSessionStart: number | null = null;
  private appStateSubscription: any = null;

  // Android tracking
  private androidUnlockEvents: UnlockEvent[] = [];
  private androidUpdateInterval: any = null;
  private readonly ANDROID_UPDATE_INTERVAL = 15 * 60 * 1000; // 15 minutes
  private lastAppScreenTimes: Record<string, number> = {};

  private constructor() { }

  static getInstance(): ImprovedUnlockTracker {
    if (!ImprovedUnlockTracker.instance) {
      ImprovedUnlockTracker.instance = new ImprovedUnlockTracker();
    }
    return ImprovedUnlockTracker.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('= ImprovedUnlockTracker already initialized');
      return;
    }

    try {
      console.log('\n= PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log('= INITIALIZING IMPROVED UNLOCK TRACKER');
      console.log('= PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log(`   Platform: ${Platform.OS}`);

      if (Platform.OS === 'ios') {
        await this.initializeIOSTracking();
      } else {
        await this.initializeAndroidTracking();
      }

      this.isInitialized = true;
      console.log(' ImprovedUnlockTracker initialized\n');
    } catch (error) {
      console.error('L ImprovedUnlockTracker initialization failed:', error);
      throw error;
    }
  }

  /**
   * CRITICAL METHOD - Returns unlock history with timestamps for correlation
   */
  async getUnlockHistory(startTime: number, endTime: number): Promise<UnlockEvent[]> {
    console.log(`\n= PPP getUnlockHistory PPP`);
    console.log(`   Start: ${new Date(startTime).toLocaleString()}`);
    console.log(`   End: ${new Date(endTime).toLocaleString()}`);

    try {
      if (Platform.OS === 'ios') {
        const history = await this.getIOSUnlockHistory(startTime, endTime);
        console.log(`    Found ${history.length} iOS unlock events`);
        return history;
      } else {
        const history = await this.getAndroidUnlockHistory(startTime, endTime);
        console.log(`    Found ${history.length} Android unlock events`);
        return history;
      }
    } catch (error) {
      console.error('L Error getting unlock history:', error);
      return [];
    }
  }

  /**
   * Get unlock metrics for a time period
   */
  async getUnlockMetrics(startTime: Date, endTime: Date): Promise<UnlockMetrics> {
    console.log(`\n= PPP COLLECTING PHONE USAGE FEATURES (34) PPP`);
    console.log(`   Period: ${startTime.toLocaleDateString()} - ${endTime.toLocaleDateString()}`);

    try {
      if (Platform.OS === 'ios') {
        return await this.getIOSUnlockMetrics(startTime.getTime(), endTime.getTime());
      } else {
        // For Android, try immediate collection first if no events exist
        if (this.androidUnlockEvents.length === 0) {
          console.log('   📊 First Android collection - attempting immediate data fetch...');
          await this.collectImmediateAndroidData();
        }
        return await this.getAndroidUnlockMetrics(startTime, endTime);
      }
    } catch (error) {
      console.error('L Error getting unlock metrics:', error);
      return {
        unlockCount: 0,
        totalScreenTime: 0,
        averageSessionTime: 0,
      };
    }
  }

  // ==================== iOS IMPLEMENTATION ====================

  private async initializeIOSTracking(): Promise<void> {
    console.log('   = Initializing iOS AppState tracking...');

    // Load persisted events
    await this.loadIOSEvents();

    // Listen to app state changes
    this.appStateSubscription = AppState.addEventListener('change', this.handleIOSAppStateChange.bind(this));

    console.log('    iOS tracking initialized (AppState listeners)');
  }

  private handleIOSAppStateChange(nextAppState: AppStateStatus): void {
    const now = Date.now();

    if (nextAppState === 'active') {
      // Phone unlocked / app opened
      this.iosSessionStart = now;
      console.log(`   = iOS: App became active at ${new Date(now).toLocaleTimeString()}`);
    } else if (nextAppState === 'background' || nextAppState === 'inactive') {
      // Phone locked / app closed
      if (this.iosSessionStart) {
        const screenTime = now - this.iosSessionStart;

        const event: UnlockEvent = {
          timestamp: this.iosSessionStart,
          screenTime,
        };

        this.iosUnlockEvents.push(event);

        // Keep only last 7 days
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
        this.iosUnlockEvents = this.iosUnlockEvents.filter(e => e.timestamp > sevenDaysAgo);

        this.saveIOSEvents().catch(e => console.warn('[UnlockTracker] saveIOSEvents error:', e));

        console.log(`   = iOS: Session ended (${Math.round(screenTime / 1000)}s)`);

        this.iosSessionStart = null;
      }
    }
  }

  private async loadIOSEvents(): Promise<void> {
    try {
      const saved = await AsyncStorage.getItem('ios_unlock_events');
      if (saved) {
        this.iosUnlockEvents = JSON.parse(saved);
        console.log(`   = Loaded ${this.iosUnlockEvents.length} saved iOS events`);
      }
    } catch (error) {
      console.error('L Error loading iOS events:', error);
    }
  }

  private async saveIOSEvents(): Promise<void> {
    try {
      await AsyncStorage.setItem('ios_unlock_events', JSON.stringify(this.iosUnlockEvents));
    } catch (error) {
      console.error('L Error saving iOS events:', error);
    }
  }

  private async getIOSUnlockHistory(startTime: number, endTime: number): Promise<UnlockEvent[]> {
    // Get saved events
    const events = this.iosUnlockEvents.filter(
      event => event.timestamp >= startTime && event.timestamp <= endTime
    );

    // Include current active session if exists and is within time range
    if (this.iosSessionStart && this.iosSessionStart >= startTime && this.iosSessionStart <= endTime) {
      const now = Date.now();
      const currentSessionTime = now - this.iosSessionStart;

      events.push({
        timestamp: this.iosSessionStart,
        screenTime: currentSessionTime,
      });

      console.log(`   📱 Including active iOS session: ${Math.round(currentSessionTime / 60000)} min`);
    }

    return events;
  }

  private async getIOSUnlockMetrics(startTime: number, endTime: number): Promise<UnlockMetrics> {
    const events = await this.getIOSUnlockHistory(startTime, endTime);

    if (events.length === 0) {
      console.log('     No iOS unlock data for this period');
      return {
        unlockCount: 0,
        totalScreenTime: 0,
        averageSessionTime: 0,
      };
    }

    const totalScreenTime = events.reduce((sum, e) => sum + e.screenTime, 0);
    const averageSessionTime = totalScreenTime / events.length;

    const metrics = {
      unlockCount: events.length,
      totalScreenTime,
      averageSessionTime,
      firstUnlockTime: events[0].timestamp,
      lastUnlockTime: events[events.length - 1].timestamp,
    };

    console.log(`\n    iOS Phone Usage Features:`);
    console.log(`      [34] unlock_num_ep_0: ${metrics.unlockCount}`);
    console.log(`      [34] unlock_duration_ep_0: ${Math.round(totalScreenTime / 60000)} min`);
    console.log(`      Average session: ${Math.round(averageSessionTime / 60000)} min`);

    return metrics;
  }

  // ==================== ANDROID IMPLEMENTATION ====================

  private async initializeAndroidTracking(): Promise<void> {
    console.log('   = Initializing Android usage stats tracking...');

    if (!usageStatsModule) {
      console.warn('      Usage stats module not available');
      return;
    }

    try {
      const hasPermission = await usageStatsModule.checkForPermission();
      if (!hasPermission) {
        console.log('      Usage stats permission not granted');
        console.log('   = Request permission using: usageStatsModule.showUsageAccessSettings()');
      } else {
        console.log('     Usage stats permission granted');
        await this.loadAndroidEvents();
        this.startAndroidTracking();
      }
    } catch (error) {
      console.error('   L Error checking Android permission:', error);
    }

    console.log('     Android tracking initialized');
  }

  private startAndroidTracking(): void {
    console.log('   = Starting Android background tracking (15 min interval)...');

    // Run immediately
    this.processAndroidUsageStats();

    this.androidUpdateInterval = BackgroundTimer.setInterval(() => {
      this.processAndroidUsageStats();
    }, this.ANDROID_UPDATE_INTERVAL);
  }

  /**
   * Collect immediate Android usage data (for first-time collection)
   */
  private async collectImmediateAndroidData(): Promise<void> {
    if (!usageStatsModule) {
      console.log('      Usage stats module not available');
      return;
    }

    try {
      const hasPermission = await usageStatsModule.checkForPermission();
      if (!hasPermission) {
        console.log('      Usage stats permission not granted');
        return;
      }

      const now = Date.now();
      const date = new Date(now);
      const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0).getTime();

      const eventFrequency = 0;
      const usageStats = await usageStatsModule.queryUsageStats(eventFrequency, startOfDay, now);

      let totalScreenTime = 0;
      const currentAppScreenTimes: Record<string, number> = {};

      if (usageStats && Array.isArray(usageStats)) {
        for (const stat of usageStats) {
          if (stat.packageName && stat.totalTimeInForeground > 0) {
            const pkg = stat.packageName;
            const currentTime = stat.totalTimeInForeground;
            currentAppScreenTimes[pkg] = currentTime;
            totalScreenTime += currentTime;
          }
        }
      }

      // Initialize baseline for delta tracking
      this.lastAppScreenTimes = currentAppScreenTimes;

      // If we have screen time, create an initial event
      if (totalScreenTime > 0) {
        const event: UnlockEvent = {
          timestamp: startOfDay + (now - startOfDay) / 2, // Middle of the period
          screenTime: totalScreenTime,
        };

        this.androidUnlockEvents.push(event);
        await this.saveAndroidEvents();
        console.log(`      ✅ Immediate data collected: ${Math.round(totalScreenTime / 60000)} min screen time`);
      } else {
        console.log('      ℹ️  No screen time data available yet');
      }
    } catch (error) {
      console.error('      ❌ Error collecting immediate data:', error);
    }
  }

  private async processAndroidUsageStats(): Promise<void> {
    try {
      const now = Date.now();
      const date = new Date(now);
      const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0).getTime();

      // Query stats for the current day to get cumulative values
      // Use 0 for INTERVAL_DAILY (Android UsageStatsManager constant)
      const eventFrequency = 0;
      const usageStats = await usageStatsModule.queryUsageStats(
        eventFrequency,
        startOfDay,
        now
      );

      let intervalScreenTime = 0;
      let activeApps = 0;
      const currentAppScreenTimes: Record<string, number> = {};

      if (usageStats && Array.isArray(usageStats)) {
        for (const stat of usageStats) {
          if (stat.packageName && stat.totalTimeInForeground > 0) {
            const pkg = stat.packageName;
            const currentTime = stat.totalTimeInForeground;
            currentAppScreenTimes[pkg] = currentTime;

            // Calculate delta if we have previous data
            if (this.lastAppScreenTimes[pkg] !== undefined) {
              const prevTime = this.lastAppScreenTimes[pkg];
              // If current < prev, it likely reset (new day), so take current as delta
              // Otherwise take difference
              const delta = currentTime >= prevTime ? currentTime - prevTime : currentTime;

              if (delta > 0) {
                intervalScreenTime += delta;
                activeApps++;
              }
            } else {
              // First run or new app: we can't determine delta for this specific interval accurately
              // without a baseline. We'll skip adding to intervalScreenTime this time
              // but store it for next time.
              // Exception: if the app was used VERY recently (in the last interval),
              // we might want to count it, but usageStats doesn't give us "when" within the bucket.
              // So safe bet is to wait for next interval for delta.
            }
          }
        }
      }

      // Update baseline
      this.lastAppScreenTimes = currentAppScreenTimes;

      // If we found screen time usage in this interval
      if (intervalScreenTime > 0) {
        // Create an event at current time
        const eventTime = now;

        const event: UnlockEvent = {
          timestamp: eventTime,
          screenTime: intervalScreenTime,
        };

        this.androidUnlockEvents.push(event);

        // Keep last 7 days
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
        this.androidUnlockEvents = this.androidUnlockEvents.filter(e => e.timestamp > sevenDaysAgo);

        await this.saveAndroidEvents();
        console.log(`   = Android: Activity detected. Delta: ${Math.round(intervalScreenTime / 1000)}s from ${activeApps} apps.`);
      } else {
        // If no delta, check if we should initialize baseline (already done above)
        // Maybe log heartbeat
        // console.log('   = Android: No screen time delta detected.');
      }

    } catch (error) {
      console.error('L Error processing Android usage stats:', error);
    }
  }

  private async loadAndroidEvents(): Promise<void> {
    try {
      const saved = await AsyncStorage.getItem('android_unlock_events');
      if (saved) {
        this.androidUnlockEvents = JSON.parse(saved);
        console.log(`   = Loaded ${this.androidUnlockEvents.length} saved Android events`);
      }
    } catch (error) {
      console.error('L Error loading Android events:', error);
    }
  }

  private async saveAndroidEvents(): Promise<void> {
    try {
      await AsyncStorage.setItem('android_unlock_events', JSON.stringify(this.androidUnlockEvents));
    } catch (error) {
      console.error('L Error saving Android events:', error);
    }
  }

  private async getAndroidUnlockHistory(startTime: number, endTime: number): Promise<UnlockEvent[]> {
    // Return real tracked events
    const events = this.androidUnlockEvents.filter(
      event => event.timestamp >= startTime && event.timestamp <= endTime
    );

    if (events.length > 0) {
      return events;
    }

    // No synthetic events - return empty array for honest data
    console.log('⚠️  No Android unlock events yet - tracking may still be initializing');
    console.log('    Real data will be available after first 15-minute tracking interval');
    console.log('    Returning empty array (no synthetic data) for accurate correlation');

    return [];
  }

  private async getAndroidUnlockMetrics(startTime: Date, endTime: Date): Promise<UnlockMetrics> {
    if (!usageStatsModule) {
      console.log('      Android usage stats not available');
      return {
        unlockCount: 0,
        totalScreenTime: 0,
        averageSessionTime: 0,
      };
    }

    try {
      const hasPermission = await usageStatsModule.checkForPermission();
      if (!hasPermission) {
        console.log('   �  Usage stats permission not granted');
        return {
          unlockCount: 0,
          totalScreenTime: 0,
          averageSessionTime: 0,
        };
      }

      const startMs = Math.floor(startTime.getTime());
      const endMs = Math.floor(endTime.getTime());

      let eventFrequency;
      try {
        // Use 0 for INTERVAL_DAILY if constant not available
        eventFrequency = usageStatsModule.EventFrequency?.INTERVAL_DAILY ?? 0;
      } catch {
        eventFrequency = 0;
      }

      const usageStats = await usageStatsModule.queryUsageStats(
        eventFrequency,
        startMs,
        endMs
      );

      let unlockCount = 0;
      let totalScreenTime = 0;

      if (usageStats && Array.isArray(usageStats)) {
        for (const stat of usageStats) {
          if (stat.totalTimeInForeground) {
            totalScreenTime += stat.totalTimeInForeground;
          }
          if (stat.lastTimeUsed) {
            unlockCount++;
          }
        }
      }

      const averageSessionTime = unlockCount > 0 ? totalScreenTime / unlockCount : 0;

      const metrics = {
        unlockCount,
        totalScreenTime,
        averageSessionTime,
      };

      console.log(`\n    Android Phone Usage Features:`);
      console.log(`      [34] unlock_num_ep_0: ${metrics.unlockCount}`);
      console.log(`      [34] unlock_duration_ep_0: ${Math.round(totalScreenTime / 60000)} min`);
      console.log(`      Average session: ${Math.round(averageSessionTime / 60000)} min`);

      return metrics;
    } catch (error) {
      console.error('L Error getting Android usage stats:', error);
      return {
        unlockCount: 0,
        totalScreenTime: 0,
        averageSessionTime: 0,
      };
    }
  }

  /**
   * Get comprehensive phone usage snapshot for background collection.
   * Android: real usage stats. iOS: app state proxy with low confidence.
   */
  async getUnlockData(): Promise<PhoneUsageSnapshot | null> {
    const today = this.formatDate(new Date());

    if (Platform.OS === 'android') {
      return this.getAndroidUsageSnapshot(today);
    } else {
      return this.getIOSUsageSnapshot(today);
    }
  }

  private async getAndroidUsageSnapshot(date: string): Promise<PhoneUsageSnapshot | null> {
    if (!usageStatsModule) return null;

    try {
      const hasPermission = await usageStatsModule.checkForPermission();
      if (!hasPermission) return null;

      const now = Date.now();
      const d = new Date(now);
      const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0).getTime();

      const usageStats = await usageStatsModule.queryUsageStats(0, startOfDay, now);
      if (!usageStats || !Array.isArray(usageStats)) return null;

      let totalScreenTimeMs = 0;
      const appUsage: { packageName: string; timeMs: number }[] = [];

      for (const stat of usageStats) {
        if (stat.packageName && stat.totalTimeInForeground > 0) {
          totalScreenTimeMs += stat.totalTimeInForeground;
          appUsage.push({
            packageName: stat.packageName,
            timeMs: stat.totalTimeInForeground,
          });
        }
      }

      // Use tracked event count as unlock proxy (each processAndroidUsageStats
      // interval with activity = 1 "session"). UsageStats doesn't expose real unlock count.
      const dayEvents = this.androidUnlockEvents.filter(
        e => e.timestamp >= startOfDay && e.timestamp <= now
      );
      const unlockCount = dayEvents.length;

      // Sort by time and take top 10
      appUsage.sort((a, b) => b.timeMs - a.timeMs);
      const topApps = appUsage.slice(0, 10);

      // Build hourly distribution from tracked events
      const hourlyDistribution = new Array(24).fill(0);
      for (const event of dayEvents) {
        const hour = new Date(event.timestamp).getHours();
        hourlyDistribution[hour] += event.screenTime;
      }

      // Longest session
      const longestSessionMs = dayEvents.length > 0
        ? Math.max(...dayEvents.map(e => e.screenTime))
        : 0;

      return {
        date,
        totalScreenTimeMs,
        unlockCount,
        topApps,
        hourlyDistribution,
        longestSessionMs,
        source: 'usage_stats',
        confidence: 0.9,
        timestamp: now,
      };
    } catch (error) {
      console.warn('[UnlockTracker] Android snapshot error:', error);
      return null;
    }
  }

  private getIOSUsageSnapshot(date: string): PhoneUsageSnapshot {
    const now = Date.now();
    const d = new Date(now);
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0).getTime();

    const dayEvents = this.iosUnlockEvents.filter(
      e => e.timestamp >= startOfDay && e.timestamp <= now
    );

    // Include current active session
    if (this.iosSessionStart && this.iosSessionStart >= startOfDay) {
      dayEvents.push({
        timestamp: this.iosSessionStart,
        screenTime: now - this.iosSessionStart,
      });
    }

    const totalScreenTimeMs = dayEvents.reduce((sum, e) => sum + e.screenTime, 0);
    const unlockCount = dayEvents.length;

    // Hourly distribution
    const hourlyDistribution = new Array(24).fill(0);
    for (const event of dayEvents) {
      const hour = new Date(event.timestamp).getHours();
      hourlyDistribution[hour] += event.screenTime;
    }

    const longestSessionMs = dayEvents.length > 0
      ? Math.max(...dayEvents.map(e => e.screenTime))
      : 0;

    return {
      date,
      totalScreenTimeMs,
      unlockCount,
      topApps: [], // iOS doesn't provide per-app data
      hourlyDistribution,
      longestSessionMs,
      source: 'app_state_proxy',
      confidence: 0.4, // Low confidence — only this app's sessions
      timestamp: now,
    };
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  /**
   * Request usage stats permission (for manual request)
   * NOTE: Should normally be handled by PermissionSetupScreen
   */
  async requestUsageStatsPermission(): Promise<boolean> {
    if (Platform.OS !== 'android' || !usageStatsModule) {
      return false;
    }

    try {
      const hasPermission = await usageStatsModule.checkForPermission();
      if (hasPermission) {
        console.log('   ✅ Usage stats permission already granted');
        return true;
      }

      console.log('   📊 Opening usage stats settings...');
      await usageStatsModule.showUsageAccessSettings();

      // Wait for user to potentially grant permission
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Check again
      const nowHasPermission = await usageStatsModule.checkForPermission();
      console.log(`   ${nowHasPermission ? '✅' : '❌'} Permission ${nowHasPermission ? 'granted' : 'not granted'}`);
      return nowHasPermission;
    } catch (error) {
      console.error('   ❌ Error requesting usage stats permission:', error);
      return false;
    }
  }

  async cleanup(): Promise<void> {
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }
    if (this.androidUpdateInterval) {
      BackgroundTimer.clearInterval(this.androidUpdateInterval);
    }
  }
}

export default ImprovedUnlockTracker.getInstance();
export { ImprovedUnlockTracker, PhoneUsageSnapshot };
