/**
 * CONTINUOUS TRACKING SERVICE
 * True 24/7 data collection with persistent storage
 * Runs in background even when app is locked
 */

import { Platform, AppState, AppStateStatus, PermissionsAndroid } from 'react-native';
import BackgroundTimer from 'react-native-background-timer';
import { accelerometer, gyroscope, setUpdateIntervalForType, SensorTypes } from 'react-native-sensors';
import UnifiedDatabaseService from './UnifiedDatabaseService';

interface ActivityReading {
  timestamp: number;
  activity: 'still' | 'walking' | 'running' | 'biking' | 'on_foot';
  confidence: number;
  acceleration: number;
  gyroMagnitude: number;
}

interface DailyActivityData {
  date: string;
  userId: string;
  readings: ActivityReading[];
  summary: {
    walking_minutes: number;
    running_minutes: number;
    biking_minutes: number;
    still_minutes: number;
    on_foot_minutes: number;
  };
}

class ContinuousTrackingService {
  private static instance: ContinuousTrackingService;
  private isRunning = false;
  private userId: string | null = null;

  // Sensor subscriptions
  private accelerometerSubscription: any = null;
  private gyroscopeSubscription: any = null;

  // Background timers
  private saveTimerInterval: any = null;

  // App state listener
  private appStateListener: any = null;

  // Data buffers
  private activityBuffer: ActivityReading[] = [];
  private currentActivity: 'still' | 'walking' | 'running' | 'biking' | 'on_foot' = 'still';
  private lastConfidence: number = 0;
  private activityStartTime = Date.now();

  // Gravity constant to subtract from raw accelerometer magnitude
  private readonly GRAVITY = 9.81; // m/s²

  // Sensor thresholds (research-based, applied AFTER gravity removal)
  private readonly THRESHOLDS = {
    STILL_MAX: 0.5,        // m/s² - very low movement (after gravity removed)
    WALKING_MIN: 0.5,      // m/s² - minimum for walking
    WALKING_MAX: 3.0,      // m/s² - maximum for walking
    RUNNING_MIN: 3.0,      // m/s² - minimum for running
    BICYCLE_GYRO_MIN: 0.5, // rad/s - rotation for cycling
    BICYCLE_ACCEL: 2.5,    // m/s² - smooth for bike
  };

  // Sensor reading buffers for smoothing
  private accelerationHistory: number[] = [];
  private gyroscopeHistory: number[] = [];
  private readonly HISTORY_SIZE = 20;

  // Save intervals
  private readonly SAVE_INTERVAL = 5 * 60 * 1000; // 5 minutes
  private readonly AGGREGATE_INTERVAL = 1 * 60 * 1000; // 1 minute

  private constructor() {}

  static getInstance(): ContinuousTrackingService {
    if (!ContinuousTrackingService.instance) {
      ContinuousTrackingService.instance = new ContinuousTrackingService();
    }
    return ContinuousTrackingService.instance;
  }

  /**
   * Android 10+ (API 29+): accelerometer-based activity needs ACTIVITY_RECOGNITION on many OEMs.
   */
  private async ensureAndroidActivityRecognitionPermission(): Promise<void> {
    if (Platform.OS !== 'android') {
      return;
    }
    const ver = typeof Platform.Version === 'number' ? Platform.Version : 0;
    if (ver < 29) {
      return;
    }
    try {
      const perm = PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION;
      if (!perm) {
        return;
      }
      const result = await PermissionsAndroid.request(perm);
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        console.warn(
          '[ContinuousTracking] ACTIVITY_RECOGNITION denied — real-device activity minutes may stay at 0'
        );
      }
    } catch (e) {
      console.warn('[ContinuousTracking] ACTIVITY_RECOGNITION request error:', e);
    }
  }

  /**
   * Start continuous 24/7 tracking
   */
  async start(userId: string): Promise<void> {
    if (this.isRunning) {
      // If userId changed, update it (e.g., user logout/login)
      if (this.userId !== userId) {
        console.log('🔄 Continuous tracking: updating userId');
        this.userId = userId;
      }
      console.log('✅ Continuous tracking already running');
      return;
    }

    this.userId = userId;

    console.log('\n🔄 ═══════════════════════════════════════════════════════');
    console.log('🔄 STARTING CONTINUOUS 24/7 TRACKING');
    console.log('🔄 ═══════════════════════════════════════════════════════');
    console.log(`   User: ${userId}`);
    console.log(`   Platform: ${Platform.OS}`);
    console.log(`   Save interval: ${this.SAVE_INTERVAL / 1000 / 60} minutes`);

    try {
      await this.ensureAndroidActivityRecognitionPermission();

      // Start sensor monitoring
      await this.startSensorMonitoring();

      // Start background timers
      this.startBackgroundTimers();

      // Monitor app state changes
      this.setupAppStateListener();

      this.isRunning = true;
      console.log('✅ Continuous tracking started successfully\n');

    } catch (error) {
      console.error('❌ Failed to start continuous tracking:', error);
      throw error;
    }
  }

  /**
   * Stop continuous tracking
   */
  async stop(): Promise<void> {
    console.log('\n🛑 Stopping continuous tracking...');

    // Save any remaining data
    await this.saveCurrentData();

    // Stop sensors
    if (this.accelerometerSubscription) {
      this.accelerometerSubscription.unsubscribe();
      this.accelerometerSubscription = null;
    }

    if (this.gyroscopeSubscription) {
      this.gyroscopeSubscription.unsubscribe();
      this.gyroscopeSubscription = null;
    }

    // Stop timers
    if (this.saveTimerInterval) {
      BackgroundTimer.clearInterval(this.saveTimerInterval);
      this.saveTimerInterval = null;
    }

    // Remove app state listener
    if (this.appStateListener) {
      this.appStateListener.remove();
      this.appStateListener = null;
    }

    this.isRunning = false;
    console.log('✅ Continuous tracking stopped\n');
  }

  /**
   * Start sensor monitoring with error handling
   */
  private async startSensorMonitoring(): Promise<void> {
    console.log('📡 Starting sensor monitoring...');

    try {
      // Set update interval to 100ms (10 readings per second)
      setUpdateIntervalForType(SensorTypes.accelerometer, 100);
      setUpdateIntervalForType(SensorTypes.gyroscope, 100);

      // Subscribe to accelerometer with error handling
      this.accelerometerSubscription = accelerometer.subscribe(
        ({ x, y, z, timestamp }) => {
          try {
            const acceleration = Math.sqrt(x * x + y * y + z * z);
            this.processAccelerometerReading(acceleration, timestamp);
          } catch (error) {
            console.error('❌ Accelerometer processing error:', error);
          }
        },
        (error) => {
          console.error('❌ Accelerometer subscription error:', error);
          // Critical sensor failed — stop tracking gracefully instead of crashing
          this.isRunning = false;
          this.stop().catch(e => console.error('❌ Failed to stop after accelerometer error:', e));
        }
      );

      // Subscribe to gyroscope with error handling
      this.gyroscopeSubscription = gyroscope.subscribe(
        ({ x, y, z, timestamp }) => {
          try {
            const gyroMagnitude = Math.sqrt(x * x + y * y + z * z);
            this.processGyroscopeReading(gyroMagnitude, timestamp);
          } catch (error) {
            console.error('❌ Gyroscope processing error:', error);
          }
        },
        (error) => {
          console.warn('⚠️ Gyroscope subscription error:', error);
          // Gyroscope is optional for basic activity tracking
          console.warn('⚠️ Continuing without gyroscope - bike detection may be less accurate');
        }
      );

      console.log('✅ Sensors started');
    } catch (error) {
      console.error('❌ Failed to start sensor monitoring:', error);
      throw new Error('Sensor initialization failed');
    }
  }

  /**
   * Process accelerometer reading
   */
  private processAccelerometerReading(acceleration: number, timestamp: number): void {
    // Maintain exact size by removing before adding
    if (this.accelerationHistory.length >= this.HISTORY_SIZE) {
      this.accelerationHistory.shift();
    }
    this.accelerationHistory.push(acceleration);

    // Classify activity only when buffer is full
    if (this.accelerationHistory.length === this.HISTORY_SIZE) {
      this.classifyActivity();
    }
  }

  /**
   * Process gyroscope reading
   */
  private processGyroscopeReading(gyroMagnitude: number, timestamp: number): void {
    // Maintain exact size by removing before adding
    if (this.gyroscopeHistory.length >= this.HISTORY_SIZE) {
      this.gyroscopeHistory.shift();
    }
    this.gyroscopeHistory.push(gyroMagnitude);
  }

  /**
   * Classify current activity based on sensor data
   */
  private classifyActivity(): void {
    const rawAvgAccel = this.accelerationHistory.reduce((a, b) => a + b, 0) / this.accelerationHistory.length;
    // Remove gravity component: raw magnitude is ~9.81 at rest, so subtract it
    const avgAccel = Math.abs(rawAvgAccel - this.GRAVITY);
    // Guard against empty gyroscope history (gyroscope is optional, may fail to subscribe)
    const avgGyro = this.gyroscopeHistory.length > 0
      ? this.gyroscopeHistory.reduce((a, b) => a + b, 0) / this.gyroscopeHistory.length
      : 0;

    let newActivity: 'still' | 'walking' | 'running' | 'biking' | 'on_foot' = 'still';
    let confidence = 0;

    // Classify based on thresholds
    if (avgAccel < this.THRESHOLDS.STILL_MAX) {
      newActivity = 'still';
      confidence = 0.9;
    } else if (avgGyro > this.THRESHOLDS.BICYCLE_GYRO_MIN && avgAccel < this.THRESHOLDS.BICYCLE_ACCEL) {
      newActivity = 'biking';
      confidence = 0.75;
    } else if (avgAccel >= this.THRESHOLDS.RUNNING_MIN) {
      newActivity = 'running';
      confidence = 0.85;
    } else if (avgAccel >= this.THRESHOLDS.WALKING_MIN && avgAccel < this.THRESHOLDS.WALKING_MAX) {
      newActivity = 'walking';
      confidence = 0.8;
    }

    // If activity changed, save the previous activity duration
    if (newActivity !== this.currentActivity) {
      const duration = Date.now() - this.activityStartTime;

      // Add reading to buffer — use lastConfidence for the ENDED activity,
      // not the newly detected activity's confidence
      this.activityBuffer.push({
        timestamp: this.activityStartTime,
        activity: this.currentActivity,
        confidence: this.lastConfidence,
        acceleration: avgAccel,
        gyroMagnitude: avgGyro,
      });

      // Update current activity
      this.currentActivity = newActivity;
      this.lastConfidence = confidence;
      this.activityStartTime = Date.now();
    } else {
      // Same activity continues — keep updating confidence
      this.lastConfidence = confidence;
    }
  }

  /**
   * Start background timers for periodic saves
   */
  private startBackgroundTimers(): void {
    console.log('⏱️  Starting background timers...');

    // Save data every 5 minutes
    this.saveTimerInterval = BackgroundTimer.setInterval(() => {
      this.saveCurrentData();
    }, this.SAVE_INTERVAL);

    console.log('✅ Background timers started');
  }

  /**
   * Save current data to SQLite via UnifiedDatabaseService
   */
  private async saveCurrentData(): Promise<void> {
    if (this.activityBuffer.length === 0 || !this.userId) {
      return;
    }

    // Create backup before attempting save
    const bufferBackup = [...this.activityBuffer];

    try {
      // Save each activity reading to SQLite
      for (let i = 0; i < this.activityBuffer.length; i++) {
        const reading = this.activityBuffer[i];
        // Calculate duration to next reading or use default 60s
        const nextTimestamp = i < this.activityBuffer.length - 1
          ? this.activityBuffer[i + 1].timestamp
          : Date.now();
        const durationSeconds = Math.round((nextTimestamp - reading.timestamp) / 1000);

        await UnifiedDatabaseService.saveActivityEntry(
          this.userId,
          reading.activity,
          reading.confidence,
          reading.timestamp,
          Math.max(1, durationSeconds),
          'continuous_sensor'
        );
      }

      console.log(`💾 Saved ${this.activityBuffer.length} activity readings to SQLite`);

      // Only clear buffer after successful save
      this.activityBuffer = [];

    } catch (error) {
      console.error('❌ Error saving tracking data:', error);
      // Restore buffer from backup to prevent data loss
      this.activityBuffer = bufferBackup;
    }
  }

  /**
   * Get daily summary for ML data collection.
   * Reads from SQLite activity_log table.
   */
  async getDailySummary(dateString: string): Promise<{
    act_on_bike_ep_0: number;
    act_on_foot_ep_0: number;
    act_running_ep_0: number;
    act_still_ep_0: number;
    act_walking_ep_0: number;
  } | null> {
    if (!this.userId) return null;

    try {
      // Parse YYYYMMDD into start/end timestamps
      const year = parseInt(dateString.substring(0, 4));
      const month = parseInt(dateString.substring(4, 6)) - 1;
      const day = parseInt(dateString.substring(6, 8));
      const dayStart = new Date(year, month, day, 0, 0, 0).getTime();
      const dayEnd = new Date(year, month, day, 23, 59, 59, 999).getTime();

      const entries = await UnifiedDatabaseService.getActivityLog(this.userId, dayStart, dayEnd);

      if (entries.length === 0) {
        console.log(`⚠️  No continuous tracking data for ${dateString}`);
        return null;
      }

      const summary = { walking: 0, running: 0, biking: 0, still: 0, on_foot: 0 };

      for (const entry of entries) {
        const minutes = entry.duration_seconds / 60;
        switch (entry.activity_type) {
          case 'walking':
            summary.walking += minutes;
            summary.on_foot += minutes;
            break;
          case 'running':
            summary.running += minutes;
            summary.on_foot += minutes;
            break;
          case 'biking':
            summary.biking += minutes;
            break;
          case 'still':
            summary.still += minutes;
            break;
          case 'on_foot':
            summary.on_foot += minutes;
            break;
        }
      }

      return {
        act_on_bike_ep_0: summary.biking,
        act_on_foot_ep_0: summary.on_foot,
        act_running_ep_0: summary.running,
        act_still_ep_0: summary.still,
        act_walking_ep_0: summary.walking,
      };

    } catch (error) {
      console.error('❌ Error getting daily summary:', error);
      return null;
    }
  }

  /**
   * Setup app state listener to handle background/foreground
   */
  private setupAppStateListener(): void {
    this.appStateListener = AppState.addEventListener('change', this.handleAppStateChange);
  }

  /**
   * Handle app state changes (background/foreground)
   */
  private handleAppStateChange = (nextAppState: AppStateStatus): void => {
    if (nextAppState === 'background') {
      console.log('📱 App entered background - continuous tracking continues');
    } else if (nextAppState === 'active') {
      console.log('📱 App entered foreground - continuous tracking active');
    }
  };

  /**
   * Get tracking status
   */
  getStatus(): {
    isRunning: boolean;
    currentActivity: string;
    bufferSize: number;
  } {
    return {
      isRunning: this.isRunning,
      currentActivity: this.currentActivity,
      bufferSize: this.activityBuffer.length,
    };
  }
}

export default ContinuousTrackingService.getInstance();
export { ContinuousTrackingService };
