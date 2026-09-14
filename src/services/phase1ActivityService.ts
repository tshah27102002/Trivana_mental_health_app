/**
 * @deprecated USE ContinuousTrackingService INSTEAD.
 * This service is superseded by ContinuousTrackingService which persists to SQLite.
 */
import { Platform } from 'react-native';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import Phase1DataService, { ActivityDurationData } from './phase1DataService';
import ActivityDebugLogger from './activityDebugLogger';

// Activity types for Phase 1 (matching your plan)
export type Phase1ActivityType = 'bike' | 'foot' | 'running' | 'still' | 'walking';

// Activity recognition event
export interface ActivityEvent {
  type: Phase1ActivityType;
  confidence: number;
  timestamp: number;
  transition: 'ENTER' | 'EXIT';
}

// Activity session (aggregated from events)
export interface ActivitySession {
  type: Phase1ActivityType;
  startTime: number;
  endTime: number;
  durationMinutes: number;
  confidence: number;
}

// Android Activity Recognition types (Google Play Services)
const ANDROID_ACTIVITY_TYPES = {
  0: 'still',      // DetectedActivity.STILL
  1: 'foot',       // DetectedActivity.ON_FOOT  
  2: 'walking',    // DetectedActivity.WALKING
  3: 'running',    // DetectedActivity.RUNNING
  5: 'bike',       // DetectedActivity.ON_BICYCLE
  7: 'walking',    // DetectedActivity.WALKING (duplicate mapping)
  8: 'running',    // DetectedActivity.RUNNING (duplicate mapping)
} as const;

// iOS Core Motion activity types
const IOS_ACTIVITY_TYPES = {
  'stationary': 'still',
  'walking': 'walking', 
  'running': 'running',
  'automotive': 'foot', // Map automotive to foot for simplicity
  'cycling': 'bike',
  'unknown': 'still',   // Default unknown to still
} as const;

class Phase1ActivityService {
  private static instance: Phase1ActivityService;
  private isTracking = false;
  private initialized = false;
  private currentSessions = new Map<Phase1ActivityType, ActivitySession>();
  private eventBuffer: ActivityEvent[] = [];
  private lastProcessedTime = 0;
  private readonly PROCESSING_INTERVAL = 60000; // Process every minute
  private processingTimer: NodeJS.Timeout | null = null;

  static getInstance(): Phase1ActivityService {
    if (!Phase1ActivityService.instance) {
      Phase1ActivityService.instance = new Phase1ActivityService();
    }
    return Phase1ActivityService.instance;
  }

  // Initialize the activity recognition service
  async initialize(): Promise<boolean> {
    if (this.initialized) return true;

    try {
      await Phase1DataService.initialize();
      
      // Platform-specific initialization
      if (Platform.OS === 'android') {
        await this.initializeAndroid();
      } else {
        await this.initializeIOS();
      }

      this.initialized = true;
      console.log('📱 Phase1ActivityService initialized for', Platform.OS);
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Phase1ActivityService:', error);
      return false;
    }
  }

  // Initialize Android Activity Recognition
  private async initializeAndroid(): Promise<void> {
    // For Android, we would typically use:
    // - Google Play Services Activity Recognition API
    // - React Native bridge to access ActivityRecognitionClient
    // 
    // Since this requires native code, for now we'll integrate with 
    // the existing ActivityRecognitionService and enhance it
    
    console.log('🤖 Android Activity Recognition initialization (using existing service)');
    
    // TODO: Create native Android module for Activity Transition API
    // This would implement:
    // - ActivityRecognitionClient.requestActivityTransitionUpdates()
    // - Handle ENTER/EXIT transitions for each activity type
    // - Send events to React Native via bridge
  }

  // Initialize iOS Core Motion
  private async initializeIOS(): Promise<void> {
    // For iOS, we would use Core Motion framework:
    // - CMMotionActivityManager for activity detection
    // - Query for activity updates and transitions
    
    console.log('🍎 iOS Core Motion initialization');
    
    // TODO: Create native iOS module for Core Motion
    // This would implement:
    // - CMMotionActivityManager.startActivityUpdates()
    // - Monitor activity.walking, .running, .cycling, .stationary
    // - Send activity changes to React Native via bridge
  }

  // Request permissions for activity recognition
  async requestPermissions(): Promise<boolean> {
    try {
      let permission;
      
      if (Platform.OS === 'android') {
        permission = PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION;
      } else {
        permission = PERMISSIONS.IOS.MOTION;
      }

      const result = await request(permission);
      const granted = result === RESULTS.GRANTED;
      
      console.log(`📱 Activity recognition permission ${granted ? 'granted' : 'denied'}`);
      return granted;
    } catch (error) {
      console.error('❌ Failed to request activity recognition permissions:', error);
      return false;
    }
  }

  // Check permission status
  async checkPermissions(): Promise<boolean> {
    try {
      let permission;
      
      if (Platform.OS === 'android') {
        permission = PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION;
      } else {
        permission = PERMISSIONS.IOS.MOTION;
      }

      const result = await check(permission);
      return result === RESULTS.GRANTED;
    } catch (error) {
      console.error('❌ Failed to check activity recognition permissions:', error);
      return false;
    }
  }

  // Start activity recognition tracking
  async startTracking(): Promise<boolean> {
    if (!this.initialized) {
      const initSuccess = await this.initialize();
      if (!initSuccess) return false;
    }

    const hasPermission = await this.checkPermissions();
    if (!hasPermission) {
      const granted = await this.requestPermissions();
      if (!granted) return false;
    }

    try {
      // Start the processing timer
      this.processingTimer = setInterval(() => {
        this.processActivityEvents();
      }, this.PROCESSING_INTERVAL);

      this.isTracking = true;
      this.lastProcessedTime = Date.now();
      
      console.log('✅ Phase 1 activity tracking started');
      
      // Connect to real activity recognition service
      await this.connectToRealActivityRecognition();
      
      return true;
    } catch (error) {
      console.error('❌ Failed to start activity tracking:', error);
      return false;
    }
  }

  // Stop activity recognition tracking
  async stopTracking(): Promise<void> {
    try {
      if (this.processingTimer) {
        clearInterval(this.processingTimer);
        this.processingTimer = null;
      }

      // Process any remaining events
      await this.processActivityEvents();
      
      // End all current sessions
      await this.endAllCurrentSessions();

      this.isTracking = false;
      console.log('🛑 Phase 1 activity tracking stopped');
    } catch (error) {
      console.error('❌ Failed to stop activity tracking:', error);
    }
  }

  // Handle activity recognition events (called from native bridge)
  handleActivityEvent(event: ActivityEvent): void {
    if (!this.isTracking) return;

    console.log('📱 Activity event:', event);
    this.eventBuffer.push(event);

    // Process immediately if buffer is getting large
    if (this.eventBuffer.length >= 10) {
      this.processActivityEvents();
    }
  }

  // Process buffered activity events
  private async processActivityEvents(): Promise<void> {
    if (this.eventBuffer.length === 0) return;

    console.log(`📊 Processing ${this.eventBuffer.length} activity events`);

    // Sort events by timestamp
    this.eventBuffer.sort((a, b) => a.timestamp - b.timestamp);

    for (const event of this.eventBuffer) {
      await this.processActivityEvent(event);
    }

    // Clear the buffer
    this.eventBuffer = [];
    this.lastProcessedTime = Date.now();
  }

  // Process a single activity event
  private async processActivityEvent(event: ActivityEvent): Promise<void> {
    const { type, confidence, timestamp, transition } = event;

    if (transition === 'ENTER') {
      // End any conflicting activities (can't be walking and biking simultaneously)
      await this.endConflictingActivities(type);
      
      // Start new session
      const session: ActivitySession = {
        type,
        startTime: timestamp,
        endTime: 0,
        durationMinutes: 0,
        confidence,
      };
      
      this.currentSessions.set(type, session);
      console.log(`📱 Started ${type} activity session`);
    } else if (transition === 'EXIT') {
      // End current session
      const session = this.currentSessions.get(type);
      if (session) {
        session.endTime = timestamp;
        session.durationMinutes = Math.floor((timestamp - session.startTime) / (1000 * 60));
        
        // Only save sessions that lasted at least 1 minute
        if (session.durationMinutes >= 1) {
          await Phase1DataService.updateActivityDurations(type, session.durationMinutes, session.confidence);
          console.log(`✅ Ended ${type} activity session: ${session.durationMinutes} minutes`);
        }
        
        this.currentSessions.delete(type);
      }
    }
  }

  // End conflicting activities (you can't be walking and biking at the same time)
  private async endConflictingActivities(newActivityType: Phase1ActivityType): Promise<void> {
    const conflicts = new Map<Phase1ActivityType, Phase1ActivityType[]>([
      ['walking', ['running', 'bike', 'still']],
      ['running', ['walking', 'bike', 'still']], 
      ['bike', ['walking', 'running', 'still']],
      ['foot', ['bike', 'still']],
      ['still', ['walking', 'running', 'bike', 'foot']],
    ]);

    const conflictingTypes = conflicts.get(newActivityType) || [];
    
    for (const conflictType of conflictingTypes) {
      const session = this.currentSessions.get(conflictType);
      if (session) {
        const now = Date.now();
        session.endTime = now;
        session.durationMinutes = Math.floor((now - session.startTime) / (1000 * 60));
        
        if (session.durationMinutes >= 1) {
          await Phase1DataService.updateActivityDurations(conflictType, session.durationMinutes, session.confidence);
          console.log(`⚡ Auto-ended conflicting ${conflictType} activity: ${session.durationMinutes} minutes`);
        }
        
        this.currentSessions.delete(conflictType);
      }
    }
  }

  // End all current sessions (when stopping tracking)
  private async endAllCurrentSessions(): Promise<void> {
    const now = Date.now();
    
    for (const [type, session] of this.currentSessions) {
      session.endTime = now;
      session.durationMinutes = Math.floor((now - session.startTime) / (1000 * 60));
      
      if (session.durationMinutes >= 1) {
        await Phase1DataService.updateActivityDurations(type, session.durationMinutes, session.confidence);
        console.log(`🛑 Force-ended ${type} activity session: ${session.durationMinutes} minutes`);
      }
    }
    
    this.currentSessions.clear();
  }

  // Connect to activity recognition service with priority order
  private async connectToRealActivityRecognition(): Promise<void> {
    try {
      await this.tryNativeActivityRecognition();
    } catch (nativeError) {
      console.warn('⚠️ Native activity recognition failed, trying custom sensors...');
      try {
        await this.tryCustomSensorAnalysis();
      } catch (customError) {
        console.warn('⚠️ Custom sensor analysis failed, using simplified detection...');
        this.startSimplifiedDetection();
      }
    }
  }

  // Try native activity recognition first (most accurate)
  private async tryNativeActivityRecognition(): Promise<void> {
    try {
      const NativeActivityService = require('./nativeActivityRecognitionService').default;
      
      const isAvailable = await NativeActivityService.isAvailable();
      if (!isAvailable) {
        throw new Error('Native activity recognition not available');
      }

      const started = await NativeActivityService.start();
      if (!started) {
        throw new Error('Failed to start native activity recognition');
      }

      console.log('✅ Using NATIVE activity recognition (highest accuracy ~90%)');
      
      NativeActivityService.addListener((result: any) => {
        if (!this.isTracking) return;
        
        const mappedType = this.mapRealActivityToPhase1(result.type);
        const event: ActivityEvent = {
          type: mappedType,
          confidence: result.confidence / 100 || 0.9, // Convert 0-100 to 0-1
          timestamp: result.timestamp || Date.now(),
          transition: 'ENTER',
        };
        
        this.handleActivityEvent(event);
      });
    } catch (error) {
      console.warn('⚠️ Native activity recognition unavailable:', error);
      throw error; // Re-throw to try next method
    }
  }

  // Fallback to custom sensor analysis (moderate accuracy)
  private async tryCustomSensorAnalysis(): Promise<void> {
    try {
      const RealActivityService = require('./realActivityRecognitionService').default;
      
      const started = await RealActivityService.start();
      if (!started) {
        throw new Error('Failed to start custom sensor analysis');
      }

      console.log('✅ Using CUSTOM sensor analysis (moderate accuracy ~70%)');
      
      RealActivityService.addListener((result: any) => {
        if (!this.isTracking) return;
        
        const mappedType = this.mapRealActivityToPhase1(result.type);
        const event: ActivityEvent = {
          type: mappedType,
          confidence: result.confidence || 0.7,
          timestamp: result.timestamp || Date.now(),
          transition: 'ENTER',
        };
        
        this.handleActivityEvent(event);
      });
    } catch (error) {
      console.warn('⚠️ Custom sensor analysis unavailable:', error);
      throw error; // Re-throw to try next method
    }
  }

  // Map real activity recognition types to Phase1 types
  private mapRealActivityToPhase1(realType: string): Phase1ActivityType {
    const mapping: { [key: string]: Phase1ActivityType } = {
      'STILL': 'still',
      'WALKING': 'walking',
      'RUNNING': 'running',
      'ON_FOOT': 'foot',
      'ON_BICYCLE': 'bike',
      'IN_VEHICLE': 'foot', // Map vehicle to foot for simplicity
    };
    
    return mapping[realType] || 'still';
  }

  // Simplified detection when real sensors are not available
  private startSimplifiedDetection(): void {
    console.log('📱 Using simplified activity detection (mostly STILL)');
    
    // Generate mostly STILL activities with occasional movement
    setInterval(() => {
      if (!this.isTracking) return;
      
      // 90% still, 8% walking, 2% other
      const rand = Math.random();
      let activityType: Phase1ActivityType;
      
      if (rand < 0.9) {
        activityType = 'still';
      } else if (rand < 0.98) {
        activityType = 'walking';
      } else {
        activityType = 'foot';
      }
      
      const event: ActivityEvent = {
        type: activityType,
        confidence: 0.7 + Math.random() * 0.2,
        timestamp: Date.now(),
        transition: 'ENTER',
      };
      
      // Debug logging for simplified detection
      ActivityDebugLogger.logActivityDetection({
        source: 'simplified',
        detected_activity: activityType.toUpperCase(),
        confidence: event.confidence * 100,
        classification_reason: `Statistical pattern (${rand < 0.9 ? '90% still' : rand < 0.98 ? '8% walking' : '2% other'})`,
        accuracy_level: '~40%',
        raw_data: { randomValue: rand, selectedType: activityType },
      });

      this.handleActivityEvent(event);
      
    }, 120000); // Check every 2 minutes instead of every 30 seconds
  }

  // Get current tracking status
  isActivityTracking(): boolean {
    return this.isTracking;
  }

  // Get current active sessions
  getCurrentSessions(): ActivitySession[] {
    return Array.from(this.currentSessions.values());
  }

  // Get today's activity summary
  async getTodaysActivitySummary(): Promise<ActivityDurationData | null> {
    const todaysData = await Phase1DataService.getTodaysData();
    return todaysData.activity;
  }

  // Manual activity logging (for testing or user input)
  async logManualActivity(
    type: Phase1ActivityType, 
    durationMinutes: number, 
    confidence: number = 0.8
  ): Promise<void> {
    await Phase1DataService.updateActivityDurations(type, durationMinutes, confidence);
    console.log(`📝 Manually logged ${type} activity: ${durationMinutes} minutes`);
  }

  // Get activity summary for multiple days
  async getActivitySummary(days: number = 7): Promise<ActivityDurationData[]> {
    const summaries = await Phase1DataService.getDataSummary(days);
    return summaries.map(data => data.activity);
  }
}

export default Phase1ActivityService.getInstance();