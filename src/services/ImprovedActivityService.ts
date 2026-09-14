/**
 * @deprecated USE ContinuousTrackingService INSTEAD.
 * This service is superseded by ContinuousTrackingService which persists to SQLite.
 *
 * IMPROVED ACTIVITY SERVICE
 * Better activity detection with research-based thresholds
 * Uses react-native-sensors for accelerometer/gyroscope
 * Improved classification for bike/foot/running/still/walking
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { accelerometer, gyroscope, setUpdateIntervalForType, SensorTypes } from 'react-native-sensors';
import BackgroundTimer from 'react-native-background-timer';

interface ActivityData {
  timestamp: number;
  activity: string;
  confidence: number;
  duration: number;
}

interface DailyActivitySummary {
  date: string;
  act_on_bike_ep_0: number;
  act_on_foot_ep_0: number;
  act_running_ep_0: number;
  act_still_ep_0: number;
  act_walking_ep_0: number;
  stepCount: number;
}

interface CurrentActivitySnapshot {
  activity: string;
  confidence: number;
  stepCount: number;
  timestamp: number;
}

interface SensorReading {
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

class ImprovedActivityService {
  private static instance: ImprovedActivityService;
  private isInitialized = false;
  private activityBuffer: ActivityData[] = [];
  private currentActivity: string = 'still';
  private activityStartTime: number = Date.now();

  private accelerometerSubscription: any = null;
  private gyroscopeSubscription: any = null;

  // Mutex lock for AsyncStorage writes to prevent race conditions
  private saveMutex: Promise<void> = Promise.resolve();

  private readonly ACTIVITY_TYPES = {
    STILL: 'still',
    ON_FOOT: 'on_foot',
    WALKING: 'walking',
    RUNNING: 'running',
    ON_BICYCLE: 'on_bicycle',
  };

  // Research-based thresholds (improved from old arbitrary values)
  private readonly THRESHOLDS = {
    STILL_MAX: 0.5,        // m/s� - very low movement
    WALKING_MIN: 0.5,      // m/s� - minimum for walking
    WALKING_MAX: 3.0,      // m/s� - maximum for walking
    RUNNING_MIN: 3.0,      // m/s� - minimum for running
    BICYCLE_GYRO_MIN: 0.5, // rad/s - rotation indicating cycling
    BICYCLE_SPEED: 2.5,    // m/s� - smooth acceleration for bike
  };

  private accelerationHistory: number[] = [];
  private gyroscopeHistory: number[] = [];
  private readonly HISTORY_SIZE = 20; // 20 readings for smoother average

  // Step counter via peak detection
  private stepCount: number = 0;
  private lastPeakTime: number = 0;
  private lastAccelMagnitude: number = 9.8;
  private isRising: boolean = false;
  private readonly STEP_PEAK_THRESHOLD = 10.5; // Magnitude threshold for step peak
  private readonly STEP_MIN_INTERVAL = 250; // Minimum 250ms between steps

  private constructor() { }

  static getInstance(): ImprovedActivityService {
    if (!ImprovedActivityService.instance) {
      ImprovedActivityService.instance = new ImprovedActivityService();
    }
    return ImprovedActivityService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('<� ImprovedActivityService already initialized');
      return;
    }

    try {
      console.log('\n<� PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log('<� INITIALIZING IMPROVED ACTIVITY SERVICE');
      console.log('<� PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');

      // Load persisted activity buffer, state, and step count
      await this.loadActivityBuffer();
      await this.loadActivityState();
      await this.loadStepCount();

      await this.startSensorMonitoring();

      // Start periodic save timer (every 5 minutes)
      BackgroundTimer.setInterval(() => {
        this.saveCurrentActivity();
      }, 5 * 60 * 1000);

      this.isInitialized = true;
      console.log(' ImprovedActivityService initialized\n');
    } catch (error) {
      console.error('L ImprovedActivityService initialization failed:', error);
      throw error;
    }
  }

  async getDailyActivitySummary(dateString: string): Promise<DailyActivitySummary | null> {
    console.log(`\n<� PPP COLLECTING ACTIVITY FEATURES (1-5) FOR ${dateString} PPP`);

    try {
      // First try to get from daily events (most accurate)
      const dailyKey = `activity_events_${dateString}`;
      const dailyEventsStr = await AsyncStorage.getItem(dailyKey);

      if (dailyEventsStr) {
        const dailyEvents = JSON.parse(dailyEventsStr) as ActivityData[];
        const summary = this.computeSummary(dateString, dailyEvents);

        console.log(`    Activity Features Collected (from ${dailyEvents.length} events):`);
        console.log(`      [1] act_on_bike_ep_0: ${summary.act_on_bike_ep_0} min`);
        console.log(`      [2] act_on_foot_ep_0: ${summary.act_on_foot_ep_0} min`);
        console.log(`      [3] act_running_ep_0: ${summary.act_running_ep_0} min`);
        console.log(`      [4] act_still_ep_0: ${summary.act_still_ep_0} min`);
        console.log(`      [5] act_walking_ep_0: ${summary.act_walking_ep_0} min`);

        // Cache the summary (with mutex lock)
        const summaryKey = `activity_summary_${dateString}`;
        await this.saveWithLock(summaryKey, summary);

        return summary;
      }

      // Fallback: try cached summary
      const key = `activity_summary_${dateString}`;
      const saved = await AsyncStorage.getItem(key);

      if (saved) {
        const summary = JSON.parse(saved) as DailyActivitySummary;
        console.log(`    Activity Features Collected:`);
        console.log(`      [1] act_on_bike_ep_0: ${summary.act_on_bike_ep_0} min`);
        console.log(`      [2] act_on_foot_ep_0: ${summary.act_on_foot_ep_0} min`);
        console.log(`      [3] act_running_ep_0: ${summary.act_running_ep_0} min`);
        console.log(`      [4] act_still_ep_0: ${summary.act_still_ep_0} min`);
        console.log(`      [5] act_walking_ep_0: ${summary.act_walking_ep_0} min`);
        return summary;
      }

      // If no saved data, compute from activity buffer
      const { startTime, endTime } = this.parseDateRange(dateString);
      const dayActivities = this.activityBuffer.filter(
        a => a.timestamp >= startTime && a.timestamp <= endTime
      );

      if (dayActivities.length === 0) {
        console.log('   �  No activity data for this date');
        return null;
      }

      const summary = this.computeSummary(dateString, dayActivities);
      await this.saveWithLock(key, summary);

      console.log(`    Activity Features Collected:`);
      console.log(`      [1] act_on_bike_ep_0: ${summary.act_on_bike_ep_0} min`);
      console.log(`      [2] act_on_foot_ep_0: ${summary.act_on_foot_ep_0} min`);
      console.log(`      [3] act_running_ep_0: ${summary.act_running_ep_0} min`);
      console.log(`      [4] act_still_ep_0: ${summary.act_still_ep_0} min`);
      console.log(`      [5] act_walking_ep_0: ${summary.act_walking_ep_0} min`);

      return summary;
    } catch (error) {
      console.error('L Error getting daily activity summary:', error);
      return null;
    }
  }

  // ==================== PRIVATE METHODS ====================

  private async startSensorMonitoring(): Promise<void> {
    console.log('   =, Starting sensor monitoring...');

    setUpdateIntervalForType(SensorTypes.accelerometer, 100);
    setUpdateIntervalForType(SensorTypes.gyroscope, 200);

    this.accelerometerSubscription = accelerometer.subscribe(
      (data: SensorReading) => {
        this.processAccelerometerData(data);
      },
      (error) => {
        console.error('L Accelerometer error:', error);
      }
    );

    this.gyroscopeSubscription = gyroscope.subscribe(
      (data: SensorReading) => {
        this.processGyroscopeData(data);
      },
      (error) => {
        console.warn('�  Gyroscope error:', error);
      }
    );

    console.log('    Sensor monitoring started');
  }

  private processAccelerometerData(data: SensorReading): void {
    const magnitude = Math.sqrt(data.x * data.x + data.y * data.y + data.z * data.z);

    // Step detection via peak detection
    this.detectStep(magnitude);

    this.accelerationHistory.push(magnitude);
    if (this.accelerationHistory.length > this.HISTORY_SIZE) {
      this.accelerationHistory.shift();
    }

    if (this.accelerationHistory.length >= this.HISTORY_SIZE) {
      const smoothedMagnitude = this.accelerationHistory.reduce((sum, val) => sum + val, 0) / this.accelerationHistory.length;
      const detectedActivity = this.classifyActivity(smoothedMagnitude);

      if (detectedActivity !== this.currentActivity) {
        this.handleActivityChange(detectedActivity);
      }
    }
  }

  private detectStep(magnitude: number): void {
    const now = Date.now();
    // Detect rising then falling through threshold = one step
    if (magnitude > this.lastAccelMagnitude) {
      this.isRising = true;
    } else if (this.isRising && magnitude < this.lastAccelMagnitude) {
      // We passed a peak
      if (this.lastAccelMagnitude >= this.STEP_PEAK_THRESHOLD &&
        (now - this.lastPeakTime) > this.STEP_MIN_INTERVAL) {
        this.stepCount++;
        this.lastPeakTime = now;

        // Persist step count every 50 steps
        if (this.stepCount % 50 === 0) {
          this.saveStepCount();
        }
      }
      this.isRising = false;
    }
    this.lastAccelMagnitude = magnitude;
  }

  private async saveStepCount(): Promise<void> {
    try {
      const today = this.formatDate(new Date());
      const key = `step_count_${today}`;
      const existingStr = await AsyncStorage.getItem(key);
      const existing = existingStr ? parseInt(existingStr, 10) : 0;
      // Keep the higher value (in case of restart)
      const totalSteps = Math.max(existing, this.stepCount);
      await AsyncStorage.setItem(key, totalSteps.toString());
    } catch (error) {
      console.warn('[Activity] Step count save error:', error);
    }
  }

  private processGyroscopeData(data: SensorReading): void {
    const magnitude = Math.sqrt(data.x * data.x + data.y * data.y + data.z * data.z);

    this.gyroscopeHistory.push(magnitude);
    if (this.gyroscopeHistory.length > this.HISTORY_SIZE) {
      this.gyroscopeHistory.shift();
    }
  }

  private classifyActivity(smoothedMagnitude: number): string {
    // Remove gravity to get dynamic acceleration
    const dynamicAcceleration = Math.abs(smoothedMagnitude - 9.8);

    // Get average rotation
    const avgRotation = this.gyroscopeHistory.length > 0
      ? this.gyroscopeHistory.reduce((sum, val) => sum + val, 0) / this.gyroscopeHistory.length
      : 0;

    // Improved classification
    if (dynamicAcceleration <= this.THRESHOLDS.STILL_MAX) {
      return this.ACTIVITY_TYPES.STILL;
    }

    // Check for biking (moderate acceleration + rotation)
    if (avgRotation > this.THRESHOLDS.BICYCLE_GYRO_MIN &&
      dynamicAcceleration >= this.THRESHOLDS.BICYCLE_SPEED) {
      return this.ACTIVITY_TYPES.ON_BICYCLE;
    }

    // Walking vs Running
    if (dynamicAcceleration >= this.THRESHOLDS.RUNNING_MIN) {
      return this.ACTIVITY_TYPES.RUNNING;
    } else if (dynamicAcceleration >= this.THRESHOLDS.WALKING_MIN) {
      return this.ACTIVITY_TYPES.WALKING;
    } else {
      return this.ACTIVITY_TYPES.ON_FOOT;
    }
  }

  private async handleActivityChange(newActivity: string): Promise<void> {
    const now = Date.now();
    const duration = now - this.activityStartTime;

    // Save previous activity
    if (duration > 5000) { // Only save if > 5 seconds
      const activityData = {
        timestamp: this.activityStartTime,
        activity: this.currentActivity,
        confidence: 0.8,
        duration,
      };

      this.activityBuffer.push(activityData);

      // Keep only last 7 days
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
      this.activityBuffer = this.activityBuffer.filter(a => a.timestamp > sevenDaysAgo);

      // Persist to AsyncStorage immediately (with await to prevent data loss)
      await this.saveActivityEvent(activityData);

      console.log(`🏃 Activity saved: ${this.currentActivity} for ${(duration / 60000).toFixed(1)} min`);
    }

    this.currentActivity = newActivity;
    this.activityStartTime = now;
  }

  private computeSummary(dateString: string, activities: ActivityData[]): DailyActivitySummary {
    const summary: DailyActivitySummary = {
      date: dateString,
      act_on_bike_ep_0: 0,
      act_on_foot_ep_0: 0,
      act_running_ep_0: 0,
      act_still_ep_0: 0,
      act_walking_ep_0: 0,
      stepCount: 0,
    };

    for (const activity of activities) {
      const durationMinutes = Math.round(activity.duration / 60000);

      switch (activity.activity) {
        case this.ACTIVITY_TYPES.ON_BICYCLE:
          summary.act_on_bike_ep_0 += durationMinutes;
          break;
        case this.ACTIVITY_TYPES.ON_FOOT:
          summary.act_on_foot_ep_0 += durationMinutes;
          break;
        case this.ACTIVITY_TYPES.RUNNING:
          summary.act_running_ep_0 += durationMinutes;
          summary.act_on_foot_ep_0 += durationMinutes; // Running is also on foot
          break;
        case this.ACTIVITY_TYPES.STILL:
          summary.act_still_ep_0 += durationMinutes;
          break;
        case this.ACTIVITY_TYPES.WALKING:
          summary.act_walking_ep_0 += durationMinutes;
          summary.act_on_foot_ep_0 += durationMinutes; // Walking is also on foot
          break;
      }
    }

    return summary;
  }

  private parseDateRange(dateString: string): { startTime: number; endTime: number } {
    const year = parseInt(dateString.substring(0, 4));
    const month = parseInt(dateString.substring(4, 6)) - 1;
    const day = parseInt(dateString.substring(6, 8));

    const startTime = new Date(year, month, day, 0, 0, 0).getTime();
    const endTime = new Date(year, month, day, 23, 59, 59).getTime();

    return { startTime, endTime };
  }

  // ==================== PERSISTENCE METHODS ====================

  /**
   * Load activity buffer from AsyncStorage on initialization
   */
  private async loadActivityBuffer(): Promise<void> {
    try {
      const saved = await AsyncStorage.getItem('activity_buffer');
      if (saved) {
        this.activityBuffer = JSON.parse(saved);
        console.log(`📂 Loaded ${this.activityBuffer.length} activity events from storage`);

        // Clean old data (keep last 7 days)
        const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
        this.activityBuffer = this.activityBuffer.filter(a => a.timestamp > sevenDaysAgo);
      }
    } catch (error) {
      console.error('❌ Error loading activity buffer:', error);
    }
  }

  /**
   * Load current activity state from AsyncStorage
   */
  private async loadActivityState(): Promise<void> {
    try {
      const saved = await AsyncStorage.getItem('activity_current_state');
      if (saved) {
        const state = JSON.parse(saved);
        this.currentActivity = state.activity;
        this.activityStartTime = state.startTime;
        console.log(`📂 Restored activity state: ${this.currentActivity} since ${new Date(this.activityStartTime).toLocaleTimeString()}`);
      }
    } catch (error) {
      console.error('❌ Error loading activity state:', error);
    }
  }

  /**
   * Load today's step count from storage
   */
  private async loadStepCount(): Promise<void> {
    try {
      const today = this.formatDate(new Date());
      const key = `step_count_${today}`;
      const saved = await AsyncStorage.getItem(key);
      if (saved) {
        this.stepCount = parseInt(saved, 10);
        console.log(`[Activity] Restored step count: ${this.stepCount}`);
      }
    } catch (error) {
      console.warn('[Activity] Error loading step count:', error);
    }
  }

  /**
   * Save a single activity event to AsyncStorage
   */
  private async saveActivityEvent(activityData: ActivityData): Promise<void> {
    try {
      // Save to activity buffer (with mutex lock)
      await this.saveWithLock('activity_buffer', this.activityBuffer);

      // Also append to daily events for today (with mutex lock)
      const today = this.formatDate(new Date());
      const dailyKey = `activity_events_${today}`;
      const existingStr = await AsyncStorage.getItem(dailyKey);
      const existing = existingStr ? JSON.parse(existingStr) : [];
      existing.push(activityData);
      await this.saveWithLock(dailyKey, existing);
    } catch (error) {
      console.error('❌ Error saving activity event:', error);
    }
  }

  /**
   * Save current ongoing activity state (called periodically)
   */
  private async saveCurrentActivity(): Promise<void> {
    try {
      const now = Date.now();
      const duration = now - this.activityStartTime;

      // If current activity has been going for more than 1 minute, save it
      if (duration > 60000) {
        const activityData = {
          timestamp: this.activityStartTime,
          activity: this.currentActivity,
          confidence: 0.8,
          duration,
        };

        // Add to buffer
        this.activityBuffer.push(activityData);

        // Keep only last 7 days
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
        this.activityBuffer = this.activityBuffer.filter(a => a.timestamp > sevenDaysAgo);

        // Save to storage
        await this.saveActivityEvent(activityData);

        console.log(`💾 Periodic save: ${this.currentActivity} for ${(duration / 60000).toFixed(1)} min`);

        // Reset start time for next segment
        this.activityStartTime = now;
      }

      // Save current state (with mutex lock)
      const state = {
        activity: this.currentActivity,
        startTime: this.activityStartTime,
      };
      await this.saveWithLock('activity_current_state', state);
    } catch (error) {
      console.error('❌ Error saving current activity:', error);
    }
  }

  /**
   * Save to AsyncStorage with mutex lock to prevent race conditions
   * Ensures sequential writes even if multiple saves are triggered simultaneously
   */
  private async saveWithLock(key: string, data: any): Promise<void> {
    this.saveMutex = this.saveMutex.then(async () => {
      await AsyncStorage.setItem(key, JSON.stringify(data));
    }).catch(err => {
      console.warn('[ActivityService] saveWithLock error:', err);
    });
    await this.saveMutex;
  }

  /**
   * Format date to YYYYMMDD
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  /**
   * Get current activity snapshot for background collection.
   */
  async getCurrentActivity(): Promise<CurrentActivitySnapshot> {
    return {
      activity: this.currentActivity,
      confidence: 0.8,
      stepCount: this.stepCount,
      timestamp: Date.now(),
    };
  }

  /**
   * Get today's step count (from sensor peak detection).
   */
  async getStepCount(): Promise<number> {
    const today = this.formatDate(new Date());
    const key = `step_count_${today}`;
    try {
      const saved = await AsyncStorage.getItem(key);
      return saved ? Math.max(parseInt(saved, 10), this.stepCount) : this.stepCount;
    } catch {
      return this.stepCount;
    }
  }

  async cleanup(): Promise<void> {
    // Save current activity and step count before cleanup
    await this.saveCurrentActivity();
    await this.saveStepCount();

    if (this.accelerometerSubscription) {
      this.accelerometerSubscription.unsubscribe();
    }
    if (this.gyroscopeSubscription) {
      this.gyroscopeSubscription.unsubscribe();
    }
  }
}

export default ImprovedActivityService.getInstance();
export { ImprovedActivityService };
export type { DailyActivitySummary, CurrentActivitySnapshot };
