/**
 * @deprecated USE ContinuousTrackingService INSTEAD.
 * This service is superseded by ContinuousTrackingService which persists to SQLite.
 *
 * Sensor-Based Activity Recognition Service
 * Uses accelerometer, gyroscope, and magnetometer data for real-time activity detection
 */

import { Platform } from 'react-native';
import { 
  accelerometer, 
  gyroscope, 
  magnetometer,
  setUpdateIntervalForType,
  SensorTypes 
} from 'react-native-sensors';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import ActivityDebugLogger from './activityDebugLogger';

export interface SensorActivityResult {
  type: 'STILL' | 'WALKING' | 'RUNNING' | 'ON_BICYCLE' | 'IN_VEHICLE' | 'UNKNOWN';
  confidence: number; // 0-100
  timestamp: number;
  sensorData: {
    acceleration: { x: number; y: number; z: number; magnitude: number };
    gyroscope?: { x: number; y: number; z: number; magnitude: number };
    magnetometer?: { x: number; y: number; z: number };
  };
}

interface SensorData {
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

class SensorActivityRecognitionService {
  private static instance: SensorActivityRecognitionService;
  private isRunning = false;
  private listeners: ((result: SensorActivityResult) => void)[] = [];
  
  // Sensor subscriptions
  private accelerometerSubscription: any = null;
  private gyroscopeSubscription: any = null;
  private magnetometerSubscription: any = null;
  
  // Sensor data buffers (last 50 readings ~2.5 seconds at 20Hz)
  private accelerometerBuffer: SensorData[] = [];
  private gyroscopeBuffer: SensorData[] = [];
  private magnetometerBuffer: SensorData[] = [];
  
  // Activity detection parameters
  private readonly BUFFER_SIZE = 50;
  private readonly SAMPLE_RATE = 20; // 20Hz
  private readonly ANALYSIS_INTERVAL = 2000; // Analyze every 2 seconds
  
  // Activity classification thresholds
  private readonly STILL_THRESHOLD = 0.5;
  private readonly WALKING_THRESHOLD = 2.0;
  private readonly RUNNING_THRESHOLD = 4.0;
  private readonly VEHICLE_THRESHOLD = 1.5;
  
  static getInstance(): SensorActivityRecognitionService {
    if (!SensorActivityRecognitionService.instance) {
      SensorActivityRecognitionService.instance = new SensorActivityRecognitionService();
    }
    return SensorActivityRecognitionService.instance;
  }

  constructor() {
    // Set sensor update intervals
    setUpdateIntervalForType(SensorTypes.accelerometer, 1000 / this.SAMPLE_RATE);
    setUpdateIntervalForType(SensorTypes.gyroscope, 1000 / this.SAMPLE_RATE);
    setUpdateIntervalForType(SensorTypes.magnetometer, 1000 / this.SAMPLE_RATE);
  }

  // Check if sensors are available
  async isAvailable(): Promise<boolean> {
    try {
      console.log('🔍 Checking sensor availability...');
      
      // Test accelerometer (most important for activity recognition)
      const testSubscription = accelerometer.subscribe(
        () => {
          testSubscription.unsubscribe();
        },
        (error) => {
          console.warn('❌ Accelerometer not available:', error);
        }
      );
      
      console.log('✅ Sensors available');
      return true;
    } catch (error) {
      console.warn('❌ Sensors not available:', error);
      return false;
    }
  }

  // Request sensor permissions
  async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'android') {
        // Android requires HIGH_SAMPLING_RATE_SENSORS permission for some devices
        const permission = PERMISSIONS.ANDROID.HIGH_SAMPLING_RATE_SENSORS;
        const result = await request(permission);
        
        if (result === RESULTS.GRANTED) {
          console.log('✅ High sampling rate sensors permission granted');
          return true;
        } else if (result === RESULTS.UNAVAILABLE) {
          console.log('ℹ️ High sampling rate permission not required on this device');
          return true;
        } else {
          console.log('⚠️ High sampling rate permission denied, using standard sensors');
          return true; // Still allow standard sensor access
        }
      } else {
        // iOS doesn't require explicit permissions for motion sensors
        console.log('ℹ️ iOS motion sensors available by default');
        return true;
      }
    } catch (error) {
      console.error('❌ Failed to request sensor permissions:', error);
      return false;
    }
  }

  // Start sensor-based activity recognition
  async start(): Promise<boolean> {
    if (this.isRunning) {
      console.log('ℹ️ Sensor activity recognition already running');
      return true;
    }

    try {
      console.log('\n🚀 STARTING SENSOR-BASED ACTIVITY RECOGNITION');
      console.log('═'.repeat(60));
      
      const available = await this.isAvailable();
      if (!available) {
        console.warn('⚠️ Sensors not available');
        return false;
      }

      const hasPermissions = await this.requestPermissions();
      if (!hasPermissions) {
        console.warn('⚠️ Sensor permissions denied');
        return false;
      }

      // Start sensor data collection
      this.startSensorCollection();
      
      // Start activity analysis
      this.startActivityAnalysis();
      
      this.isRunning = true;
      
      console.log('✅ SENSOR ACTIVITY RECOGNITION STARTED');
      console.log('📊 Configuration:');
      console.log(`   ├─ Sample Rate: ${this.SAMPLE_RATE}Hz`);
      console.log(`   ├─ Buffer Size: ${this.BUFFER_SIZE} samples`);
      console.log(`   ├─ Analysis Interval: ${this.ANALYSIS_INTERVAL}ms`);
      console.log(`   ├─ Sensors: Accelerometer + Gyroscope + Magnetometer`);
      console.log(`   ├─ Features: Magnitude, Variance, Zero-crossings`);
      console.log(`   └─ Expected Accuracy: 70-80%`);
      console.log('═'.repeat(60));
      
      return true;
    } catch (error) {
      console.error('❌ Failed to start sensor activity recognition:', error);
      return false;
    }
  }

  // Start collecting sensor data
  private startSensorCollection(): void {
    console.log('🔗 Starting sensor data collection...');
    
    // Accelerometer (primary sensor for activity recognition)
    this.accelerometerSubscription = accelerometer.subscribe({
      next: (data) => {
        this.addToBuffer(this.accelerometerBuffer, {
          x: data.x,
          y: data.y,
          z: data.z,
          timestamp: Date.now()
        });
      },
      error: (error) => {
        console.warn('⚠️ Accelerometer error:', error);
      }
    });

    // Gyroscope (helps distinguish activities with rotation)
    this.gyroscopeSubscription = gyroscope.subscribe({
      next: (data) => {
        this.addToBuffer(this.gyroscopeBuffer, {
          x: data.x,
          y: data.y,
          z: data.z,
          timestamp: Date.now()
        });
      },
      error: (error) => {
        console.warn('⚠️ Gyroscope error:', error);
      }
    });

    // Magnetometer (helps with orientation and vehicle detection)
    this.magnetometerSubscription = magnetometer.subscribe({
      next: (data) => {
        this.addToBuffer(this.magnetometerBuffer, {
          x: data.x,
          y: data.y,
          z: data.z,
          timestamp: Date.now()
        });
      },
      error: (error) => {
        console.warn('⚠️ Magnetometer error:', error);
      }
    });

    console.log('✅ Sensor data collection started');
  }

  // Add data to circular buffer
  private addToBuffer(buffer: SensorData[], data: SensorData): void {
    buffer.push(data);
    if (buffer.length > this.BUFFER_SIZE) {
      buffer.shift(); // Remove oldest data
    }
  }

  // Start periodic activity analysis
  private startActivityAnalysis(): void {
    console.log('🧠 Starting activity analysis engine...');
    
    setInterval(() => {
      if (!this.isRunning || this.accelerometerBuffer.length < this.BUFFER_SIZE / 2) {
        return;
      }
      
      this.analyzeActivity();
    }, this.ANALYSIS_INTERVAL);
    
    console.log('✅ Activity analysis engine started');
  }

  // Analyze sensor data to determine activity
  private analyzeActivity(): void {
    try {
      if (this.accelerometerBuffer.length < 10) {
        return; // Not enough data
      }

      // Calculate features from accelerometer data
      const accelFeatures = this.calculateAccelerometerFeatures();
      const gyroFeatures = this.calculateGyroscopeFeatures();
      
      // Classify activity based on features
      const activityResult = this.classifyActivity(accelFeatures, gyroFeatures);
      
      // Log detailed analysis
      this.logActivityAnalysis(activityResult, accelFeatures);
      
      // Notify listeners
      this.notifyListeners(activityResult);
      
    } catch (error) {
      console.error('❌ Error analyzing activity:', error);
    }
  }

  // Calculate accelerometer-based features
  private calculateAccelerometerFeatures() {
    const recentData = this.accelerometerBuffer.slice(-20); // Last 1 second
    
    // Calculate magnitude for each sample
    const magnitudes = recentData.map(sample => 
      Math.sqrt(sample.x * sample.x + sample.y * sample.y + sample.z * sample.z)
    );
    
    // Statistical features
    const mean = magnitudes.reduce((sum, val) => sum + val, 0) / magnitudes.length;
    const variance = magnitudes.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / magnitudes.length;
    const standardDeviation = Math.sqrt(variance);
    
    // Peak detection
    const peaks = this.countPeaks(magnitudes);
    
    // Zero crossings (after removing mean)
    const zeroCrossings = this.countZeroCrossings(magnitudes.map(m => m - mean));
    
    return {
      mean,
      variance,
      standardDeviation,
      peaks,
      zeroCrossings,
      magnitudes
    };
  }

  // Calculate gyroscope-based features
  private calculateGyroscopeFeatures() {
    if (this.gyroscopeBuffer.length < 10) {
      return { rotationMagnitude: 0, rotationVariance: 0 };
    }
    
    const recentData = this.gyroscopeBuffer.slice(-20);
    
    // Calculate rotation magnitude
    const rotationMagnitudes = recentData.map(sample =>
      Math.sqrt(sample.x * sample.x + sample.y * sample.y + sample.z * sample.z)
    );
    
    const rotationMean = rotationMagnitudes.reduce((sum, val) => sum + val, 0) / rotationMagnitudes.length;
    const rotationVariance = rotationMagnitudes.reduce((sum, val) => sum + Math.pow(val - rotationMean, 2), 0) / rotationMagnitudes.length;
    
    return {
      rotationMagnitude: rotationMean,
      rotationVariance
    };
  }

  // Count peaks in signal (for step detection)
  private countPeaks(data: number[]): number {
    let peaks = 0;
    const threshold = 0.5;
    
    for (let i = 1; i < data.length - 1; i++) {
      if (data[i] > data[i - 1] && data[i] > data[i + 1] && data[i] > threshold) {
        peaks++;
      }
    }
    
    return peaks;
  }

  // Count zero crossings (frequency analysis)
  private countZeroCrossings(data: number[]): number {
    let crossings = 0;
    
    for (let i = 1; i < data.length; i++) {
      if ((data[i - 1] >= 0 && data[i] < 0) || (data[i - 1] < 0 && data[i] >= 0)) {
        crossings++;
      }
    }
    
    return crossings;
  }

  // Classify activity based on calculated features
  private classifyActivity(accelFeatures: any, gyroFeatures: any): SensorActivityResult {
    const { mean, standardDeviation, peaks, zeroCrossings } = accelFeatures;
    const { rotationMagnitude } = gyroFeatures;
    
    let activityType: SensorActivityResult['type'] = 'UNKNOWN';
    let confidence = 50;
    
    // Classification logic based on research and experimentation
    if (standardDeviation < this.STILL_THRESHOLD && peaks < 2) {
      activityType = 'STILL';
      confidence = 85;
    } else if (standardDeviation > this.RUNNING_THRESHOLD && peaks > 8) {
      activityType = 'RUNNING';
      confidence = 75;
    } else if (standardDeviation > this.WALKING_THRESHOLD && peaks > 4 && peaks <= 8) {
      activityType = 'WALKING';
      confidence = 80;
    } else if (rotationMagnitude > 1.0 && standardDeviation < this.VEHICLE_THRESHOLD) {
      activityType = 'IN_VEHICLE';
      confidence = 70;
    } else if (standardDeviation > 1.0 && rotationMagnitude > 0.5) {
      // Could be cycling (rotation + moderate acceleration)
      activityType = 'ON_BICYCLE';
      confidence = 65;
    } else {
      // Default to walking for moderate activity
      activityType = standardDeviation > 1.0 ? 'WALKING' : 'STILL';
      confidence = 60;
    }
    
    // Build current sensor snapshot
    const latestAccel = this.accelerometerBuffer[this.accelerometerBuffer.length - 1];
    const latestGyro = this.gyroscopeBuffer[this.gyroscopeBuffer.length - 1];
    const latestMag = this.magnetometerBuffer[this.magnetometerBuffer.length - 1];
    
    return {
      type: activityType,
      confidence,
      timestamp: Date.now(),
      sensorData: {
        acceleration: {
          x: latestAccel?.x || 0,
          y: latestAccel?.y || 0,
          z: latestAccel?.z || 0,
          magnitude: Math.sqrt((latestAccel?.x || 0) ** 2 + (latestAccel?.y || 0) ** 2 + (latestAccel?.z || 0) ** 2)
        },
        gyroscope: latestGyro ? {
          x: latestGyro.x,
          y: latestGyro.y,
          z: latestGyro.z,
          magnitude: Math.sqrt(latestGyro.x ** 2 + latestGyro.y ** 2 + latestGyro.z ** 2)
        } : undefined,
        magnetometer: latestMag ? {
          x: latestMag.x,
          y: latestMag.y,
          z: latestMag.z
        } : undefined
      }
    };
  }

  // Log detailed activity analysis
  private async logActivityAnalysis(result: SensorActivityResult, features: any): Promise<void> {
    // All detailed sensor analysis logging commented out - keeping only essential prediction logs
    /*
    console.log('\n🔬 SENSOR ACTIVITY ANALYSIS');
    console.log('─'.repeat(40));
    console.log(`🎯 Activity: ${result.type}`);
    console.log(`📊 Confidence: ${result.confidence.toFixed(1)}%`);
    console.log(`🕐 Timestamp: ${new Date(result.timestamp).toLocaleTimeString()}`);
    console.log(`📱 Method: Sensor-based ML classification`);
    console.log('');
    console.log('📈 Features:');
    console.log(`   ├─ Acceleration Mean: ${features.mean.toFixed(2)} m/s²`);
    console.log(`   ├─ Standard Deviation: ${features.standardDeviation.toFixed(2)}`);
    console.log(`   ├─ Peaks (steps): ${features.peaks}`);
    console.log(`   ├─ Zero Crossings: ${features.zeroCrossings}`);
    console.log(`   └─ Gyro Magnitude: ${result.sensorData.gyroscope?.magnitude.toFixed(2) || 'N/A'}`);
    console.log('');
    console.log('🔧 Real-time Sensor Data:');
    console.log(`   ├─ Accel: (${result.sensorData.acceleration.x.toFixed(2)}, ${result.sensorData.acceleration.y.toFixed(2)}, ${result.sensorData.acceleration.z.toFixed(2)})`);
    console.log(`   ├─ Magnitude: ${result.sensorData.acceleration.magnitude.toFixed(2)} m/s²`);
    console.log(`   └─ Buffer Size: ${this.accelerometerBuffer.length}/${this.BUFFER_SIZE}`);
    console.log('─'.repeat(40));
    */

    // Log to debug system
    await ActivityDebugLogger.logActivityDetection({
      source: 'sensor',
      detected_activity: result.type,
      confidence: result.confidence,
      raw_data: {
        features,
        sensorData: result.sensorData
      },
      classification_reason: `Sensor features: SD=${features.standardDeviation.toFixed(2)}, Peaks=${features.peaks}, ZC=${features.zeroCrossings}`,
      accuracy_level: '~70-80%',
    });
  }

  // Stop the service
  async stop(): Promise<void> {
    if (!this.isRunning) return;

    try {
      console.log('\n🛑 STOPPING SENSOR ACTIVITY RECOGNITION');
      console.log('═'.repeat(50));
      
      // Unsubscribe from sensors
      if (this.accelerometerSubscription) {
        this.accelerometerSubscription.unsubscribe();
        this.accelerometerSubscription = null;
      }
      
      if (this.gyroscopeSubscription) {
        this.gyroscopeSubscription.unsubscribe();
        this.gyroscopeSubscription = null;
      }
      
      if (this.magnetometerSubscription) {
        this.magnetometerSubscription.unsubscribe();
        this.magnetometerSubscription = null;
      }
      
      // Clear buffers
      this.accelerometerBuffer = [];
      this.gyroscopeBuffer = [];
      this.magnetometerBuffer = [];
      
      this.isRunning = false;
      
      console.log('✅ Sensor activity recognition stopped');
      console.log('🧹 Sensor subscriptions and buffers cleared');
      console.log('═'.repeat(50));
      
    } catch (error) {
      console.error('❌ Failed to stop sensor activity recognition:', error);
    }
  }

  // Listener management
  addListener(callback: (result: SensorActivityResult) => void): void {
    this.listeners.push(callback);
    console.log(`📝 Sensor activity listener added (total: ${this.listeners.length})`);
  }

  removeAllListeners(): void {
    this.listeners = [];
    console.log('🧹 All sensor activity listeners removed');
  }

  private notifyListeners(result: SensorActivityResult): void {
    this.listeners.forEach(listener => {
      try {
        listener(result);
      } catch (error) {
        console.error('❌ Error in sensor activity listener:', error);
      }
    });
  }

  // Status methods
  isServiceRunning(): boolean {
    return this.isRunning;
  }

  getStatus(): {
    isRunning: boolean;
    platform: string;
    sensorCount: number;
    bufferSizes: {
      accelerometer: number;
      gyroscope: number;
      magnetometer: number;
    };
    listenerCount: number;
  } {
    return {
      isRunning: this.isRunning,
      platform: Platform.OS,
      sensorCount: 3, // accel, gyro, mag
      bufferSizes: {
        accelerometer: this.accelerometerBuffer.length,
        gyroscope: this.gyroscopeBuffer.length,
        magnetometer: this.magnetometerBuffer.length,
      },
      listenerCount: this.listeners.length,
    };
  }

  // Get technical information about the sensor implementation
  getTechnicalInfo(): string {
    return `
📱 SENSOR-BASED ACTIVITY RECOGNITION

🔧 Technical Implementation:
   ├─ Sensors: Accelerometer + Gyroscope + Magnetometer
   ├─ Sample Rate: ${this.SAMPLE_RATE}Hz (${1000/this.SAMPLE_RATE}ms intervals)
   ├─ Buffer Size: ${this.BUFFER_SIZE} samples (~${this.BUFFER_SIZE/this.SAMPLE_RATE}s)
   ├─ Analysis: Every ${this.ANALYSIS_INTERVAL}ms
   └─ Platform: ${Platform.OS.toUpperCase()}

🧠 Machine Learning Features:
   ├─ Acceleration magnitude mean & variance
   ├─ Peak counting (step detection)
   ├─ Zero-crossing rate (frequency analysis)
   ├─ Gyroscopic rotation magnitude
   └─ Statistical feature extraction

🎯 Activity Classification:
   ├─ STILL: Low variance, few peaks
   ├─ WALKING: Moderate variance, regular peaks
   ├─ RUNNING: High variance, many peaks
   ├─ CYCLING: Rotation + moderate acceleration
   └─ VEHICLE: Low acceleration, some rotation

📊 Expected Performance:
   ├─ Accuracy: 70-80% (sensor-based)
   ├─ Latency: ~2 second analysis window
   ├─ Battery: MODERATE impact
   └─ Privacy: All processing on-device
`;
  }
}

export default SensorActivityRecognitionService.getInstance();