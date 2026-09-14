import { Platform, AppState, AppStateStatus } from 'react-native';
import Phase1DataService, { Phase1Data } from './phase1DataService';
import SimpleLocationService from './simpleLocationService';
import POICategorizationService from './poiCategorizationService';
import Phase1ActivityService from './phase1ActivityService';

// Phase 1 tracking status
export interface Phase1Status {
  initialized: boolean;
  tracking: boolean;
  permissions: {
    location: boolean;
    activity: boolean;
    background: boolean;
  };
  services: {
    dataService: boolean;
    locationService: boolean;
    activityService: boolean;
    poiService: boolean;
  };
  uid: string | null;
  platform: string;
  currentDay: string;
}

// Phase 1 configuration
export interface Phase1Config {
  googlePlacesApiKey?: string;
  enableLocationTracking: boolean;
  enableActivityTracking: boolean;
  enablePOICategorization: boolean;
  dataProcessingInterval: number; // minutes
  autoStart: boolean;
}

// Phase 1 summary data for display
export interface Phase1Summary {
  today: Phase1Data;
  status: Phase1Status;
  locationSummary: {
    totalVisits: number;
    topLocation: string;
    dwellTime: number;
  };
  activitySummary: {
    totalActiveMinutes: number;
    topActivity: string;
    sedentaryTime: number;
  };
}

class Phase1Manager {
  private static instance: Phase1Manager;
  private config: Phase1Config;
  private initialized = false;
  private tracking = false;
  private appStateSubscription: any = null;
  private processingTimer: NodeJS.Timeout | null = null;

  static getInstance(): Phase1Manager {
    if (!Phase1Manager.instance) {
      Phase1Manager.instance = new Phase1Manager();
    }
    return Phase1Manager.instance;
  }

  constructor() {
    this.config = {
      enableLocationTracking: true,
      enableActivityTracking: true,
      enablePOICategorization: true,
      dataProcessingInterval: 30, // 30 minutes
      autoStart: true, // Auto-start by default
    };
  }

  // Initialize Phase 1 data collection
  async initialize(config?: Partial<Phase1Config>): Promise<boolean> {
    if (this.initialized) return true;

    try {
      // Update configuration
      this.config = { ...this.config, ...config };

      // Phase 1 Manager initializing

      // Initialize core data service
      await Phase1DataService.initialize();

      // Initialize POI categorization
      if (this.config.enablePOICategorization) {
        POICategorizationService.initialize(this.config.googlePlacesApiKey);
      }

      // Initialize location service
      if (this.config.enableLocationTracking) {
        const locationInitialized = await SimpleLocationService.initialize();
        if (!locationInitialized) {
          console.warn('⚠️ Location service failed to initialize');
        }
      }

      // Initialize activity service
      if (this.config.enableActivityTracking) {
        const activityInitialized = await Phase1ActivityService.initialize();
        if (!activityInitialized) {
          console.warn('⚠️ Activity service failed to initialize');
        }
      }

      // Set up app state monitoring
      this.setupAppStateMonitoring();

      // Set up periodic data processing
      this.setupDataProcessing();

      this.initialized = true;
      // Phase 1 Manager initialized

      // Auto-start if configured
      if (this.config.autoStart) {
        await this.startTracking();
      }

      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Phase 1 Manager:', error);
      return false;
    }
  }

  // Start all Phase 1 tracking
  async startTracking(): Promise<boolean> {
    if (!this.initialized) {
      console.error('❌ Phase 1 Manager not initialized');
      return false;
    }

    if (this.tracking) {
      console.log('ℹ️ Phase 1 tracking already active');
      return true;
    }

    try {
      console.log('🚀 Starting Phase 1 tracking...');

      let allSuccessful = true;

      // Start location tracking
      if (this.config.enableLocationTracking) {
        const locationStarted = await SimpleLocationService.startTracking();
        if (!locationStarted) {
          console.warn('⚠️ Failed to start location tracking');
          allSuccessful = false;
        }
      }

      // Start activity tracking
      if (this.config.enableActivityTracking) {
        const activityStarted = await Phase1ActivityService.startTracking();
        if (!activityStarted) {
          console.warn('⚠️ Failed to start activity tracking');
          allSuccessful = false;
        }
      }

      this.tracking = allSuccessful;

      if (allSuccessful) {
        console.log('✅ Phase 1 tracking started successfully');
      } else {
        console.warn('⚠️ Phase 1 tracking started with some failures');
      }

      return allSuccessful;
    } catch (error) {
      console.error('❌ Failed to start Phase 1 tracking:', error);
      return false;
    }
  }

  // Stop all Phase 1 tracking
  async stopTracking(): Promise<void> {
    if (!this.tracking) {
      console.log('ℹ️ Phase 1 tracking not active');
      return;
    }

    try {
      console.log('🛑 Stopping Phase 1 tracking...');

      // Stop location tracking
      if (this.config.enableLocationTracking) {
        await SimpleLocationService.stopTracking();
      }

      // Stop activity tracking
      if (this.config.enableActivityTracking) {
        await Phase1ActivityService.stopTracking();
      }

      // Process any remaining data
      await this.processCurrentData();

      this.tracking = false;
      console.log('✅ Phase 1 tracking stopped');
    } catch (error) {
      console.error('❌ Failed to stop Phase 1 tracking:', error);
    }
  }

  // Get current tracking status
  async getStatus(): Promise<Phase1Status> {
    const status: Phase1Status = {
      initialized: this.initialized,
      tracking: this.tracking,
      permissions: {
        location: false,
        activity: false,
        background: false,
      },
      services: {
        dataService: Phase1DataService.isInitialized(),
        locationService: SimpleLocationService.isLocationTracking(),
        activityService: Phase1ActivityService.isActivityTracking(),
        poiService: true, // POI service is always available
      },
      uid: Phase1DataService.getUID(),
      platform: Platform.OS,
      currentDay: new Date().toISOString().split('T')[0],
    };

    // Check permissions
    try {
      status.permissions.location = (await SimpleLocationService.getPermissionStatus()) === 3; // AUTHORIZED_ALWAYS
      status.permissions.activity = await Phase1ActivityService.checkPermissions();
      status.permissions.background = status.permissions.location; // Background depends on location
    } catch (error) {
      console.warn('⚠️ Failed to check permissions:', error);
    }

    return status;
  }

  // Get today's summary
  async getTodaySummary(): Promise<Phase1Summary> {
    const todaysData = await Phase1DataService.getTodaysData();
    const status = await this.getStatus();

    // Calculate location summary
    const locationSummary = {
      totalVisits: todaysData.location.visits_count,
      topLocation: this.getTopLocationBucket(todaysData),
      dwellTime: this.getTotalDwellTime(todaysData),
    };

    // Calculate activity summary
    const activitySummary = {
      totalActiveMinutes: this.getTotalActiveMinutes(todaysData),
      topActivity: this.getTopActivity(todaysData),
      sedentaryTime: todaysData.activity.act_still_ep_0,
    };

    return {
      today: todaysData,
      status,
      locationSummary,
      activitySummary,
    };
  }

  // Export all Phase 1 data
  async exportData(): Promise<string> {
    return await Phase1DataService.exportToCSV();
  }

  // Clear all Phase 1 data
  async clearAllData(): Promise<void> {
    await Phase1DataService.clearAllData();
    POICategorizationService.clearCache();
    console.log('🗑️ All Phase 1 data cleared');
  }

  // Set home location for better categorization
  async setHomeLocation(latitude: number, longitude: number): Promise<void> {
    await SimpleLocationService.setHomeLocation(latitude, longitude);
    await POICategorizationService.setManualCategory(latitude, longitude, 'home', 100);
    // Home location configured
  }

  // Update configuration
  updateConfig(newConfig: Partial<Phase1Config>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('⚙️ Phase 1 configuration updated:', this.config);
  }

  // Set up app state monitoring
  private setupAppStateMonitoring(): void {
    this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange.bind(this));
  }

  // Handle app state changes
  private async handleAppStateChange(nextAppState: AppStateStatus): Promise<void> {
    console.log('📱 App state changed to:', nextAppState);

    if (nextAppState === 'background' || nextAppState === 'inactive') {
      // App going to background - ensure tracking continues
      if (this.tracking) {
        console.log('📱 App backgrounded - Phase 1 tracking continues');
        await this.processCurrentData();
      }
    } else if (nextAppState === 'active') {
      // App coming to foreground - check services
      if (this.tracking) {
        console.log('📱 App foregrounded - checking Phase 1 services');
        // Services should already be running, just log status
        const status = await this.getStatus();
        console.log('📊 Phase 1 status after foreground:', status);
      }
    }
  }

  // Set up periodic data processing
  private setupDataProcessing(): void {
    if (this.processingTimer) {
      clearInterval(this.processingTimer);
    }

    const intervalMs = this.config.dataProcessingInterval * 60 * 1000;
    this.processingTimer = setInterval(() => {
      this.processCurrentData().catch(error => {
        console.error('❌ Periodic data processing failed:', error);
      });
    }, intervalMs);

    console.log(`⏰ Data processing scheduled every ${this.config.dataProcessingInterval} minutes`);
  }

  // Process current data (cleanup, aggregation, etc.)
  private async processCurrentData(): Promise<void> {
    try {
      console.log('📊 Processing current Phase 1 data...');

      // Get today's data to trigger any pending calculations
      const todaysData = await Phase1DataService.getTodaysData();

      // Log current status
      console.log('📊 Today\'s data summary:', {
        uid: todaysData.basic.uid,
        day: todaysData.basic.day,
        visits: todaysData.location.visits_count,
        activities: {
          walking: todaysData.activity.act_walking_ep_0,
          running: todaysData.activity.act_running_ep_0,
          biking: todaysData.activity.act_on_bike_ep_0,
          still: todaysData.activity.act_still_ep_0,
        },
      });
    } catch (error) {
      console.error('❌ Failed to process current data:', error);
    }
  }

  // Helper: Get top location bucket by duration
  private getTopLocationBucket(data: Phase1Data): string {
    const durations = {
      home: data.location.loc_home_dur,
      leisure: data.location.loc_leisure_dur,
      social: data.location.loc_social_dur,
      study: data.location.loc_study_dur,
      workout: data.location.loc_workout_dur,
      other_dorm: data.location.loc_other_dorm_dur,
      self_dorm: data.location.loc_self_dorm_dur,
    };

    const topEntry = Object.entries(durations).reduce((max, current) => 
      current[1] > max[1] ? current : max
    );

    return topEntry[0];
  }

  // Helper: Get total dwell time
  private getTotalDwellTime(data: Phase1Data): number {
    return data.location.loc_home_dur +
           data.location.loc_leisure_dur +
           data.location.loc_social_dur +
           data.location.loc_study_dur +
           data.location.loc_workout_dur +
           data.location.loc_other_dorm_dur +
           data.location.loc_self_dorm_dur;
  }

  // Helper: Get total active minutes
  private getTotalActiveMinutes(data: Phase1Data): number {
    return data.activity.act_walking_ep_0 +
           data.activity.act_running_ep_0 +
           data.activity.act_on_bike_ep_0 +
           data.activity.act_on_foot_ep_0;
  }

  // Helper: Get top activity by duration
  private getTopActivity(data: Phase1Data): string {
    const activities = {
      walking: data.activity.act_walking_ep_0,
      running: data.activity.act_running_ep_0,
      biking: data.activity.act_on_bike_ep_0,
      foot: data.activity.act_on_foot_ep_0,
      still: data.activity.act_still_ep_0,
    };

    const topEntry = Object.entries(activities).reduce((max, current) => 
      current[1] > max[1] ? current : max
    );

    return topEntry[0];
  }

  // Cleanup
  async cleanup(): Promise<void> {
    if (this.appStateSubscription) {
      this.appStateSubscription?.remove();
      this.appStateSubscription = null;
    }

    if (this.processingTimer) {
      clearInterval(this.processingTimer);
      this.processingTimer = null;
    }

    await this.stopTracking();
    this.initialized = false;
    console.log('🧹 Phase 1 Manager cleaned up');
  }
}

export default Phase1Manager.getInstance();