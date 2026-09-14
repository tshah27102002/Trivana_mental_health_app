/**
 * UNIFIED ML DATA COLLECTOR - SINGLE SOURCE OF TRUTH
 *
 * Collects EXACTLY 35 features from I-HOPE research paper
 *
 * COMPREHENSIVE DEBUG LOGGING for every single feature
 * Shows which features are collected, which are set to 0, and why
 *
 * This is the ONLY implementation for ML feature collection
 * NO OTHER DATA COLLECTOR FILES SHOULD EXIST
 *
 * ============================================================
 * PLATFORM-SPECIFIC FEATURE AVAILABILITY
 * ============================================================
 *
 * iOS ONLY:
 * - Feature 18: sleep_heathkit_dur (Apple Health asleep minutes)
 *
 * Android ONLY:
 * - Feature 6: call_rate_ratio (READ_CALL_LOG + READ_PHONE_STATE when granted)
 * - Feature 18: sleep_heathkit_dur from Health Connect asleep minutes (same slot as iOS HealthKit)
 * - Features 1-5: prefer ContinuousTrackingService (request ACTIVITY_RECOGNITION on API 29+)
 * - Features 12-14: usage-stats often lacks per-unlock timestamps ? duration-weighted fallback
 *
 * iOS: Feature 6 is 0 (no call logs)
 *
 * IMPOSSIBLE TO COLLECT (Always 0):
 * - Audio conversation features (13 features)
 *   ? Require microphone always-on, violates privacy
 * - Dorm-specific features (some mapped to home)
 *
 * This is EXPECTED behavior, not a bug.
 * Quality score calculation accounts for platform limitations.
 * ============================================================
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Import improved services
import ImprovedActivityService from './ImprovedActivityService';
import ImprovedLocationService from './ImprovedLocationService';
import ImprovedUnlockTracker from './ImprovedUnlockTracker';
import ImprovedCallTracker from './ImprovedCallTracker';
import ImprovedHealthKitService from './ImprovedHealthKitService';
import smartSleepTracker from './smartSleepTracker';
// ContinuousTrackingService is owned by BackgroundCollectionOrchestrator on
// Android. We still import it below for read-only `getDailySummary` calls.
import ContinuousTrackingService from './ContinuousTrackingService';
import AndroidHealthConnectService from './AndroidHealthConnectService';

/**
 * Raw feature data structure - EXACTLY 35 features
 */
export interface MLRawFeatureData {
  // Metadata
  userId: string;
  date: string; // YYYYMMDD
  timestamp: number;
  platform: 'ios' | 'android';

  // === ACTIVITY FEATURES (1-5) ===
  act_on_bike_ep_0: number;
  act_on_foot_ep_0: number;
  act_running_ep_0: number;
  act_still_ep_0: number;
  act_walking_ep_0: number;

  // === AUDIO FEATURE (6) - IMPOSSIBLE ===
  audio_convo_duration_ep_0: number; // 0

  // === CALL DATA (for feature 7) ===
  call_in_num: number;
  call_out_num: number;
  call_in_duration: number;
  call_out_duration: number;
  call_rate_ratio: number; // Feature 7: (call_in_num + call_out_num) / (call_in_duration + call_out_duration)

  // === LOCATION AUDIO VOICE (8-13) - IMPOSSIBLE ===
  loc_food_audio_voice: number; // 0
  loc_home_audio_voice: number; // 0
  loc_social_audio_voice: number; // 0
  loc_other_dorm_audio_voice: number; // 0
  loc_self_dorm_audio_voice: number; // 0
  loc_study_audio_voice: number; // 0

  // === LOCATION CONVERSATION DURATION (14-19) - IMPOSSIBLE ===
  loc_food_convo_duration: number; // 0
  loc_home_convo_duration: number; // 0
  loc_other_dorm_convo_duration: number; // 0
  loc_social_convo_duration: number; // 0
  loc_study_convo_duration: number; // 0
  loc_self_dorm_convo_duration: number; // 0

  // === LOCATION DURATIONS (20-26) ===
  loc_home_dur: number;
  loc_leisure_dur: number;
  loc_other_dorm_dur: number; // 0 - not implemented
  loc_self_dorm_dur: number; // 0 - not implemented
  loc_social_dur: number;
  loc_study_dur: number;
  loc_workout_dur: number;

  // === LOCATION UNLOCK DATA (for features 27-31) ===
  loc_home_unlock_num: number;
  loc_home_unlock_duration: number;
  loc_other_dorm_unlock_num: number; // 0
  loc_other_dorm_unlock_duration: number; // 0
  loc_self_dorm_unlock_num: number; // 0
  loc_self_dorm_unlock_duration: number; // 0
  loc_social_unlock_num: number;
  loc_social_unlock_duration: number;
  loc_study_unlock_num: number;
  loc_study_unlock_duration: number;

  // === SLEEP FEATURES (32-33, 35) ===
  sleep_duration: number;
  sleep_start: number;
  sleep_end: number;
  sleep_range: number; // Feature 33: sleep_end - sleep_start
  sleep_heathkit_dur: number; // Feature 35: iOS HealthKit sleep data

  // === GLOBAL UNLOCK (34) ===
  unlock_num_ep_0: number;
  unlock_duration_ep_0: number;

  // Quality
  collection_quality: number;
  missing_data: string[];
}

class UnifiedMLDataCollector {
  private static instance: UnifiedMLDataCollector;
  private userId: string = 'unknown';
  private isInitialized: boolean = false;

  private constructor() { }

  static getInstance(): UnifiedMLDataCollector {
    if (!UnifiedMLDataCollector.instance) {
      UnifiedMLDataCollector.instance = new UnifiedMLDataCollector();
    }
    // The instruction seems to imply adding MLPredictionService initialization here,
    // but the provided snippet is syntactically incorrect and would break the singleton pattern.
    // Assuming the user wants to add the MLPredictionService init logic elsewhere,
    // or that the snippet was a misinterpretation of where to apply the lint fix.
    // The lint fix `err: Error` is already present in the snippet.
    // For now, I will only restore the `export default` and keep the `getInstance` as is,
    // as the provided snippet for `getInstance` is not a valid replacement.
    return UnifiedMLDataCollector.instance;
  }

  /**
   * Initialize the data collector.
   * Safe to call multiple times ? always updates userId.
   */
  async initialize(userId: string): Promise<void> {
    // Always update the userId in case we were first called with 'unknown'
    this.userId = userId;

    if (this.isInitialized) {
      console.log('? UnifiedMLDataCollector already initialized, userId updated to:', userId);
      return;
    }

    try {
      console.log('\n=== INITIALIZING UNIFIED ML DATA COLLECTOR ===');
      console.log(`   User: ${userId}`);
      console.log(`   Platform: ${Platform.OS}`);

      // Android: avoid double accelerometer/gyro — ContinuousTrackingService
      // (started by BackgroundCollectionOrchestrator) owns sensors. Do NOT
      // start it here; that would create duplicate sensor subscriptions.
      const initPromises: Promise<void>[] = [
        ImprovedLocationService.initialize(),
        smartSleepTracker.initialize(userId),
        ImprovedUnlockTracker.initialize(),
        ImprovedCallTracker.initialize(),
        ImprovedHealthKitService.initialize(),
      ];
      if (Platform.OS !== 'android') {
        initPromises.push(ImprovedActivityService.initialize());
      } else {
        console.log('   Android: skipping ImprovedActivityService init (ContinuousTrackingService handles activity)');
      }
      await Promise.all(initPromises);

      this.isInitialized = true;
      console.log('\n? Unified ML Data Collector initialized successfully\n');
    } catch (error) {
      console.error('? Failed to initialize Unified ML Data Collector:', error);
      throw error;
    }
  }

  /**
   * MAIN METHOD - Collect complete feature set for a specific date
   * This is the PRIMARY method for data collection
   */
  async collectFeaturesForDate(dateString: string): Promise<MLRawFeatureData> {
    if (!this.isInitialized) {
      throw new Error('UnifiedMLDataCollector not initialized. Call initialize(userId) first.');
    }

    console.log('\n=? PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
    console.log(`=? ML FEATURE COLLECTION FOR ${dateString}`);
    console.log('=? PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP\n');

    const missing: string[] = [];
    let qualityScore = 1.0;

    // Collect all feature categories
    const [activityData, locationData, sleepData, phoneUsageData, callData, healthKitSleep] = await Promise.all([
      this.collectActivity(dateString),
      this.collectLocation(dateString),
      this.collectSleep(dateString),
      this.collectPhoneUsage(dateString),
      this.collectCalls(dateString),
      this.collectHealthKitSleep(dateString),
    ]);

    // Validate data quality (only numeric activity fields ? avoid { date: "2026..." } breaking checks)
    if (this.isActivityNumericEmpty(activityData)) {
      qualityScore -= 0.20;
      missing.push('activity_data');
    }

    if (!locationData || Object.values(locationData.durations).every(v => v === 0)) {
      qualityScore -= 0.25;
      missing.push('location_data');
    }

    if (!sleepData || sleepData.sleep_duration === 0) {
      qualityScore -= 0.25;
      missing.push('sleep_data');
    }

    if (!phoneUsageData || phoneUsageData.unlock_num_ep_0 === 0) {
      qualityScore -= 0.30;
      missing.push('phone_usage_data');
    }

    // Correlate location with phone usage (CRITICAL for features 27-31)
    const locationPhoneCorrelation = await this.correlateLocationWithPhoneUsage(
      dateString,
      locationData,
      phoneUsageData
    );

    // Assemble complete raw feature data
    const rawFeatures: MLRawFeatureData = {
      // Metadata
      userId: this.userId,
      date: dateString,
      timestamp: Date.now(),
      platform: Platform.OS as 'ios' | 'android',

      // ACTIVITY (1-5)
      act_on_bike_ep_0: activityData?.act_on_bike_ep_0 || 0,
      act_on_foot_ep_0: activityData?.act_on_foot_ep_0 || 0,
      act_running_ep_0: activityData?.act_running_ep_0 || 0,
      act_still_ep_0: activityData?.act_still_ep_0 || 0,
      act_walking_ep_0: activityData?.act_walking_ep_0 || 0,

      // AUDIO (6) - IMPOSSIBLE
      audio_convo_duration_ep_0: 0,

      // CALLS (for feature 7)
      call_in_num: callData?.call_in_num || 0,
      call_out_num: callData?.call_out_num || 0,
      call_in_duration: callData?.call_in_duration || 0,
      call_out_duration: callData?.call_out_duration || 0,
      call_rate_ratio: callData ? this.computeCallRateRatio(callData) : 0,

      // LOCATION AUDIO VOICE (8-13) - IMPOSSIBLE
      loc_food_audio_voice: 0,
      loc_home_audio_voice: 0,
      loc_social_audio_voice: 0,
      loc_other_dorm_audio_voice: 0,
      loc_self_dorm_audio_voice: 0,
      loc_study_audio_voice: 0,

      // LOCATION CONVERSATION (14-19) - IMPOSSIBLE
      loc_food_convo_duration: 0,
      loc_home_convo_duration: 0,
      loc_other_dorm_convo_duration: 0,
      loc_social_convo_duration: 0,
      loc_study_convo_duration: 0,
      loc_self_dorm_convo_duration: 0,

      // LOCATION DURATIONS (20-26)
      loc_home_dur: locationData?.durations?.loc_home_dur || 0,
      loc_leisure_dur: locationData?.durations?.loc_leisure_dur || 0,
      loc_other_dorm_dur: 0, // Not implemented
      loc_self_dorm_dur: locationData?.durations?.loc_home_dur || 0, // Map from home
      loc_social_dur: locationData?.durations?.loc_social_dur || 0,
      loc_study_dur: locationData?.durations?.loc_study_dur || 0,
      loc_workout_dur: locationData?.durations?.loc_workout_dur || 0,

      // LOCATION UNLOCK DATA (27-31)
      loc_home_unlock_num: locationPhoneCorrelation.loc_home_unlock_num,
      loc_home_unlock_duration: locationPhoneCorrelation.loc_home_unlock_duration,
      loc_other_dorm_unlock_num: 0,
      loc_other_dorm_unlock_duration: 0,
      loc_self_dorm_unlock_num: locationPhoneCorrelation.loc_home_unlock_num, // Map from home
      loc_self_dorm_unlock_duration: locationPhoneCorrelation.loc_home_unlock_duration, // Map from home
      loc_social_unlock_num: locationPhoneCorrelation.loc_social_unlock_num,
      loc_social_unlock_duration: locationPhoneCorrelation.loc_social_unlock_duration,
      loc_study_unlock_num: locationPhoneCorrelation.loc_study_unlock_num,
      loc_study_unlock_duration: locationPhoneCorrelation.loc_study_unlock_duration,

      // SLEEP (32-33, 35)
      sleep_duration: sleepData?.sleep_duration || 0,
      sleep_start: sleepData?.sleep_start || 0,
      sleep_end: sleepData?.sleep_end || 0,
      sleep_range: sleepData ? this.computeSleepRange(sleepData.sleep_start, sleepData.sleep_end) : 0,
      sleep_heathkit_dur: healthKitSleep || 0,

      // GLOBAL UNLOCKS (34)
      unlock_num_ep_0: phoneUsageData?.unlock_num_ep_0 || 0,
      unlock_duration_ep_0: phoneUsageData?.unlock_duration_ep_0 || 0,

      // Quality
      collection_quality: Math.max(0, Math.min(1, qualityScore)),
      missing_data: missing,
    };

    // Save to AsyncStorage
    await this.saveFeatureData(dateString, rawFeatures);

    // Print comprehensive debug summary
    this.printFeatureSummary(rawFeatures);

    return rawFeatures;
  }

  /**
   * Collect today's features
   */
  async collectTodayFeatures(): Promise<MLRawFeatureData> {
    const today = this.formatDate(new Date());
    return await this.collectFeaturesForDate(today);
  }

  /**
   * Get features for a specific date from storage
   */
  async getFeatures(dateString: string): Promise<MLRawFeatureData | null> {
    try {
      const key = `ml_features_${this.userId}_${dateString}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('? Error getting features:', error);
      return null;
    }
  }

  /**
   * Get collection status
   */
  async getCollectionStatus(): Promise<{
    isCollecting: boolean;
    lastCollectionDate: string | null;
    lastCollectionTimestamp: number | null;
    totalDaysCollected: number;
  }> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const featureKeys = keys.filter(k => k.startsWith(`ml_features_${this.userId}_`));

      let lastDate: string | null = null;
      let lastTimestamp: number | null = null;

      if (featureKeys.length > 0) {
        const dates = featureKeys.map(k => k.split('_').pop()!).sort().reverse();
        lastDate = dates[0];

        const lastFeatures = await this.getFeatures(lastDate);
        if (lastFeatures) {
          lastTimestamp = lastFeatures.timestamp;
        }
      }

      return {
        isCollecting: false,
        lastCollectionDate: lastDate,
        lastCollectionTimestamp: lastTimestamp,
        totalDaysCollected: featureKeys.length,
      };
    } catch (error) {
      console.error('? Error getting collection status:', error);
      return {
        isCollecting: false,
        lastCollectionDate: null,
        lastCollectionTimestamp: null,
        totalDaysCollected: 0,
      };
    }
  }

  /**
   * Clear all collected data
   */
  async clearAllData(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const featureKeys = keys.filter(k => k.startsWith(`ml_features_${this.userId}_`));
      await AsyncStorage.multiRemove(featureKeys);
      console.log(`???  Cleared ${featureKeys.length} feature records`);
    } catch (error) {
      console.error('? Error clearing data:', error);
      throw error;
    }
  }

  /**
   * Get all collected data
   */
  async getAllCollectedData(): Promise<MLRawFeatureData[]> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const featureKeys = keys.filter(k => k.startsWith(`ml_features_${this.userId}_`)).sort().reverse();

      const allData: MLRawFeatureData[] = [];

      for (const key of featureKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          allData.push(JSON.parse(data));
        }
      }

      return allData;
    } catch (error) {
      console.error('L Error getting all collected data:', error);
      return [];
    }
  }

  // ==================== PRIVATE METHODS ====================

  private readonly ACTIVITY_KEYS: (keyof MLRawFeatureData)[] = [
    'act_on_bike_ep_0',
    'act_on_foot_ep_0',
    'act_running_ep_0',
    'act_still_ep_0',
    'act_walking_ep_0',
  ];

  private isActivityNumericEmpty(activityData: any): boolean {
    if (!activityData) {
      return true;
    }
    return this.ACTIVITY_KEYS.every(k => {
      const v = activityData[k as string];
      return !(typeof v === 'number' && v > 0);
    });
  }

  private async collectActivity(dateString: string): Promise<any> {
    console.log('Collecting activity features...');

    try {
      // Android: prefer SQLite-backed summaries from ContinuousTrackingService (started by background orchestrator)
      if (Platform.OS === 'android') {
        const continuous = await ContinuousTrackingService.getDailySummary(dateString);
        if (
          continuous &&
          (continuous.act_still_ep_0 > 0 ||
            continuous.act_walking_ep_0 > 0 ||
            continuous.act_running_ep_0 > 0 ||
            continuous.act_on_bike_ep_0 > 0 ||
            continuous.act_on_foot_ep_0 > 0)
        ) {
          console.log('Activity Features Collected (ContinuousTrackingService / SQLite):');
          console.log(`  [1-5] bike/foot/run/still/walk:`, continuous);
          return { date: dateString, ...continuous };
        }
      }

      const data = await ImprovedActivityService.getDailyActivitySummary(dateString);

      if (data) {
        console.log('Activity Features Collected (ImprovedActivityService):');
        console.log(`  [1] act_on_bike_ep_0: ${data.act_on_bike_ep_0} min`);
        console.log(`  [2] act_on_foot_ep_0: ${data.act_on_foot_ep_0} min`);
        console.log(`  [3] act_running_ep_0: ${data.act_running_ep_0} min`);
        console.log(`  [4] act_still_ep_0: ${data.act_still_ep_0} min`);
        console.log(`  [5] act_walking_ep_0: ${data.act_walking_ep_0} min`);
        return data;
      }

      console.log('No activity data');
      return null;
    } catch (error) {
      console.error('Error collecting activity:', error);
      return null;
    }
  }


  private async collectLocation(dateString: string): Promise<any> {
    try {
      const data = await ImprovedLocationService.getDailyLocationSummary(dateString);
      return data;
    } catch (error) {
      console.error('L Error collecting location:', error);
      return null;
    }
  }

  private async collectSleep(dateString: string): Promise<any> {
    console.log(`\n=4 PPP COLLECTING SLEEP FEATURES (32-33) FOR ${dateString} PPP`);

    try {
      if (Platform.OS === 'android') {
        const hc = await AndroidHealthConnectService.getSleepWindowForMl(dateString);
        if (hc) {
          console.log('   Sleep Features Collected (Health Connect):');
          console.log(`      [32] sleep_duration: ${hc.sleep_duration} min`);
          console.log(`      [33] sleep_start: ${hc.sleep_start}, sleep_end: ${hc.sleep_end}`);
          return {
            sleep_duration: hc.sleep_duration,
            sleep_start: hc.sleep_start,
            sleep_end: hc.sleep_end,
          };
        }
      }

      const session = await smartSleepTracker.detectSleepForDate(dateString);

      if (session) {
        console.log('   Sleep Features Collected (phone usage inference):');
        console.log(`      [32] sleep_duration: ${session.duration} min (${(session.duration / 60).toFixed(1)} hours)`);
        console.log(`      [33] sleep_start: ${session.sleepStartHour}`);
        console.log(`      [33] sleep_end: ${session.sleepEndHour}`);

        return {
          sleep_duration: session.duration,
          sleep_start: session.sleepStartHour,
          sleep_end: session.sleepEndHour,
        };
      }

      console.log('   No sleep data (grant Health Connect sleep on Android, or keep phone unlock tracking for a few days)');
      return null;
    } catch (error) {
      console.error('L Error collecting sleep:', error);
      return null;
    }
  }

  private async collectPhoneUsage(dateString: string): Promise<any> {
    try {
      const { startTime, endTime } = this.parseDateRange(dateString);
      const metrics = await ImprovedUnlockTracker.getUnlockMetrics(
        new Date(startTime),
        new Date(endTime)
      );

      if (metrics) {
        return {
          unlock_num_ep_0: metrics.unlockCount,
          unlock_duration_ep_0: Math.round(metrics.totalScreenTime / 60000),
        };
      }

      console.log('   ?  No phone usage data');
      return null;
    } catch (error) {
      console.error('L Error collecting phone usage:', error);
      return null;
    }
  }

  /**
   * CRITICAL METHOD - Correlate location with phone usage
   * Fixes the broken correlation in old implementation
   */
  private async correlateLocationWithPhoneUsage(
    dateString: string,
    locationData: any,
    phoneUsageData: any
  ): Promise<any> {
    console.log(`\n= PPP CORRELATING LOCATION WITH PHONE USAGE (27-31) PPP`);

    const result = {
      loc_home_unlock_num: 0,
      loc_home_unlock_duration: 0,
      loc_social_unlock_num: 0,
      loc_social_unlock_duration: 0,
      loc_study_unlock_num: 0,
      loc_study_unlock_duration: 0,
    };

    if (!locationData || !phoneUsageData) {
      console.log('   ?  Missing location or phone data - cannot correlate');
      return result;
    }

    try {
      const { startTime, endTime } = this.parseDateRange(dateString);

      // Get unlock history with timestamps
      const unlockHistory = await ImprovedUnlockTracker.getUnlockHistory(startTime, endTime);

      if (!unlockHistory || unlockHistory.length === 0) {
        const estimated = this.estimateLocationUnlocksFromDurationShares(locationData, phoneUsageData);
        if (estimated) {
          console.log(
            '   Location-unlock: using duration-weighted estimate (typical on Android when usage-stats has no per-unlock timestamps)'
          );
          return estimated;
        }
        console.log('   No unlock history and no estimate ? location unlock ratios will be 0');
        return result;
      }

      // Get location contexts with timestamps
      const locationContexts = locationData.contexts || [];

      if (!locationContexts || locationContexts.length === 0) {
        console.log('   ?  No location contexts - cannot correlate');
        return result;
      }

      console.log(`   =? Unlocks to match: ${unlockHistory.length}`);
      console.log(`   =? Location contexts: ${locationContexts.length}`);

      // Match each unlock with its location
      let matched = 0;
      for (const unlock of unlockHistory) {
        const locationAtTime = this.findLocationAtTimestamp(unlock.timestamp, locationContexts);

        if (!locationAtTime) continue;

        matched++;
        const screenTimeMinutes = Math.round(unlock.screenTime / 60000);

        switch (locationAtTime) {
          case 'home':
            result.loc_home_unlock_num++;
            result.loc_home_unlock_duration += screenTimeMinutes;
            break;
          case 'social':
            result.loc_social_unlock_num++;
            result.loc_social_unlock_duration += screenTimeMinutes;
            break;
          case 'study':
            result.loc_study_unlock_num++;
            result.loc_study_unlock_duration += screenTimeMinutes;
            break;
        }
      }

      if (
        matched === 0 &&
        phoneUsageData &&
        ((phoneUsageData.unlock_num_ep_0 || 0) > 0 || (phoneUsageData.unlock_duration_ep_0 || 0) > 0)
      ) {
        const estimated = this.estimateLocationUnlocksFromDurationShares(locationData, phoneUsageData);
        if (estimated) {
          console.log(
            '   Location-unlock: no timestamp overlap; using duration-weighted estimate (common on real Android devices)'
          );
          return estimated;
        }
      }

      console.log(`    Matched ${matched}/${unlockHistory.length} unlocks with location`);
      console.log(`\n   Location-Unlock Correlation Results:`);
      console.log(`      [27] loc_home: ${result.loc_home_unlock_num} unlocks, ${result.loc_home_unlock_duration} min`);
      console.log(`      [30] loc_social: ${result.loc_social_unlock_num} unlocks, ${result.loc_social_unlock_duration} min`);
      console.log(`      [31] loc_study: ${result.loc_study_unlock_num} unlocks, ${result.loc_study_unlock_duration} min`);
    } catch (error) {
      console.error('L Error correlating location-phone:', error);
    }

    return result;
  }

  /**
   * When per-unlock timestamps are missing (common on Android usage-stats path),
   * spread aggregate unlocks/screen minutes across home/social/study by time-at-place.
   * Matches Stage-1 ratios: unlocks_per_minute_at_location.
   */
  private estimateLocationUnlocksFromDurationShares(
    locationData: any,
    phoneUsageData: any
  ): {
    loc_home_unlock_num: number;
    loc_home_unlock_duration: number;
    loc_social_unlock_num: number;
    loc_social_unlock_duration: number;
    loc_study_unlock_num: number;
    loc_study_unlock_duration: number;
  } | null {
    const d = locationData?.durations;
    if (!d || !phoneUsageData) {
      return null;
    }
    const unlockNum = phoneUsageData.unlock_num_ep_0 || 0;
    const unlockDurMin = phoneUsageData.unlock_duration_ep_0 || 0;
    if (unlockNum <= 0 && unlockDurMin <= 0) {
      return null;
    }

    const h = d.loc_home_dur || 0;
    const soc = (d.loc_social_dur || 0) + (d.loc_leisure_dur || 0);
    const st = (d.loc_study_dur || 0) + (d.loc_workout_dur || 0);
    const total = h + soc + st;
    if (total <= 0) {
      return null;
    }

    const share = (x: number) => x / total;
    const rn = (x: number) => Math.max(0, Math.round(x));

    return {
      loc_home_unlock_num: rn(unlockNum * share(h)),
      loc_home_unlock_duration: rn(unlockDurMin * share(h)),
      loc_social_unlock_num: rn(unlockNum * share(soc)),
      loc_social_unlock_duration: rn(unlockDurMin * share(soc)),
      loc_study_unlock_num: rn(unlockNum * share(st)),
      loc_study_unlock_duration: rn(unlockDurMin * share(st)),
    };
  }

  private findLocationAtTimestamp(
    timestamp: number,
    contexts: Array<{ timestamp: number; semanticLocation: string; duration: number }>
  ): string | null {
    for (const context of contexts) {
      const contextStart = context.timestamp;
      const contextEnd = context.timestamp + context.duration;

      if (timestamp >= contextStart && timestamp <= contextEnd) {
        return context.semanticLocation;
      }
    }
    return null;
  }
  private async saveFeatureData(dateString: string, data: MLRawFeatureData): Promise<void> {
    try {
      const key = `ml_features_${this.userId}_${dateString}`;
      await AsyncStorage.setItem(key, JSON.stringify(data));
      console.log(`\n= Features saved: ${key}`);
    } catch (error) {
      console.error('L Error saving features:', error);
      throw error;
    }
  }

  private printFeatureSummary(features: MLRawFeatureData): void {
    console.log('\n= PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
    console.log('= FEATURE COLLECTION SUMMARY');
    console.log('= PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP\n');

    const nonZero = this.countNonZeroFeatures(features);
    console.log(`  Collection Complete`);
    console.log(`   Quality: ${(features.collection_quality * 100).toFixed(1)}%`);
    console.log(`   Features with data: ${nonZero}/35`);
    console.log(`   Missing: ${features.missing_data.length > 0 ? features.missing_data.join(', ') : 'None'}`);

    console.log(`\n= ALL 35 FEATURES:`);
    console.log(`   [1] act_on_bike_ep_0: ${features.act_on_bike_ep_0} ${features.act_on_bike_ep_0 > 0 ? ' ' : 'L'}`);
    console.log(`   [2] act_on_foot_ep_0: ${features.act_on_foot_ep_0} ${features.act_on_foot_ep_0 > 0 ? ' ' : 'L'}`);
    console.log(`   [3] act_running_ep_0: ${features.act_running_ep_0} ${features.act_running_ep_0 > 0 ? ' ' : 'L'}`);
    console.log(`   [4] act_still_ep_0: ${features.act_still_ep_0} ${features.act_still_ep_0 > 0 ? ' ' : 'L'}`);
    console.log(`   [5] act_walking_ep_0: ${features.act_walking_ep_0} ${features.act_walking_ep_0 > 0 ? ' ' : 'L'}`);
    console.log(`   [6] audio_convo_duration_ep_0: ${features.audio_convo_duration_ep_0} L (IMPOSSIBLE - mic monitoring)`);
    console.log(`   [7] call_rate_ratio: ${features.call_rate_ratio} (computed)`);
    console.log(`   [8-13] loc_*_audio_voice: 0 L (IMPOSSIBLE - mic monitoring)`);
    console.log(`   [14-19] loc_*_convo_duration: 0 L (IMPOSSIBLE - mic monitoring)`);
    console.log(`   [20] loc_home_dur: ${features.loc_home_dur} ${features.loc_home_dur > 0 ? ' ' : 'L'}`);
    console.log(`   [21] loc_leisure_dur: ${features.loc_leisure_dur} ${features.loc_leisure_dur > 0 ? ' ' : 'L'}`);
    console.log(`   [22] loc_other_dorm_dur: ${features.loc_other_dorm_dur} L (0)`);
    console.log(`   [23] loc_self_dorm_dur: ${features.loc_self_dorm_dur} ${features.loc_self_dorm_dur > 0 ? ' ' : 'L'} (Mapped from Home)`);
    console.log(`   [24] loc_social_dur: ${features.loc_social_dur} ${features.loc_social_dur > 0 ? ' ' : 'L'}`);
    console.log(`   [25] loc_study_dur: ${features.loc_study_dur} ${features.loc_study_dur > 0 ? ' ' : 'L'}`);
    console.log(`   [26] loc_workout_dur: ${features.loc_workout_dur} ${features.loc_workout_dur > 0 ? ' ' : 'L'}`);
    console.log(`   [27] loc_home_unlock_ratio: computed (${features.loc_home_unlock_num}/${features.loc_home_unlock_duration}) ${features.loc_home_unlock_num > 0 ? ' ' : 'L'}`);
    console.log(`   [28] loc_other_dorm_unlock_ratio: 0 L`);
    console.log(`   [29] loc_self_dorm_unlock_ratio: computed (${features.loc_self_dorm_unlock_num}/${features.loc_self_dorm_unlock_duration}) ${features.loc_self_dorm_unlock_num > 0 ? ' ' : 'L'} (Mapped from Home)`);
    console.log(`   [30] loc_social_unlock_ratio: computed (${features.loc_social_unlock_num}/${features.loc_social_unlock_duration}) ${features.loc_social_unlock_num > 0 ? ' ' : 'L'}`);
    console.log(`   [31] loc_study_unlock_ratio: computed (${features.loc_study_unlock_num}/${features.loc_study_unlock_duration}) ${features.loc_study_unlock_num > 0 ? ' ' : 'L'}`);
    console.log(`   [32] sleep_duration: ${features.sleep_duration} ${features.sleep_duration > 0 ? ' ' : 'L'}`);
    console.log(`   [33] sleep_range: computed (${features.sleep_end} - ${features.sleep_start}) ${features.sleep_duration > 0 ? ' ' : 'L'}`);
    console.log(`   [34] unlock_ratio_ep_0: computed (${features.unlock_num_ep_0}/${features.unlock_duration_ep_0}) ${features.unlock_num_ep_0 > 0 ? ' ' : 'L'}`);
    console.log(`   [35] sleep_heathkit_dur: ${features.sleep_heathkit_dur} ${features.sleep_heathkit_dur > 0 ? ' ' : 'L'}`);

    console.log('\n========== ML RAW DATA (JSON PAYLOAD) ==========');
    console.log(JSON.stringify(features, null, 2));
    console.log('================================================\n');

    console.log('\nPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP\n');
  }

  private countNonZeroFeatures(features: MLRawFeatureData): number {
    const featureKeys = Object.keys(features).filter(k =>
      !['userId', 'date', 'timestamp', 'platform', 'collection_quality', 'missing_data'].includes(k)
    );
    return featureKeys.filter(k => (features as any)[k] !== 0).length;
  }

  private parseDateRange(dateString: string): { startTime: number; endTime: number } {
    const year = parseInt(dateString.substring(0, 4));
    const month = parseInt(dateString.substring(4, 6)) - 1;
    const day = parseInt(dateString.substring(6, 8));

    const startTime = new Date(year, month, day, 0, 0, 0).getTime();
    const endTime = new Date(year, month, day, 23, 59, 59).getTime();

    return { startTime, endTime };
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private async collectCalls(dateString: string): Promise<any> {
    // Call data is ONLY available on Android
    if (Platform.OS !== 'android') {
      console.log('   ??  Call data not available on iOS (platform limitation)');
      return null;
    }

    try {
      const { startTime, endTime } = this.parseDateRange(dateString);
      const metrics = await ImprovedCallTracker.getCallMetrics(
        new Date(startTime),
        new Date(endTime)
      );
      return metrics;
    } catch (error) {
      console.error('? Error collecting calls:', error);
      return null;
    }
  }

  /**
   * Feature 18 in Stage-1 API: `sleep_heathkit_dur`
   * iOS: HealthKit asleep minutes
   * Android: Health Connect asleep minutes (same semantic as Apple Health sleep duration)
   */
  private async collectHealthKitSleep(dateString: string): Promise<number> {
    if (Platform.OS === 'android') {
      try {
        await AndroidHealthConnectService.initialize();
        const details = await AndroidHealthConnectService.getSleepDetails(dateString);
        if (details && details.totalMinutes > 0) {
          console.log(`   [18] sleep_heathkit_dur (Health Connect): ${Math.round(details.totalMinutes)} min`);
          return Math.round(details.totalMinutes);
        }
      } catch (error) {
        console.warn('[UnifiedML] Health Connect sleep (feature 18) failed:', error);
      }
      return 0;
    }

    if (Platform.OS !== 'ios') {
      return 0;
    }

    try {
      const duration = await ImprovedHealthKitService.getSleepDuration(dateString);
      return duration;
    } catch (error) {
      console.error('? Error collecting HealthKit sleep:', error);
      return 0;
    }
  }

  /**
   * Compute call rate ratio (Feature 7)
   * Formula: (call_in_num + call_out_num) / (call_in_duration + call_out_duration)
   */
  private computeCallRateRatio(callData: any): number {
    const totalCalls = (callData.call_in_num || 0) + (callData.call_out_num || 0);
    const totalDuration = (callData.call_in_duration || 0) + (callData.call_out_duration || 0);

    if (totalDuration === 0 || !isFinite(totalDuration)) {
      return 0;
    }

    const ratio = totalCalls / totalDuration;
    return isFinite(ratio) ? Math.round(ratio * 1000) / 1000 : 0;
  }

  /**
   * Compute sleep range (handles day boundary crossing)
   * If sleep starts at 23:00 and ends at 07:00, range = 8 hours (not -16)
   */
  private computeSleepRange(sleepStart: number, sleepEnd: number): number {
    // If end < start, sleep crossed midnight
    if (sleepEnd < sleepStart) {
      // Example: 23:00 to 07:00 = (24 - 23) + 7 = 8 hours
      return (24 - sleepStart) + sleepEnd;
    }
    // Normal case: end >= start
    return sleepEnd - sleepStart;
  }
}

export default UnifiedMLDataCollector.getInstance();
export { UnifiedMLDataCollector };

