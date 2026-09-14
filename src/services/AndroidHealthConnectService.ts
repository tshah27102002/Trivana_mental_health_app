/**
 * ANDROID HEALTH CONNECT SERVICE
 * Uses react-native-health-connect v3.4.0 promise-based API.
 * Reads: Steps, SleepSession, HeartRate, ExerciseSession, ActiveCaloriesBurned, Distance.
 */

import { Platform } from 'react-native';
import { SleepDetails, HealthSnapshot } from './ImprovedHealthKitService';

let HealthConnect: any = null;
try {
  if (Platform.OS === 'android') {
    HealthConnect = require('react-native-health-connect');
  }
} catch (error) {
  console.warn('[HealthConnect] react-native-health-connect not available:', error);
}

class AndroidHealthConnectService {
  private static instance: AndroidHealthConnectService;
  private isInitialized = false;
  private hasPermission = false;

  private constructor() {}

  static getInstance(): AndroidHealthConnectService {
    if (!AndroidHealthConnectService.instance) {
      AndroidHealthConnectService.instance = new AndroidHealthConnectService();
    }
    return AndroidHealthConnectService.instance;
  }

  async initialize(): Promise<boolean> {
    if (Platform.OS !== 'android' || !HealthConnect) {
      console.log('[HealthConnect] Not available');
      return false;
    }

    if (this.isInitialized) return this.hasPermission;

    try {
      console.log('[HealthConnect] Initializing...');
      const ok = await HealthConnect.initialize();
      if (!ok) {
        console.log('[HealthConnect] Health Connect not available on device');
        this.isInitialized = true;
        return false;
      }

      const granted = await HealthConnect.requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'SleepSession' },
        { accessType: 'read', recordType: 'HeartRate' },
        { accessType: 'read', recordType: 'ExerciseSession' },
        { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
        { accessType: 'read', recordType: 'Distance' },
      ]);

      this.hasPermission = Array.isArray(granted) && granted.length > 0;
      this.isInitialized = true;
      if (this.hasPermission) {
        console.log(`[HealthConnect] Initialized with ${granted.length} permissions`);
      } else {
        console.warn('[HealthConnect] Initialized but no permissions granted');
      }
      return true;
    } catch (error) {
      console.error('[HealthConnect] Init error:', error);
      this.isInitialized = true;
      return false;
    }
  }

  /**
   * Primary sleep signal for ML when Health Connect has SleepSession data.
   * Uses actual asleep minutes from stages; bed/wake hours from session window.
   */
  async getSleepWindowForMl(date: string): Promise<{
    sleep_duration: number;
    sleep_start: number;
    sleep_end: number;
  } | null> {
    if (Platform.OS !== 'android' || !HealthConnect) {
      return null;
    }
    await this.initialize();
    if (!this.canQuery()) {
      return null;
    }

    const details = await this.getSleepDetails(date);
    if (!details || details.totalMinutes < 20) {
      return null;
    }

    if (details.windowStartMs == null || details.windowEndMs == null) {
      return null;
    }

    const sleep_start = new Date(details.windowStartMs).getHours();
    const sleep_end = new Date(details.windowEndMs).getHours();

    return {
      sleep_duration: Math.round(details.totalMinutes),
      sleep_start,
      sleep_end,
    };
  }

  async collectAll(date: string): Promise<HealthSnapshot> {
    if (!this.hasPermission || !HealthConnect) {
      return this.emptySnapshot(date);
    }

    const [steps, heartRate, sleepDetails, activeCalories, exerciseMinutes, distance] =
      await Promise.all([
        this.getStepCount(date),
        this.getHeartRate(date),
        this.getSleepDetails(date),
        this.getActiveCalories(date),
        this.getExerciseMinutes(date),
        this.getDistance(date),
      ]);

    return {
      date,
      steps,
      heartRate,
      sleepDetails,
      activeCalories,
      exerciseMinutes,
      walkingDistanceMeters: distance,
      source: 'health_connect',
    };
  }

  async getSleepDetails(date: string): Promise<SleepDetails | null> {
    if (!this.canQuery()) return null;

    try {
      const { startTimeISO, endTimeISO } = this.getDateRange(date, true);

      const { records } = await HealthConnect.readRecords('SleepSession', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startTimeISO,
          endTime: endTimeISO,
        },
      });

      if (!records || records.length === 0) return null;

      let windowStartMs: number | null = null;
      let windowEndMs: number | null = null;

      let totalMinutes = 0;
      let deepMinutes = 0;
      let remMinutes = 0;
      let lightMinutes = 0;
      let inBedMinutes = 0;
      let awakeMinutes = 0;
      const stages: SleepDetails['stages'] = [];

      for (const record of records) {
        const sessionStart = new Date(record.startTime).getTime();
        const sessionEnd = new Date(record.endTime).getTime();
        if (windowStartMs === null || sessionStart < windowStartMs) {
          windowStartMs = sessionStart;
        }
        if (windowEndMs === null || sessionEnd > windowEndMs) {
          windowEndMs = sessionEnd;
        }
        const sessionDuration = Math.round((sessionEnd - sessionStart) / 60000);
        inBedMinutes += sessionDuration;

        if (record.stages && Array.isArray(record.stages)) {
          for (const stage of record.stages) {
            const stageStart = new Date(stage.startTime).getTime();
            const stageEnd = new Date(stage.endTime).getTime();
            const durationMinutes = Math.round((stageEnd - stageStart) / 60000);

            // Health Connect stage types:
            // 1=awake, 2=sleeping, 3=out_of_bed, 4=light, 5=deep, 6=rem
            let type = 'UNKNOWN';
            switch (stage.stage) {
              case 1: type = 'AWAKE'; awakeMinutes += durationMinutes; break;
              case 2: type = 'ASLEEP'; totalMinutes += durationMinutes; break;
              case 3: type = 'OUT_OF_BED'; break;
              case 4: type = 'LIGHT'; lightMinutes += durationMinutes; totalMinutes += durationMinutes; break;
              case 5: type = 'DEEP'; deepMinutes += durationMinutes; totalMinutes += durationMinutes; break;
              case 6: type = 'REM'; remMinutes += durationMinutes; totalMinutes += durationMinutes; break;
              default: totalMinutes += durationMinutes; break;
            }

            stages.push({ type, startTime: stageStart, endTime: stageEnd, durationMinutes });
          }
        } else {
          // No stage breakdown — count full session as sleep
          totalMinutes += sessionDuration;
        }
      }

      return {
        totalMinutes,
        deepMinutes,
        remMinutes,
        coreMinutes: 0,
        lightMinutes,
        inBedMinutes,
        awakeMinutes,
        stages,
        source: 'health_connect',
        windowStartMs: windowStartMs ?? undefined,
        windowEndMs: windowEndMs ?? undefined,
      };
    } catch (error) {
      console.error('[HealthConnect] Sleep error:', error);
      return null;
    }
  }

  async getStepCount(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTimeISO, endTimeISO } = this.getDateRange(date);

      const { records } = await HealthConnect.readRecords('Steps', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startTimeISO,
          endTime: endTimeISO,
        },
      });

      if (!records) return 0;
      return records.reduce((sum: number, r: any) => sum + (r.count || 0), 0);
    } catch (error) {
      console.error('[HealthConnect] Steps error:', error);
      return 0;
    }
  }

  async getHeartRate(date: string): Promise<{ avg: number; min: number; max: number } | null> {
    if (!this.canQuery()) return null;

    try {
      const { startTimeISO, endTimeISO } = this.getDateRange(date);

      const { records } = await HealthConnect.readRecords('HeartRate', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startTimeISO,
          endTime: endTimeISO,
        },
      });

      if (!records || records.length === 0) return null;

      const allBpm: number[] = [];
      for (const record of records) {
        if (record.samples && Array.isArray(record.samples)) {
          for (const sample of record.samples) {
            if (sample.beatsPerMinute > 0) {
              allBpm.push(sample.beatsPerMinute);
            }
          }
        }
      }

      if (allBpm.length === 0) return null;

      return {
        avg: Math.round(allBpm.reduce((s, v) => s + v, 0) / allBpm.length),
        min: Math.round(Math.min(...allBpm)),
        max: Math.round(Math.max(...allBpm)),
      };
    } catch (error) {
      console.error('[HealthConnect] HeartRate error:', error);
      return null;
    }
  }

  async getActiveCalories(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTimeISO, endTimeISO } = this.getDateRange(date);

      const { records } = await HealthConnect.readRecords('ActiveCaloriesBurned', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startTimeISO,
          endTime: endTimeISO,
        },
      });

      if (!records) return 0;
      return Math.round(records.reduce((sum: number, r: any) => {
        const cal = r.energy?.inKilocalories || 0;
        return sum + cal;
      }, 0));
    } catch (error) {
      console.error('[HealthConnect] Calories error:', error);
      return 0;
    }
  }

  async getExerciseMinutes(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTimeISO, endTimeISO } = this.getDateRange(date);

      const { records } = await HealthConnect.readRecords('ExerciseSession', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startTimeISO,
          endTime: endTimeISO,
        },
      });

      if (!records) return 0;

      let totalMinutes = 0;
      for (const record of records) {
        const start = new Date(record.startTime).getTime();
        const end = new Date(record.endTime).getTime();
        totalMinutes += Math.round((end - start) / 60000);
      }
      return totalMinutes;
    } catch (error) {
      console.error('[HealthConnect] Exercise error:', error);
      return 0;
    }
  }

  async getDistance(date: string): Promise<number> {
    if (!this.canQuery()) return 0;

    try {
      const { startTimeISO, endTimeISO } = this.getDateRange(date);

      const { records } = await HealthConnect.readRecords('Distance', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startTimeISO,
          endTime: endTimeISO,
        },
      });

      if (!records) return 0;
      return Math.round(records.reduce((sum: number, r: any) => {
        const meters = r.distance?.inMeters || 0;
        return sum + meters;
      }, 0));
    } catch (error) {
      console.error('[HealthConnect] Distance error:', error);
      return 0;
    }
  }

  // ==================== PRIVATE ====================

  private canQuery(): boolean {
    return Platform.OS === 'android' && !!HealthConnect && this.hasPermission;
  }

  private getDateRange(dateString: string, forSleep = false): { startTimeISO: string; endTimeISO: string } {
    const year = parseInt(dateString.substring(0, 4));
    const month = parseInt(dateString.substring(4, 6)) - 1;
    const day = parseInt(dateString.substring(6, 8));

    if (forSleep) {
      // For sleep: 6 PM previous day to 2 PM today
      const start = new Date(year, month, day - 1, 18, 0, 0);
      const end = new Date(year, month, day, 14, 0, 0);
      return { startTimeISO: start.toISOString(), endTimeISO: end.toISOString() };
    }

    const start = new Date(year, month, day, 0, 0, 0);
    const end = new Date(year, month, day, 23, 59, 59);
    return { startTimeISO: start.toISOString(), endTimeISO: end.toISOString() };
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

export default AndroidHealthConnectService.getInstance();
export { AndroidHealthConnectService };
