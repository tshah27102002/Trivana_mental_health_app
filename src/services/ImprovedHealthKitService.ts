/**
 * IMPROVED HEALTHKIT SERVICE
 * iOS HealthKit integration for comprehensive health data:
 * - Sleep with stage details (deep, REM, core, in-bed)
 * - Step count
 * - Heart rate (avg, min, max)
 * - Active calories burned
 * - Exercise time
 * - Walking/running distance
 *
 * All methods use callback-based react-native-health v1.19.0 API.
 */

import { Platform } from 'react-native';

let AppleHealthKit: any = null;
let HealthKitConstants: any = null;
try {
  if (Platform.OS === 'ios') {
    const healthModule = require('react-native-health');
    AppleHealthKit = healthModule.default;
    HealthKitConstants = healthModule.HealthKitConstants || AppleHealthKit?.Constants;
  }
} catch (error) {
  console.warn('[HealthKit] react-native-health not available:', error);
}

export interface SleepDetails {
  totalMinutes: number;
  deepMinutes: number;
  remMinutes: number;
  coreMinutes: number;
  lightMinutes: number;
  inBedMinutes: number;
  awakeMinutes: number;
  stages: { type: string; startTime: number; endTime: number; durationMinutes: number }[];
  source: string;
  /** Earliest sleep session start (ms since epoch) — Android Health Connect / optional */
  windowStartMs?: number;
  /** Latest sleep session end (ms since epoch) */
  windowEndMs?: number;
}

export interface HealthSnapshot {
  date: string;
  steps: number;
  heartRate: { avg: number; min: number; max: number } | null;
  sleepDetails: SleepDetails | null;
  activeCalories: number;
  exerciseMinutes: number;
  walkingDistanceMeters: number;
  source: 'healthkit' | 'health_connect' | 'none';
}

class ImprovedHealthKitService {
  private static instance: ImprovedHealthKitService;
  private isInitialized = false;
  private hasPermission = false;

  private constructor() {}

  static getInstance(): ImprovedHealthKitService {
    if (!ImprovedHealthKitService.instance) {
      ImprovedHealthKitService.instance = new ImprovedHealthKitService();
    }
    return ImprovedHealthKitService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('[HealthKit] Initializing...');

      if (Platform.OS === 'ios' && AppleHealthKit) {
        await this.requestPermissions();
      } else {
        console.log('[HealthKit] Not available on this platform');
      }

      this.isInitialized = true;
      console.log('[HealthKit] Initialized');
    } catch (error) {
      console.error('[HealthKit] Init failed:', error);
      throw error;
    }
  }

  /**
   * Collect all health data for a date into a single snapshot.
   */
  async collectAll(date: string): Promise<HealthSnapshot> {
    if (Platform.OS !== 'ios' || !AppleHealthKit || !this.hasPermission) {
      return this.emptySnapshot(date);
    }

    const [steps, heartRate, sleepDetails, activeCalories, exerciseMinutes, walkingDistance] =
      await Promise.all([
        this.getStepCount(date),
        this.getHeartRate(date),
        this.getSleepDetails(date),
        this.getActiveCalories(date),
        this.getExerciseMinutes(date),
        this.getWalkingDistance(date),
      ]);

    return {
      date,
      steps,
      heartRate,
      sleepDetails,
      activeCalories,
      exerciseMinutes,
      walkingDistanceMeters: walkingDistance,
      source: 'healthkit',
    };
  }

  /**
   * Get sleep duration (legacy method for backward compatibility).
   */
  async getSleepDuration(date: string): Promise<number> {
    const details = await this.getSleepDetails(date);
    return details?.totalMinutes ?? 0;
  }

  /**
   * Get detailed sleep data with stages.
   */
  async getSleepDetails(date: string): Promise<SleepDetails | null> {
    if (!this.canQuery()) return null;

    try {
      const { startTime, endTime } = this.parseDateRange(date);

      // For sleep, we look at the night before (6 PM previous day to noon today)
      const sleepStart = new Date(startTime);
      sleepStart.setHours(-6, 0, 0, 0); // 6 PM previous day
      const sleepEnd = new Date(startTime);
      sleepEnd.setHours(14, 0, 0, 0); // 2 PM today

      const options = {
        startDate: sleepStart.toISOString(),
        endDate: sleepEnd.toISOString(),
      };

      return new Promise((resolve) => {
        AppleHealthKit.getSleepSamples(options, (err: any, results: any[]) => {
          if (err || !results || results.length === 0) {
            resolve(null);
            return;
          }

          let totalMinutes = 0;
          let deepMinutes = 0;
          let remMinutes = 0;
          let coreMinutes = 0;
          let lightMinutes = 0;
          let inBedMinutes = 0;
          let awakeMinutes = 0;
          const stages: SleepDetails['stages'] = [];

          for (const sample of results) {
            const start = new Date(sample.startDate).getTime();
            const end = new Date(sample.endDate).getTime();
            const durationMinutes = Math.round((end - start) / 60000);

            const value = (sample.value || '').toUpperCase();

            stages.push({
              type: value,
              startTime: start,
              endTime: end,
              durationMinutes,
            });

            switch (value) {
              case 'INBED':
                inBedMinutes += durationMinutes;
                break;
              case 'ASLEEP':
              case 'CORE':
                coreMinutes += durationMinutes;
                totalMinutes += durationMinutes;
                break;
              case 'DEEP':
                deepMinutes += durationMinutes;
                totalMinutes += durationMinutes;
                break;
              case 'REM':
                remMinutes += durationMinutes;
                totalMinutes += durationMinutes;
                break;
              case 'AWAKE':
                awakeMinutes += durationMinutes;
                break;
              default:
                // Unknown stage — count as sleep
                totalMinutes += durationMinutes;
                break;
            }
          }

          // If only INBED/ASLEEP (no stages), total = ASLEEP time
          if (totalMinutes === 0 && inBedMinutes > 0) {
            totalMinutes = inBedMinutes;
          }

          // lightMinutes = core (non-deep, non-REM sleep)
          lightMinutes = coreMinutes;

          resolve({
            totalMinutes,
            deepMinutes,
            remMinutes,
            coreMinutes,
            lightMinutes,
            inBedMinutes,
            awakeMinutes,
            stages,
            source: 'healthkit',
          });
        });
      });
    } catch (error) {
      console.error('[HealthKit] Sleep error:', error);
      return null;
    }
  }

  /**
   * Get daily step count.
   */
  async getStepCount(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTime, endTime } = this.parseDateRange(date);

      const options = {
        startDate: new Date(startTime).toISOString(),
        endDate: new Date(endTime).toISOString(),
      };

      return new Promise((resolve) => {
        AppleHealthKit.getDailyStepCountSamples(options, (err: any, results: any[]) => {
          if (err || !results || results.length === 0) {
            resolve(0);
            return;
          }

          const total = results.reduce((sum: number, r: any) => sum + (r.value || 0), 0);
          resolve(Math.round(total));
        });
      });
    } catch (error) {
      console.error('[HealthKit] Steps error:', error);
      return 0;
    }
  }

  /**
   * Get heart rate statistics (avg, min, max) for the day.
   */
  async getHeartRate(date: string): Promise<{ avg: number; min: number; max: number } | null> {
    if (!this.canQuery()) return null;

    try {
      const { startTime, endTime } = this.parseDateRange(date);

      const options = {
        startDate: new Date(startTime).toISOString(),
        endDate: new Date(endTime).toISOString(),
      };

      return new Promise((resolve) => {
        AppleHealthKit.getHeartRateSamples(options, (err: any, results: any[]) => {
          if (err || !results || results.length === 0) {
            resolve(null);
            return;
          }

          const values = results.map((r: any) => r.value).filter((v: number) => v > 0);
          if (values.length === 0) {
            resolve(null);
            return;
          }

          const avg = Math.round(values.reduce((s: number, v: number) => s + v, 0) / values.length);
          const min = Math.round(Math.min(...values));
          const max = Math.round(Math.max(...values));

          resolve({ avg, min, max });
        });
      });
    } catch (error) {
      console.error('[HealthKit] HeartRate error:', error);
      return null;
    }
  }

  /**
   * Get active calories burned.
   */
  async getActiveCalories(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTime, endTime } = this.parseDateRange(date);

      const options = {
        startDate: new Date(startTime).toISOString(),
        endDate: new Date(endTime).toISOString(),
      };

      return new Promise((resolve) => {
        AppleHealthKit.getActiveEnergyBurned(options, (err: any, results: any[]) => {
          if (err || !results || results.length === 0) {
            resolve(0);
            return;
          }

          const total = results.reduce((sum: number, r: any) => sum + (r.value || 0), 0);
          resolve(Math.round(total));
        });
      });
    } catch (error) {
      console.error('[HealthKit] Calories error:', error);
      return 0;
    }
  }

  /**
   * Get Apple Exercise Time (minutes).
   */
  async getExerciseMinutes(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTime, endTime } = this.parseDateRange(date);

      const options = {
        startDate: new Date(startTime).toISOString(),
        endDate: new Date(endTime).toISOString(),
      };

      return new Promise((resolve) => {
        AppleHealthKit.getAppleExerciseTime(options, (err: any, results: any[]) => {
          if (err || !results || results.length === 0) {
            resolve(0);
            return;
          }

          const total = results.reduce((sum: number, r: any) => sum + (r.value || 0), 0);
          resolve(Math.round(total));
        });
      });
    } catch (error) {
      console.error('[HealthKit] Exercise error:', error);
      return 0;
    }
  }

  /**
   * Get walking + running distance in meters.
   */
  async getWalkingDistance(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTime, endTime } = this.parseDateRange(date);

      const options = {
        startDate: new Date(startTime).toISOString(),
        endDate: new Date(endTime).toISOString(),
      };

      return new Promise((resolve) => {
        AppleHealthKit.getDistanceWalkingRunning(
          { ...options, unit: 'meter' },
          (err: any, results: any[]) => {
            if (err || !results || results.length === 0) {
              resolve(0);
              return;
            }

            const total = results.reduce((sum: number, r: any) => sum + (r.value || 0), 0);
            resolve(Math.round(total));
          }
        );
      });
    } catch (error) {
      console.error('[HealthKit] Distance error:', error);
      return 0;
    }
  }

  // ==================== PRIVATE METHODS ====================

  private canQuery(): boolean {
    return Platform.OS === 'ios' && !!AppleHealthKit && this.hasPermission;
  }

  private async requestPermissions(): Promise<void> {
    if (!AppleHealthKit) return;

    try {
      const permissions = {
        permissions: {
          read: [
            'SleepAnalysis',
            'StepCount',
            'HeartRate',
            'ActiveEnergyBurned',
            'AppleExerciseTime',
            'DistanceWalkingRunning',
            'OxygenSaturation',
            'RestingHeartRate',
          ],
          write: [],
        },
      };

      return new Promise((resolve) => {
        AppleHealthKit.initHealthKit(permissions, (err: any) => {
          if (err) {
            console.log('[HealthKit] Permission denied:', err);
            this.hasPermission = false;
          } else {
            console.log('[HealthKit] Permissions granted');
            this.hasPermission = true;
          }
          resolve();
        });
      });
    } catch (error) {
      console.error('[HealthKit] Permission error:', error);
      this.hasPermission = false;
    }
  }

  private parseDateRange(dateString: string): { startTime: number; endTime: number } {
    const year = parseInt(dateString.substring(0, 4));
    const month = parseInt(dateString.substring(4, 6)) - 1;
    const day = parseInt(dateString.substring(6, 8));

    const startTime = new Date(year, month, day, 0, 0, 0).getTime();
    const endTime = new Date(year, month, day, 23, 59, 59).getTime();

    return { startTime, endTime };
  }

  private emptySnapshot(date: string): HealthSnapshot {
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

export default ImprovedHealthKitService.getInstance();
export { ImprovedHealthKitService };
