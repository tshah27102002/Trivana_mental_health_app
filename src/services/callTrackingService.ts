import { Platform, PermissionsAndroid } from 'react-native';

// Simplified call tracking service
// Note: Full call tracking requires complex native modules that may not be stable
// This provides a basic framework for manual call event tracking

export interface CallMetrics {
  callCount: number;
  totalCallDuration: number; // in milliseconds
  incomingCalls: number;
  outgoingCalls: number;
  missedCalls: number;
  averageCallDuration: number;
}

export interface CallEvent {
  id: string;
  phoneNumber?: string;
  timestamp: number;
  duration: number; // in milliseconds
  type: 'INCOMING' | 'OUTGOING' | 'MISSED';
}

export interface CallTrackingPermissions {
  callLogGranted: boolean;
  phoneStateGranted: boolean;
  canRequest: boolean;
}

class CallTrackingService {
  private static instance: CallTrackingService;
  private callEvents: CallEvent[] = [];
  private isInitialized = false;
  private isMonitoring = false;

  private constructor() {}

  public static getInstance(): CallTrackingService {
    if (!CallTrackingService.instance) {
      CallTrackingService.instance = new CallTrackingService();
    }
    return CallTrackingService.instance;
  }

  // Initialize call tracking (simplified)
  async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;

    try {
      console.log('📞 CallTrackingService initialized (simplified mode)');
      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize call tracking:', error);
      return false;
    }
  }

  // Check permissions (simplified)
  async checkPermissions(): Promise<CallTrackingPermissions> {
    if (Platform.OS !== 'android') {
      return { callLogGranted: false, phoneStateGranted: false, canRequest: false };
    }

    try {
      const callLogPermission = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
      const phoneStatePermission = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE);

      return {
        callLogGranted: callLogPermission,
        phoneStateGranted: phoneStatePermission,
        canRequest: !callLogPermission || !phoneStatePermission
      };
    } catch (error) {
      console.error('❌ Error checking call tracking permissions:', error);
      return { callLogGranted: false, phoneStateGranted: false, canRequest: false };
    }
  }

  // Request permissions
  async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return false;
    }

    try {
      const grants = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
        PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      ]);

      const callLogGranted = grants[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG] === PermissionsAndroid.RESULTS.GRANTED;
      const phoneStateGranted = grants[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] === PermissionsAndroid.RESULTS.GRANTED;

      return callLogGranted && phoneStateGranted;
    } catch (error) {
      console.error('❌ Error requesting call tracking permissions:', error);
      return false;
    }
  }

  // Manually add call event (for testing or manual logging)
  addCallEvent(event: Omit<CallEvent, 'id'>): void {
    const callEvent: CallEvent = {
      ...event,
      id: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
    
    this.callEvents.push(callEvent);
    
    // Keep only last 100 call events
    if (this.callEvents.length > 100) {
      this.callEvents = this.callEvents.slice(-100);
    }
    
    console.log('📞 Call event added:', callEvent.type, callEvent.duration + 'ms');
  }

  // Get call metrics for a time period
  getCallMetrics(startTime: number = 0, endTime: number = Date.now()): CallMetrics {
    const filteredCalls = this.callEvents.filter(
      call => call.timestamp >= startTime && call.timestamp <= endTime
    );

    const metrics: CallMetrics = {
      callCount: filteredCalls.length,
      totalCallDuration: filteredCalls.reduce((sum, call) => sum + call.duration, 0),
      incomingCalls: filteredCalls.filter(call => call.type === 'INCOMING').length,
      outgoingCalls: filteredCalls.filter(call => call.type === 'OUTGOING').length,
      missedCalls: filteredCalls.filter(call => call.type === 'MISSED').length,
      averageCallDuration: 0
    };

    // Calculate average duration for non-missed calls
    const answeredCalls = filteredCalls.filter(call => call.type !== 'MISSED' && call.duration > 0);
    if (answeredCalls.length > 0) {
      metrics.averageCallDuration = answeredCalls.reduce((sum, call) => sum + call.duration, 0) / answeredCalls.length;
    }

    return metrics;
  }

  // Get today's call metrics
  getTodayMetrics(): CallMetrics {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.getCallMetrics(today.getTime());
  }

  // Start monitoring 
  async startMonitoring(): Promise<boolean> {
    try {
      const permissions = await this.checkPermissions();
      if (!permissions.callLogGranted || !permissions.phoneStateGranted) {
        console.warn('⚠️ Call tracking permissions not granted - will work in limited mode');
      }

      this.isMonitoring = true;
      console.log('📞 Call monitoring started');
      return true;
    } catch (error) {
      console.error('❌ Failed to start call monitoring:', error);
      return false;
    }
  }

  // Auto-start call tracking for the app
  async startCallTracking(): Promise<boolean> {
    await this.initialize();
    return await this.startMonitoring();
  }

  // Stop monitoring
  async stopMonitoring(): Promise<void> {
    this.isMonitoring = false;
    console.log('📞 Call monitoring stopped');
  }

  // Clear call data
  clearCallData(): void {
    this.callEvents = [];
    console.log('🗑️ Call tracking data cleared');
  }

  // Get status
  getStatus(): {
    initialized: boolean;
    monitoring: boolean;
    callEventsCount: number;
    lastCallTime: number | null;
  } {
    const lastCall = this.callEvents.length > 0 ? this.callEvents[this.callEvents.length - 1] : null;
    
    return {
      initialized: this.isInitialized,
      monitoring: this.isMonitoring,
      callEventsCount: this.callEvents.length,
      lastCallTime: lastCall ? lastCall.timestamp : null
    };
  }

  // Export call data
  exportCallData(): CallEvent[] {
    return [...this.callEvents];
  }

  // Additional methods expected by activityRecognitionService
  async getTodayCallMetrics(): Promise<CallMetrics> {
    return this.getTodayMetrics();
  }

  async getWeeklyCallMetrics(): Promise<CallMetrics> {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return this.getCallMetrics(weekAgo.getTime());
  }

  async getRecentCallLogs(limit: number = 10): Promise<CallEvent[]> {
    return this.callEvents.slice(-limit);
  }

  startCallDetection(onCallEvent?: (event: CallEvent) => void): boolean {
    this.isMonitoring = true;
    console.log('📞 Call detection started');
    return true;
  }

  stopCallDetection(): void {
    this.isMonitoring = false;
    console.log('📞 Call detection stopped');
  }

  isCallDetectionActive(): boolean {
    return this.isMonitoring;
  }

  formatDuration(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}

// Create and export singleton instance
const callTrackingServiceInstance = new CallTrackingService();

// Export both class (for typing) and instance (for use)
export { CallTrackingService };
export default callTrackingServiceInstance;