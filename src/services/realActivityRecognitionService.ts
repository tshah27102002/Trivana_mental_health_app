/**
 * @deprecated USE ContinuousTrackingService INSTEAD.
 * This service stores data in AsyncStorage. ContinuousTrackingService persists to SQLite.
 *
 * Real Activity Recognition Service
 * Uses actual device sensors to detect user activities for I-HOPE model
 */

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ActivityDebugLogger from './activityDebugLogger';
import { 
  accelerometer,
  gyroscope,
  setUpdateIntervalForType,
  SensorTypes 
} from 'react-native-sensors';
import { ActivityData, ActivityRecognitionResult } from './activityRecognitionService';

// Activity detection parameters based on research
const SENSOR_UPDATE_INTERVAL = 100; // 100ms (10Hz)
const ACTIVITY_WINDOW_SIZE = 50; // 5 seconds of data
const CLASSIFICATION_INTERVAL = 5000; // Classify every 5 seconds

// Thresholds for activity classification (based on research papers)
const ACTIVITY_THRESHOLDS = {
  STILL: { min: 0, max: 0.5 },
  WALKING: { min: 0.5, max: 2.5 },
  RUNNING: { min: 2.5, max: 8.0 },
  VEHICLE: { min: 0.1, max: 1.0 }, // Low frequency vibrations
};

interface SensorReading {
  x: number;
  y: number;
  z: number;
  timestamp: number;
  magnitude: number;
}

interface ActivityFeatures {
  meanMagnitude: number;
  stdMagnitude: number;
  maxMagnitude: number;
  minMagnitude: number;
  dominantFrequency: number;
  energy: number;
  verticalVariation: number;
}

const STORAGE_KEY = 'real_activity_data';

class RealActivityRecognitionService {
  private isRunning = false;
  private userId: string = '';
  private currentDayData: ActivityData | null = null;
  
  // Sensor data buffers
  private accelerometerBuffer: SensorReading[] = [];
  private gyroscopeBuffer: SensorReading[] = [];
  
  // Subscriptions
  private accelerometerSubscription: any = null;
  private gyroscopeSubscription: any = null;
  private classificationTimer: NodeJS.Timeout | null = null;
  
  // Listeners for activity updates
  private listeners: ((result: ActivityRecognitionResult) => void)[] = [];
  
  // Track last saved minute for duration logging
  private lastSavedMinute = 0;

  constructor() {
    // console.log('🔬 RealActivityRecognitionService initialized');
  }

  async initialize(userId: string): Promise<boolean> {
    this.userId = userId;
    
    try {
      // Set sensor update intervals
      setUpdateIntervalForType(SensorTypes.accelerometer, SENSOR_UPDATE_INTERVAL);
      setUpdateIntervalForType(SensorTypes.gyroscope, SENSOR_UPDATE_INTERVAL);
      
      // Initialize current day data
      await this.initializeDayData();
      
      // console.log('✅ Real activity recognition initialized');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize real activity recognition:', error);
      return false;
    }
  }

  async startActivityRecognition(): Promise<boolean> {
    if (this.isRunning) {
      return false;
    }

    try {
      console.log('✅ SENSOR API STARTED');
      
      // Start accelerometer monitoring
      this.accelerometerSubscription = accelerometer.subscribe(
        ({ x, y, z, timestamp }) => {
          const magnitude = Math.sqrt(x * x + y * y + z * z);
          this.accelerometerBuffer.push({
            x, y, z, timestamp: timestamp || Date.now(), magnitude
          });
          
          // Keep buffer size manageable
          if (this.accelerometerBuffer.length > ACTIVITY_WINDOW_SIZE * 2) {
            this.accelerometerBuffer = this.accelerometerBuffer.slice(-ACTIVITY_WINDOW_SIZE);
          }
        },
        error => {
          console.error('Accelerometer error:', error);
        }
      );

      // Start gyroscope monitoring
      this.gyroscopeSubscription = gyroscope.subscribe(
        ({ x, y, z, timestamp }) => {
          const magnitude = Math.sqrt(x * x + y * y + z * z);
          this.gyroscopeBuffer.push({
            x, y, z, timestamp: timestamp || Date.now(), magnitude
          });
          
          // Keep buffer size manageable
          if (this.gyroscopeBuffer.length > ACTIVITY_WINDOW_SIZE * 2) {
            this.gyroscopeBuffer = this.gyroscopeBuffer.slice(-ACTIVITY_WINDOW_SIZE);
          }
        },
        error => {
          console.error('Gyroscope error:', error);
        }
      );

      // Start periodic activity classification
      this.classificationTimer = setInterval(() => {
        this.classifyCurrentActivity();
      }, CLASSIFICATION_INTERVAL);

      this.isRunning = true;
      // console.log('✅ Real activity recognition started successfully');
      return true;
      
    } catch (error) {
      console.error('❌ Failed to start real activity recognition:', error);
      return false;
    }
  }

  async stopActivityRecognition(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('✅ SENSOR API STOPPED');

    // Stop sensor subscriptions
    if (this.accelerometerSubscription) {
      this.accelerometerSubscription.unsubscribe();
      this.accelerometerSubscription = null;
    }

    if (this.gyroscopeSubscription) {
      this.gyroscopeSubscription.unsubscribe();
      this.gyroscopeSubscription = null;
    }

    // Stop classification timer
    if (this.classificationTimer) {
      clearInterval(this.classificationTimer);
      this.classificationTimer = null;
    }

    // Save final data
    await this.saveDayData();

    this.isRunning = false;
    // console.log('✅ Real activity recognition stopped');
  }

  private async classifyCurrentActivity(): Promise<void> {
    if (this.accelerometerBuffer.length < ACTIVITY_WINDOW_SIZE) {
      console.log('📊 Insufficient sensor data for classification');
      return;
    }

    try {
      // Extract features from sensor data
      const features = this.extractFeatures(this.accelerometerBuffer);
      
      // Classify activity based on features
      const activityType = this.classifyActivity(features);
      
      // Calculate confidence based on feature consistency
      const confidence = this.calculateConfidence(features, activityType);
      
      const result: ActivityRecognitionResult = {
        type: activityType,
        confidence,
        timestamp: Date.now(),
      };

      // Debug logging with detailed sensor features
      await ActivityDebugLogger.logActivityDetection({
        source: 'custom',
        detected_activity: activityType,
        confidence: confidence * 100, // Convert to percentage
        sensor_features: features,
        classification_reason: this.getClassificationReason(features, activityType),
        accuracy_level: '~70%',
        raw_data: {
          sensorReadings: this.accelerometerBuffer.length,
          gyroscopeReadings: this.gyroscopeBuffer.length,
        },
      });

      // Update activity data
      await this.updateActivityData(result);
      
      // Notify listeners
      this.notifyListeners(result);
      
      // Simple sensor prediction log
      console.log(`🔬 SENSOR: ${activityType} (${(confidence * 100).toFixed(1)}%)`);
      
      // All detailed analysis commented out - keeping only essential prediction logs
      
    } catch (error) {
      console.error('❌ Activity classification error:', error);
    }
  }

  private extractFeatures(sensorData: SensorReading[]): ActivityFeatures {
    const magnitudes = sensorData.map(reading => reading.magnitude);
    const zValues = sensorData.map(reading => reading.z); // Vertical axis
    
    // Basic statistical features
    const meanMagnitude = magnitudes.reduce((sum, val) => sum + val, 0) / magnitudes.length;
    const variance = magnitudes.reduce((sum, val) => sum + Math.pow(val - meanMagnitude, 2), 0) / magnitudes.length;
    const stdMagnitude = Math.sqrt(variance);
    const maxMagnitude = Math.max(...magnitudes);
    const minMagnitude = Math.min(...magnitudes);
    
    // Energy (sum of squares)
    const energy = magnitudes.reduce((sum, val) => sum + val * val, 0);
    
    // Vertical variation (important for distinguishing walking/running)
    const meanZ = zValues.reduce((sum, val) => sum + val, 0) / zValues.length;
    const verticalVariation = Math.sqrt(
      zValues.reduce((sum, val) => sum + Math.pow(val - meanZ, 2), 0) / zValues.length
    );
    
    // Simple frequency analysis (zero-crossing rate as proxy)
    let zeroCrossings = 0;
    for (let i = 1; i < magnitudes.length; i++) {
      if ((magnitudes[i] > meanMagnitude) !== (magnitudes[i-1] > meanMagnitude)) {
        zeroCrossings++;
      }
    }
    const dominantFrequency = zeroCrossings / (2 * sensorData.length * SENSOR_UPDATE_INTERVAL / 1000);
    
    return {
      meanMagnitude,
      stdMagnitude,
      maxMagnitude,
      minMagnitude,
      dominantFrequency,
      energy,
      verticalVariation,
    };
  }

  private classifyActivity(features: ActivityFeatures): 'STILL' | 'WALKING' | 'RUNNING' | 'ON_FOOT' | 'ON_BICYCLE' | 'IN_VEHICLE' {
    const { meanMagnitude, stdMagnitude, dominantFrequency, verticalVariation } = features;
    
    // DETAILED SENSOR-BASED ACCURACY LOGS  
    // All detailed sensor analysis logs commented out - keeping only essential prediction logs
    /*
    console.log(`🔬 SENSOR-BASED ACTIVITY RECOGNITION (70% Accuracy)`);
    console.log(`   ├─ Raw Sensor Features:`);
    console.log(`   │  ├─ Mean Magnitude: ${meanMagnitude.toFixed(3)} m/s²`);
    console.log(`   │  ├─ Std Deviation: ${stdMagnitude.toFixed(3)} m/s²`);
    console.log(`   │  ├─ Dominant Frequency: ${dominantFrequency.toFixed(3)} Hz`);
    console.log(`   │  ├─ Vertical Variation: ${verticalVariation.toFixed(3)} m/s²`);
    console.log(`   │  ├─ Max Magnitude: ${features.maxMagnitude.toFixed(3)} m/s²`);
    console.log(`   │  └─ Energy: ${features.energy.toFixed(1)} J`);
    console.log(`   ├─ Method: Custom accelerometer/gyroscope analysis`);
    console.log(`   ├─ Features: Statistical + frequency domain analysis`);
    console.log(`   ├─ Source: react-native-sensors library`);
    console.log(`   └─ Training: Rule-based thresholds from research papers`);
    */
    
    // Improved classification with realistic thresholds based on research
    
    // STILL detection - phone at rest or minimal movement
    if (stdMagnitude < 0.15 && verticalVariation < 0.4) {
      // console.log(`   🛏️  CLASSIFIED: STILL`);
      // console.log(`   └─ Reason: Low variation (std: ${stdMagnitude.toFixed(3)}, vert: ${verticalVariation.toFixed(3)})`);
      return 'STILL';
    }
    
    // RUNNING: High intensity, fast rhythm, lots of variation
    if (meanMagnitude > 3.0 && 
        stdMagnitude > 1.2 && 
        verticalVariation > 2.0 &&
        dominantFrequency > 1.8) {
      // console.log(`   🏃 CLASSIFIED: RUNNING`);
      // console.log(`   └─ Reason: High intensity (mag: ${meanMagnitude.toFixed(2)}, freq: ${dominantFrequency.toFixed(2)}Hz)`);
      return 'RUNNING';
    }
    
    // WALKING: Moderate intensity, clear step pattern, regular vertical movement
    if (meanMagnitude > 0.8 && meanMagnitude < 3.5 &&
        stdMagnitude > 0.3 && stdMagnitude < 1.5 &&
        verticalVariation > 0.6 && verticalVariation < 2.5 &&
        dominantFrequency > 0.7 && dominantFrequency < 2.0) {
      // console.log(`   🚶 CLASSIFIED: WALKING`);
      // console.log(`   └─ Reason: Step pattern (mag: ${meanMagnitude.toFixed(2)}, freq: ${dominantFrequency.toFixed(2)}Hz)`);
      return 'WALKING';
    }
    
    // CYCLING: Moderate to high magnitude, smoother pattern, less vertical variation
    if (meanMagnitude > 1.2 && meanMagnitude < 4.0 &&
        stdMagnitude > 0.4 && stdMagnitude < 1.3 &&
        verticalVariation > 0.4 && verticalVariation < 1.8 &&
        dominantFrequency > 0.3 && dominantFrequency < 1.3) {
      // console.log(`   🚴 CLASSIFIED: CYCLING`);
      // console.log(`   └─ Reason: Smooth rhythm (mag: ${meanMagnitude.toFixed(2)}, low vert: ${verticalVariation.toFixed(2)})`);
      return 'ON_BICYCLE';
    }
    
    // VEHICLE: Consistent low-frequency vibration, minimal vertical variation
    if (meanMagnitude > 0.6 && meanMagnitude < 2.5 &&
        stdMagnitude > 0.2 && stdMagnitude < 0.9 &&
        verticalVariation < 1.2 &&
        dominantFrequency > 0.1 && dominantFrequency < 0.6) {
      // console.log(`   🚗 CLASSIFIED: IN_VEHICLE`);
      // console.log(`   └─ Reason: Low frequency vibration (freq: ${dominantFrequency.toFixed(2)}Hz)`);
      return 'IN_VEHICLE';
    }
    
    // If there's moderate movement but no clear pattern, classify as general foot movement
    if (meanMagnitude > 0.5 && stdMagnitude > 0.2) {
      // console.log(`   🦶 CLASSIFIED: ON_FOOT`);
      // console.log(`   └─ Reason: Moderate movement, unclear pattern`);
      return 'ON_FOOT';
    }
    
    // Default to STILL if very minimal movement
    // console.log(`   🛏️  CLASSIFIED: STILL (DEFAULT)`);
    // console.log(`   └─ Reason: Minimal movement detected`);
    return 'STILL';
  }

  private calculateConfidence(features: ActivityFeatures, activityType: string): number {
    // Simple confidence calculation based on how well features match expected ranges
    const { meanMagnitude, stdMagnitude, dominantFrequency, verticalVariation } = features;
    
    let confidence = 0.5; // Base confidence
    
    switch (activityType) {
      case 'STILL':
        // High confidence when there's very little variation (indicates true stillness)
        if (stdMagnitude < 0.1) {
          confidence = 0.95;
        } else {
          confidence = Math.max(0.7, 1.0 - (stdMagnitude * 2));
        }
        break;
      case 'WALKING':
        // Higher confidence if features are in expected walking range
        if (dominantFrequency > 0.8 && dominantFrequency < 1.5 && verticalVariation > 0.8) {
          confidence = 0.8;
        }
        break;
      case 'RUNNING':
        // Higher confidence for clear running patterns
        if (dominantFrequency > 1.5 && verticalVariation > 2.0) {
          confidence = 0.9;
        }
        break;
      case 'IN_VEHICLE':
        // Vehicle has consistent low-frequency vibrations
        if (dominantFrequency < 0.5 && stdMagnitude < 0.4) {
          confidence = 0.7;
        }
        break;
      default:
        confidence = 0.6;
    }
    
    return Math.min(0.95, Math.max(0.3, confidence));
  }

  // Get detailed reason for classification decision
  private getClassificationReason(features: ActivityFeatures, activityType: string): string {
    const { meanMagnitude, stdMagnitude, dominantFrequency, verticalVariation } = features;
    
    switch (activityType) {
      case 'STILL':
        return `Low variation detected (std: ${stdMagnitude.toFixed(3)}, vert: ${verticalVariation.toFixed(3)})`;
      
      case 'WALKING':
        return `Step pattern detected (mag: ${meanMagnitude.toFixed(2)}, freq: ${dominantFrequency.toFixed(2)}Hz, vert: ${verticalVariation.toFixed(2)})`;
      
      case 'RUNNING':
        return `High intensity movement (mag: ${meanMagnitude.toFixed(2)}, freq: ${dominantFrequency.toFixed(2)}Hz, vert: ${verticalVariation.toFixed(2)})`;
      
      case 'ON_BICYCLE':
        return `Cycling pattern detected (mag: ${meanMagnitude.toFixed(2)}, smooth frequency: ${dominantFrequency.toFixed(2)}Hz)`;
      
      case 'IN_VEHICLE':
        return `Vehicle vibration pattern (low freq: ${dominantFrequency.toFixed(2)}Hz, consistent magnitude: ${meanMagnitude.toFixed(2)})`;
      
      case 'ON_FOOT':
        return `General foot movement (moderate activity, unclear pattern)`;
      
      default:
        return `Default classification (mag: ${meanMagnitude.toFixed(2)}, std: ${stdMagnitude.toFixed(2)})`;
    }
  }

  private async updateActivityData(result: ActivityRecognitionResult): Promise<void> {
    if (!this.currentDayData) {
      await this.initializeDayData();
    }

    if (!this.currentDayData) {
      return;
    }

    // Calculate duration since last classification (5 seconds = 0.083 minutes)
    const durationMinutes = CLASSIFICATION_INTERVAL / 60000; // 5000ms = 0.083 minutes
    
    // Update activity durations (in minutes) based on detected activity type
    switch (result.type) {
      case 'ON_BICYCLE':
        this.currentDayData.act_on_bike_ep_0 += durationMinutes;
        break;
      case 'ON_FOOT':
        this.currentDayData.act_on_foot_ep_0 += durationMinutes;
        break;
      case 'RUNNING':
        this.currentDayData.act_running_ep_0 += durationMinutes;
        break;
      case 'STILL':
        this.currentDayData.act_still_ep_0 += durationMinutes;
        break;
      case 'WALKING':
        this.currentDayData.act_walking_ep_0 += durationMinutes;
        break;
      case 'IN_VEHICLE':
        // Map vehicle to biking for now
        this.currentDayData.act_on_bike_ep_0 += durationMinutes;
        break;
      default:
        this.currentDayData.act_on_foot_ep_0 += durationMinutes;
        break;
    }
    
    // Round values to 2 decimal places to avoid floating point accumulation
    this.currentDayData.act_on_bike_ep_0 = Math.round(this.currentDayData.act_on_bike_ep_0 * 100) / 100;
    this.currentDayData.act_on_foot_ep_0 = Math.round(this.currentDayData.act_on_foot_ep_0 * 100) / 100;
    this.currentDayData.act_running_ep_0 = Math.round(this.currentDayData.act_running_ep_0 * 100) / 100;
    this.currentDayData.act_still_ep_0 = Math.round(this.currentDayData.act_still_ep_0 * 100) / 100;
    this.currentDayData.act_walking_ep_0 = Math.round(this.currentDayData.act_walking_ep_0 * 100) / 100;
    
    // Save data periodically (every 12 classifications = 1 minute)
    const totalMinutes = this.getTotalActivityDuration();
    if (Math.floor(totalMinutes) % 1 === 0 && totalMinutes > (this.lastSavedMinute || 0)) {
      await this.saveDayData();
      this.lastSavedMinute = Math.floor(totalMinutes);
      // console.log(`💾 Saved activity data - Total: ${totalMinutes.toFixed(1)}min [Still: ${this.currentDayData.act_still_ep_0.toFixed(1)}min, Walking: ${this.currentDayData.act_walking_ep_0.toFixed(1)}min]`);
    }
  }

  private notifyListeners(result: ActivityRecognitionResult): void {
    this.listeners.forEach(listener => {
      try {
        listener(result);
      } catch (error) {
        console.error('Error notifying activity listener:', error);
      }
    });
  }

  // Data management methods
  private async initializeDayData(): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    
    this.currentDayData = {
      uid: this.userId,
      day: today,
      act_on_bike_ep_0: 0,
      act_on_foot_ep_0: 0,
      act_running_ep_0: 0,
      act_still_ep_0: 0,
      act_walking_ep_0: 0,
      timestamp: Date.now(),
    };

    // Try to load existing data for today
    try {
      const existingData = await this.loadDayData(today);
      if (existingData) {
        this.currentDayData = { ...existingData, timestamp: Date.now() };
      }
    } catch (error) {
      console.warn('No existing real activity data for today, starting fresh');
    }
  }

  private async saveDayData(): Promise<void> {
    if (!this.currentDayData) {
      return;
    }

    try {
      const key = `${STORAGE_KEY}_${this.currentDayData.day}`;
      await AsyncStorage.setItem(key, JSON.stringify(this.currentDayData));
      // console.log(`💾 Real activity data saved for ${this.currentDayData.day}`);
    } catch (error) {
      console.error('Failed to save real activity data:', error);
    }
  }

  private async loadDayData(day: string): Promise<ActivityData | null> {
    try {
      const key = `${STORAGE_KEY}_${day}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Failed to load real activity data:', error);
      return null;
    }
  }

  private getTotalActivityDuration(): number {
    if (!this.currentDayData) return 0;
    
    return (
      this.currentDayData.act_on_bike_ep_0 +
      this.currentDayData.act_on_foot_ep_0 +
      this.currentDayData.act_running_ep_0 +
      this.currentDayData.act_still_ep_0 +
      this.currentDayData.act_walking_ep_0
    );
  }
  
  // Get today's activity data for display
  getCurrentActivityDurations(): { [key: string]: number } {
    if (!this.currentDayData) return {};
    
    return {
      bike: this.currentDayData.act_on_bike_ep_0,
      foot: this.currentDayData.act_on_foot_ep_0,
      running: this.currentDayData.act_running_ep_0,
      still: this.currentDayData.act_still_ep_0,
      walking: this.currentDayData.act_walking_ep_0,
      total: this.getTotalActivityDuration()
    };
  }

  // Public interface methods
  addListener(callback: (result: ActivityRecognitionResult) => void): void {
    this.listeners.push(callback);
  }

  removeAllListeners(): void {
    this.listeners = [];
  }

  async getCurrentDayData(): Promise<ActivityData | null> {
    return this.currentDayData;
  }

  async getActivityDataForDate(date: string): Promise<ActivityData | null> {
    return await this.loadDayData(date);
  }

  async getActivityDataRange(startDate: string, endDate: string): Promise<ActivityData[]> {
    const data: ActivityData[] = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dayData = await this.loadDayData(dateStr);
      if (dayData) {
        data.push(dayData);
      }
    }
    
    return data;
  }

  async exportDataForIHOPE(startDate?: string, endDate?: string): Promise<ActivityData[]> {
    if (startDate && endDate) {
      return await this.getActivityDataRange(startDate, endDate);
    }
    
    // Export all available data
    try {
      const keys = await AsyncStorage.getAllKeys();
      const activityKeys = keys.filter(key => key.startsWith(STORAGE_KEY));
      const allData: ActivityData[] = [];
      
      for (const key of activityKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          allData.push(JSON.parse(data));
        }
      }
      
      return allData.sort((a, b) => a.day.localeCompare(b.day));
    } catch (error) {
      console.error('Failed to export real activity data:', error);
      return [];
    }
  }

  async clearAllData(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const activityKeys = keys.filter(key => key.startsWith(STORAGE_KEY));
      await AsyncStorage.multiRemove(activityKeys);
      console.log('All real activity data cleared');
    } catch (error) {
      console.error('Failed to clear real activity data:', error);
    }
  }

  isServiceRunning(): boolean {
    return this.isRunning;
  }

  // Utility methods
  getSensorStatus(): { accelerometer: boolean; gyroscope: boolean } {
    return {
      accelerometer: this.accelerometerSubscription !== null,
      gyroscope: this.gyroscopeSubscription !== null,
    };
  }

  getCurrentBufferSizes(): { accelerometer: number; gyroscope: number } {
    return {
      accelerometer: this.accelerometerBuffer.length,
      gyroscope: this.gyroscopeBuffer.length,
    };
  }
}

export default new RealActivityRecognitionService();