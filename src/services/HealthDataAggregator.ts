/**
 * HEALTH DATA AGGREGATOR
 * Cross-platform health data collection.
 * iOS: HealthKit via ImprovedHealthKitService
 * Android: Health Connect via AndroidHealthConnectService
 */

import { Platform } from 'react-native';
import ImprovedHealthKitService, { HealthSnapshot } from './ImprovedHealthKitService';
import AndroidHealthConnectService from './AndroidHealthConnectService';

class HealthDataAggregator {
  private static instance: HealthDataAggregator;
  private isInitialized = false;
  private lastInitAttempt = 0;
  private readonly INIT_RETRY_INTERVAL = 30000; // 30s backoff between init retries

  private constructor() {}

  static getInstance(): HealthDataAggregator {
    if (!HealthDataAggregator.instance) {
      HealthDataAggregator.instance = new HealthDataAggregator();
    }
    return HealthDataAggregator.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    // Backoff: don't retry init if we failed recently
    const now = Date.now();
    if (now - this.lastInitAttempt < this.INIT_RETRY_INTERVAL) return;
    this.lastInitAttempt = now;

    try {
      if (Platform.OS === 'ios') {
        await ImprovedHealthKitService.initialize();
      } else if (Platform.OS === 'android') {
        await AndroidHealthConnectService.initialize();
      }
      this.isInitialized = true;
      console.log('[HealthAggregator] Initialized');
    } catch (error) {
      // Do NOT set isInitialized — allow retry on next call
      console.error('[HealthAggregator] Init error (will retry on next call):', error);
    }
  }

  /**
   * Collect all health data for a date from the appropriate platform API.
   */
  async collectForDate(date: string): Promise<HealthSnapshot> {
    // Ensure platform health service is initialized before collecting
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (Platform.OS === 'ios') {
      return ImprovedHealthKitService.collectAll(date);
    } else if (Platform.OS === 'android') {
      return AndroidHealthConnectService.collectAll(date);
    }

    return {
      date,
      steps: 0,
      heartRate: null,
      sleepDetails: null,
      activeCalories: 0,
      exerciseMinutes: 0,
      walkingDistanceMeters: 0,
      source: 'none',
    };
  }
}

export default HealthDataAggregator.getInstance();
export { HealthDataAggregator };
