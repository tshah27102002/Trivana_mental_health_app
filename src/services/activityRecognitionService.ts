/**
 * @deprecated USE ContinuousTrackingService INSTEAD.
 * This is a legacy wrapper. Activity data should be persisted via ContinuousTrackingService → SQLite.
 */
import { Platform } from 'react-native';
import RealActivityRecognitionService from './realActivityRecognitionService';
import UnlockTrackingService, { UnlockMetrics } from './unlockTrackingService';
import CallTrackingService, { CallMetrics } from './callTrackingService';
import SimpleLocationTrackingService, { LocationMetrics, PlaceClassification, ActivityState } from './simpleLocationTrackingService';
// Removed ActivityComparisonService - using sensor-only approach
// Removed native library services - using sensor-only approach

// Activity Recognition types based on I-HOPE model requirements
export interface ActivityData {
  uid: string;
  day: string;
  act_on_bike_ep_0: number;
  act_on_foot_ep_0: number;
  act_running_ep_0: number;
  act_still_ep_0: number;
  act_walking_ep_0: number;
  timestamp: number;
  // Phone unlock metrics
  unlock_count?: number;
  screen_time_duration?: number; // in milliseconds
  average_session_duration?: number; // in milliseconds
  // Call metrics
  call_count?: number;
  total_call_duration?: number; // in milliseconds
  incoming_calls?: number;
  outgoing_calls?: number;
  missed_calls?: number;
  average_call_duration?: number; // in milliseconds
  // Location metrics
  total_distance?: number; // in meters
  places_visited?: number;
  time_at_home?: number; // in minutes
  time_at_work?: number; // in minutes
  time_at_social?: number; // in minutes
  current_activity?: string; // 'still', 'walking', 'running', etc.
}

export interface ActivityRecognitionResult {
  type: 'IN_VEHICLE' | 'ON_BICYCLE' | 'ON_FOOT' | 'RUNNING' | 'STILL' | 'WALKING' | 'UNKNOWN';
  confidence: number;
  timestamp: number;
}


class ActivityRecognitionService {
  private isRunning = false;
  private userId: string = '';
  private isEmulator: boolean = false;
  private useRealSensors: boolean = true;
  private comparisonMode: boolean = false;
  private unlockTrackingService: UnlockTrackingService;
  private callTrackingService: typeof CallTrackingService;
  private locationTrackingService: SimpleLocationTrackingService;

  constructor() {
    this.isEmulator = this.detectEmulator();
    // Always use real sensors by default - force real sensor mode
    this.useRealSensors = true;
    this.unlockTrackingService = UnlockTrackingService.getInstance();
    this.callTrackingService = CallTrackingService;
    this.locationTrackingService = SimpleLocationTrackingService.getInstance();

    // console.log('🔬 ActivityRecognitionService initialized with REAL sensor support (forced mode)');
  }

  private detectEmulator(): boolean {
    // More robust emulator detection
    // Cast to any because Android-specific properties aren't in the base PlatformConstants type
    const constants = Platform.constants as any;
    const model = constants.Model || '';
    const brand = constants.Brand || '';
    const device = constants.Device || '';
    const manufacturer = constants.Manufacturer || '';
    const product = constants.Product || '';

    // console.log('📱 Device Info:', {
    //   OS: Platform.OS,
    //   Model: model,
    //   Brand: brand,
    //   Device: device,
    //   Manufacturer: manufacturer,
    //   Product: product,
    // });

    // Check for emulator indicators
    const emulatorIndicators = [
      model.toLowerCase().includes('sdk'),
      model.toLowerCase().includes('emulator'),
      brand.toLowerCase().includes('generic'),
      device.toLowerCase().includes('generic'),
      manufacturer.toLowerCase().includes('genymotion'),
      product.toLowerCase().includes('sdk'),
      product.toLowerCase().includes('emulator'),
    ];

    const isEmulator = Platform.OS === 'android' && emulatorIndicators.some(indicator => indicator);

    // console.log(`🔍 Emulator detection result: ${isEmulator}`);
    // console.log(`🔍 Indicators found: ${emulatorIndicators.filter(Boolean).length}/7`);

    // If no clear emulator indicators and on Android, assume real device
    const isRealDevice = Platform.OS === 'android' && !isEmulator;
    // console.log(`📱 Real device detected: ${isRealDevice}`);

    return isEmulator;
  }

  async initialize(userId: string): Promise<boolean> {
    this.userId = userId;

    // Test sensor availability first
    const sensorsAvailable = await this.testSensorAvailability();
    // console.log(`🔬 Sensors available: ${sensorsAvailable}`);

    // console.log(`🎯 Final mode: Real sensors: ${this.useRealSensors}, Mock: ${this.useMockData}`);

    // Always try real sensors first
    // console.log('🔬 Initializing ActivityRecognitionService with REAL sensors');
    const success = await RealActivityRecognitionService.initialize(userId);
    if (success) {
      await this.initializeDayData();

      // Initialize location tracking (optional - won't fail if location services unavailable)
      try {
        await this.locationTrackingService.initialize();
        // console.log('✅ Location tracking initialized');
      } catch (error) {
        // console.warn('⚠️  Location tracking initialization failed (continuing without location):', error);
      }

      // console.log('✅ Real sensors successfully initialized');
      // Auto-start activity recognition
      await this.startActivityRecognition();
      return true;
    } else {
      // console.warn('⚠️  Real sensors failed, but continuing with real sensor mode (forced)');
      await this.initializeDayData();
      // Try to start anyway
      await this.startActivityRecognition();
      return true;
    }

    return false;
  }

  private async testSensorAvailability(): Promise<boolean> {
    try {
      // Try to access sensors briefly to test availability
      const { accelerometer } = await import('react-native-sensors');

      return new Promise((resolve) => {
        let sensorWorking = false;

        const subscription = accelerometer.subscribe(
          () => {
            sensorWorking = true;
            subscription.unsubscribe();
            resolve(true);
          },
          () => {
            subscription.unsubscribe();
            resolve(false);
          }
        );

        // Timeout after 2 seconds
        setTimeout(() => {
          if (!sensorWorking) {
            subscription.unsubscribe();
            resolve(false);
          }
        }, 2000);
      });
    } catch (error) {
      console.log('❌ Sensor test failed:', error);
      return false;
    }
  }

  async startActivityRecognition(): Promise<boolean> {
    if (this.isRunning) {
      return false;
    }

    if (this.useRealSensors) {
      // Start sensor-based activity recognition
      RealActivityRecognitionService.addListener(this.handleActivityUpdate.bind(this));
      const sensorSuccess = await RealActivityRecognitionService.startActivityRecognition();

      if (sensorSuccess) {
        // Start location tracking
        try {
          await this.locationTrackingService.startTracking();
          // console.log('✅ Location tracking started');
        } catch (error) {
          // console.warn('⚠️  Location tracking start failed:', error);
        }

        this.isRunning = true;
        return true;
      } else {
        return false;
      }
    }


    return false;
  }

  async stopActivityRecognition(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    if (this.useRealSensors) {
      // Stop sensor-based service
      await RealActivityRecognitionService.stopActivityRecognition();
      RealActivityRecognitionService.removeAllListeners();

      // Stop location tracking
      try {
        await this.locationTrackingService.stopTracking();
        // console.log('✅ Location tracking stopped');
      } catch (error) {
        // console.warn('⚠️  Location tracking stop failed:', error);
      }
    }


    this.isRunning = false;
  }

  private async handleActivityUpdate(result: ActivityRecognitionResult): Promise<void> {
    // Activity updates from both sensor and library services
    // The individual services will log their own predictions
    // This just handles the unified result processing if needed
  }

  private async initializeDayData(): Promise<void> {
    // Mock service handles day data initialization
    // console.log('📊 Day data initialization handled by mock service');
  }

  // Public methods for data retrieval
  async getCurrentDayData(): Promise<ActivityData | null> {
    let activityData: ActivityData | null = null;

    if (this.useRealSensors) {
      activityData = await RealActivityRecognitionService.getCurrentDayData();
    }

    // Add unlock and call metrics to activity data
    if (activityData) {
      const unlockMetrics = await this.unlockTrackingService.getTodayUnlockMetrics();
      activityData.unlock_count = unlockMetrics.unlockCount;
      activityData.screen_time_duration = unlockMetrics.totalScreenTime;
      activityData.average_session_duration = unlockMetrics.averageSessionDuration;

      const callMetrics = await this.callTrackingService.getTodayCallMetrics();
      activityData.call_count = callMetrics.callCount;
      activityData.total_call_duration = callMetrics.totalCallDuration;
      activityData.incoming_calls = callMetrics.incomingCalls;
      activityData.outgoing_calls = callMetrics.outgoingCalls;
      activityData.missed_calls = callMetrics.missedCalls;
      activityData.average_call_duration = callMetrics.averageCallDuration;

      // Add location metrics to activity data
      try {
        const locationMetrics = await this.locationTrackingService.getTodayLocationMetrics();
        activityData.total_distance = locationMetrics.totalDistanceToday;
        activityData.places_visited = locationMetrics.placesVisited;
        activityData.time_at_home = locationMetrics.timeAtHome;
        activityData.time_at_work = locationMetrics.timeAtWork;
        activityData.time_at_social = locationMetrics.timeAtSocial;

        const currentActivity = this.locationTrackingService.getCurrentActivity();
        activityData.current_activity = currentActivity?.activity || 'unknown';
      } catch (error) {
        console.warn('Failed to get location metrics:', error);
      }
    }

    return activityData;
  }

  async getActivityDataForDate(date: string): Promise<ActivityData | null> {
    let activityData: ActivityData | null = null;

    if (this.useRealSensors) {
      activityData = await RealActivityRecognitionService.getActivityDataForDate(date);
    }

    // Add unlock and call metrics for the specific date
    if (activityData) {
      const dateObj = new Date(date);
      const startOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 0, 0, 0);
      const endOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 23, 59, 59);

      const unlockMetrics = await this.unlockTrackingService.getUnlockMetrics(startOfDay, endOfDay);
      activityData.unlock_count = unlockMetrics.unlockCount;
      activityData.screen_time_duration = unlockMetrics.totalScreenTime;
      activityData.average_session_duration = unlockMetrics.averageSessionDuration;

      const callMetrics = await this.callTrackingService.getCallMetrics(startOfDay, endOfDay);
      activityData.call_count = callMetrics.callCount;
      activityData.total_call_duration = callMetrics.totalCallDuration;
      activityData.incoming_calls = callMetrics.incomingCalls;
      activityData.outgoing_calls = callMetrics.outgoingCalls;
      activityData.missed_calls = callMetrics.missedCalls;
      activityData.average_call_duration = callMetrics.averageCallDuration;
    }

    return activityData;
  }

  async getActivityDataRange(startDate: string, endDate: string): Promise<ActivityData[]> {
    let activityDataArray: ActivityData[] = [];

    if (this.useRealSensors) {
      activityDataArray = await RealActivityRecognitionService.getActivityDataRange(startDate, endDate);
    }

    // Add unlock and call metrics for each day in the range
    for (const activityData of activityDataArray) {
      const dateObj = new Date(activityData.day);
      const startOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 0, 0, 0);
      const endOfDay = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 23, 59, 59);

      const unlockMetrics = await this.unlockTrackingService.getUnlockMetrics(startOfDay, endOfDay);
      activityData.unlock_count = unlockMetrics.unlockCount;
      activityData.screen_time_duration = unlockMetrics.totalScreenTime;
      activityData.average_session_duration = unlockMetrics.averageSessionDuration;

      const callMetrics = await this.callTrackingService.getCallMetrics(startOfDay, endOfDay);
      activityData.call_count = callMetrics.callCount;
      activityData.total_call_duration = callMetrics.totalCallDuration;
      activityData.incoming_calls = callMetrics.incomingCalls;
      activityData.outgoing_calls = callMetrics.outgoingCalls;
      activityData.missed_calls = callMetrics.missedCalls;
      activityData.average_call_duration = callMetrics.averageCallDuration;
    }

    return activityDataArray;
  }

  async clearAllData(): Promise<void> {
    if (this.useRealSensors) {
      await RealActivityRecognitionService.clearAllData();
    }
  }

  isServiceRunning(): boolean {
    return this.isRunning;
  }

  // Method to export data in I-HOPE format
  async exportDataForIHOPE(startDate?: string, endDate?: string): Promise<ActivityData[]> {
    if (this.useRealSensors) {
      return await RealActivityRecognitionService.exportDataForIHOPE(startDate, endDate);
    }
    return [];
  }



  isRealSensorsEnabled(): boolean {
    return this.useRealSensors;
  }

  isEmulatorDetected(): boolean {
    return this.isEmulator;
  }

  // Real sensor status methods
  getSensorStatus(): { accelerometer: boolean; gyroscope: boolean } | null {
    if (this.useRealSensors) {
      return RealActivityRecognitionService.getSensorStatus();
    }
    return null;
  }

  getCurrentBufferSizes(): { accelerometer: number; gyroscope: number } | null {
    if (this.useRealSensors) {
      return RealActivityRecognitionService.getCurrentBufferSizes();
    }
    return null;
  }

  // Manual override methods for testing
  async forceRealSensorMode(): Promise<boolean> {
    console.log('🔄 Forcing real sensor mode...');

    // Stop current service
    if (this.isRunning) {
      await this.stopActivityRecognition();
    }

    // Force real sensor mode
    this.useRealSensors = true;
    this.isEmulator = false;

    // Test if sensors actually work
    const sensorsWork = await this.testSensorAvailability();
    if (!sensorsWork) {
      console.log('❌ Sensors not available, cannot force real mode');
      return false;
    }

    // Reinitialize with real sensors
    const success = await RealActivityRecognitionService.initialize(this.userId);
    if (success) {
      console.log('✅ Successfully forced real sensor mode');
      return true;
    } else {
      console.log('❌ Failed to initialize real sensors');
      return false;
    }
  }


  getDebugInfo(): any {
    return {
      isEmulator: this.isEmulator,
      useRealSensors: this.useRealSensors,
      isRunning: this.isRunning,
      platform: Platform.OS,
      platformConstants: Platform.constants,
    };
  }

  // Unlock tracking specific methods
  async getUnlockTrackingPermissionStatus() {
    return await this.unlockTrackingService.checkPermission();
  }

  async requestUnlockTrackingPermission(): Promise<boolean> {
    return await this.unlockTrackingService.requestPermission();
  }

  async getTodayUnlockMetrics(): Promise<UnlockMetrics> {
    return await this.unlockTrackingService.getTodayUnlockMetrics();
  }

  async getWeeklyUnlockMetrics(): Promise<UnlockMetrics> {
    return await this.unlockTrackingService.getWeeklyUnlockMetrics();
  }

  async getUnlockMetricsForDateRange(startDate: Date, endDate: Date): Promise<UnlockMetrics> {
    return await this.unlockTrackingService.getUnlockMetrics(startDate, endDate);
  }

  formatScreenTime(milliseconds: number): string {
    return this.unlockTrackingService.formatScreenTime(milliseconds);
  }

  isUnlockTrackingActive(): boolean {
    // For now, return true if the activity recognition service is running
    // This indicates that unlock tracking is available
    return this.isRunning;
  }

  // Call tracking specific methods
  async getCallTrackingPermissionStatus() {
    return await this.callTrackingService.checkPermissions();
  }

  async requestCallTrackingPermissions(): Promise<boolean> {
    return await this.callTrackingService.requestPermissions();
  }

  async getTodayCallMetrics(): Promise<CallMetrics> {
    return await this.callTrackingService.getTodayCallMetrics();
  }

  async getWeeklyCallMetrics(): Promise<CallMetrics> {
    return await this.callTrackingService.getWeeklyCallMetrics();
  }

  async getCallMetricsForDateRange(startDate: Date, endDate: Date): Promise<CallMetrics> {
    return await this.callTrackingService.getCallMetrics(startDate, endDate);
  }

  async getRecentCallLogs(limit: number = 10) {
    return await this.callTrackingService.getRecentCallLogs(limit);
  }

  startCallDetection(onCallEvent?: (event: string, phoneNumber?: string) => void): boolean {
    return this.callTrackingService.startCallDetection(onCallEvent);
  }

  stopCallDetection(): void {
    this.callTrackingService.stopCallDetection();
  }

  isCallDetectionActive(): boolean {
    return this.callTrackingService.isCallDetectionActive();
  }

  formatCallDuration(milliseconds: number): string {
    return this.callTrackingService.formatDuration(milliseconds);
  }

  // Location tracking specific methods
  async getLocationPermissionStatus() {
    return await this.locationTrackingService.checkPermissions();
  }

  async requestLocationPermissions(): Promise<boolean> {
    return await this.locationTrackingService.requestPermissions();
  }

  async getTodayLocationMetrics(): Promise<LocationMetrics> {
    return await this.locationTrackingService.getTodayLocationMetrics();
  }

  async getCurrentLocation() {
    return await this.locationTrackingService.getCurrentLocation();
  }

  getCurrentActivity(): ActivityState | null {
    return this.locationTrackingService.getCurrentActivity();
  }

  getKnownPlaces(): PlaceClassification[] {
    return this.locationTrackingService.getPlaces();
  }

  async updatePlace(placeId: string, updates: Partial<PlaceClassification>): Promise<boolean> {
    return await this.locationTrackingService.updatePlace(placeId, updates);
  }

  async addGeofence(place: PlaceClassification): Promise<boolean> {
    return await this.locationTrackingService.addGeofence(place);
  }

  async removeGeofence(placeId: string): Promise<boolean> {
    return await this.locationTrackingService.removeGeofence(placeId);
  }

  async getLocationDebugInfo() {
    return await this.locationTrackingService.getDebugInfo();
  }

  // Activity Recognition Comparison Methods

  async startComparisonMode(): Promise<boolean> {
    if (this.comparisonMode) {
      console.log('⚠️ Comparison mode already active');
      return true;
    }

    console.log('\n🏁 ENABLING ACTIVITY RECOGNITION COMPARISON MODE');
    console.log('═'.repeat(80));
    console.log('🔬 This will run multiple activity recognition methods simultaneously');
    console.log('📊 Methods will be compared for accuracy, latency, and battery impact');
    console.log('⚠️  WARNING: This may increase battery consumption');
    console.log('═'.repeat(80));

    // Stop current single-method tracking if running
    if (this.isRunning) {
      console.log('🔄 Stopping single-method tracking to start comparison mode...');
      await this.stopActivityRecognition();
    }

    // Comparison service removed - using sensor-only approach
    this.comparisonMode = false;
    this.isRunning = true;
    console.log('✅ SENSOR-ONLY MODE ACTIVATED');
    return true;
  }

  async stopComparisonMode(): Promise<void> {
    if (!this.comparisonMode) {
      console.log('ℹ️ Comparison mode not active');
      return;
    }

    console.log('\n🛑 STOPPING COMPARISON MODE');
    // ActivityComparisonService removed - using sensor-only approach

    this.comparisonMode = false;
    this.isRunning = false;

    console.log('✅ Comparison mode stopped');
    console.log('📊 Final performance summary should be displayed above');
  }

  isComparisonModeActive(): boolean {
    return this.comparisonMode;
  }

  getComparisonResults() {
    return []; // ActivityComparisonService removed - using sensor-only approach
  }

  getComparisonPerformanceStats() {
    return {}; // ActivityComparisonService removed - using sensor-only approach
  }

  // Individual service access methods for advanced users
  // NOTE: NativeActivityRecognitionAPIService and MotionActivityTrackerService
  // were removed in the sensor-only refactor. These stubs keep the public API.

  async startNativeAPIOnly(): Promise<boolean> {
    console.log('⚠️ NativeActivityRecognitionAPIService removed — using sensor-only approach');
    return false;
  }

  async startMotionTrackerOnly(): Promise<boolean> {
    console.log('⚠️ MotionActivityTrackerService removed — using sensor-only approach');
    return false;
  }

  getNativeAPIStatus() {
    return { available: false, reason: 'removed — sensor-only approach' };
  }

  getMotionTrackerStatus() {
    return { available: false, reason: 'removed — sensor-only approach' };
  }

  getNativeAPITechnicalInfo(): string {
    return 'NativeActivityRecognitionAPIService removed — using sensor-only approach';
  }

  getMotionTrackerTechnicalInfo(): string {
    return 'MotionActivityTrackerService removed — using sensor-only approach';
  }

  // Enhanced debug info including all services
  getEnhancedDebugInfo(): any {
    return {
      main: this.getDebugInfo(),
      comparisonMode: this.comparisonMode,
      nativeAPI: this.getNativeAPIStatus(),
      motionTracker: this.getMotionTrackerStatus(),
      comparison: this.comparisonMode ? {
        results: 0,
        performance: {},
      } : null,
      location: this.locationTrackingService.getCurrentActivity(),
    };
  }
}

export default new ActivityRecognitionService();