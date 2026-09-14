import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { nanoid } from 'nanoid/non-secure';

// Basic tracking data types
export interface BasicTrackingData {
  uid: string;
  is_ios: boolean;
  day: string; // YYYY-MM-DD format
  timestamp: number;
}

// Location bucket types based on your plan
export type LocationBucket = 
  | 'home'
  | 'leisure' 
  | 'other_dorm'
  | 'self_dorm'
  | 'social'
  | 'study'
  | 'workout';

// Location duration data
export interface LocationDurationData {
  uid: string;
  day: string;
  loc_home_dur: number;
  loc_leisure_dur: number;
  loc_other_dorm_dur: number;
  loc_self_dorm_dur: number;
  loc_social_dur: number;
  loc_study_dur: number;
  loc_workout_dur: number;
  visits_count: number;
  dwell_locations: DwellLocation[];
}

// Dwell/visit location data
export interface DwellLocation {
  latitude: number;
  longitude: number;
  address?: string;
  poi_category?: string;
  bucket: LocationBucket;
  start_time: number;
  end_time: number;
  duration_minutes: number;
  confidence: number;
}

// Activity data (enhanced version of existing)
export interface ActivityDurationData {
  uid: string;
  day: string;
  act_on_bike_ep_0: number;
  act_on_foot_ep_0: number;
  act_running_ep_0: number;
  act_still_ep_0: number;
  act_walking_ep_0: number;
  confidence_scores: {
    bike: number;
    foot: number;
    running: number;
    still: number;
    walking: number;
  };
}

// Combined Phase 1 data structure
export interface Phase1Data {
  basic: BasicTrackingData;
  location: LocationDurationData;
  activity: ActivityDurationData;
  created_at: number;
  updated_at: number;
}

class Phase1DataService {
  private static instance: Phase1DataService;
  private uid: string | null = null;
  private initialized = false;

  static getInstance(): Phase1DataService {
    if (!Phase1DataService.instance) {
      Phase1DataService.instance = new Phase1DataService();
    }
    return Phase1DataService.instance;
  }

  // Initialize the service and generate/retrieve UID
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      // Generate or retrieve app-scoped UID
      this.uid = await this.getOrCreateUID();
      this.initialized = true;
      // Phase1DataService initialized
    } catch (error) {
      console.error('❌ Failed to initialize Phase1DataService:', error);
      throw error;
    }
  }

  // Generate app-scoped UUID at first run
  private async getOrCreateUID(): Promise<string> {
    const STORAGE_KEY = 'trivana_app_uid';
    
    try {
      let uid = await AsyncStorage.getItem(STORAGE_KEY);
      
      if (!uid) {
        // Generate new UID using nanoid (URL-safe, shorter than uuid)
        uid = nanoid(21); // 21 chars = 132 bits entropy, collision-resistant
        await AsyncStorage.setItem(STORAGE_KEY, uid);
        // Generated new app UID
      } else {
        // Retrieved existing app UID
      }
      
      return uid;
    } catch (error) {
      console.error('❌ Failed to get/create UID:', error);
      // Fallback to timestamp-based UID if storage fails
      return `trivana_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
  }

  // Get current day in YYYY-MM-DD format
  private getCurrentDay(): string {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }

  // Generate basic tracking data
  generateBasicTrackingData(): BasicTrackingData {
    if (!this.uid) {
      throw new Error('Phase1DataService not initialized');
    }

    return {
      uid: this.uid,
      is_ios: Platform.OS === 'ios',
      day: this.getCurrentDay(),
      timestamp: Date.now(),
    };
  }

  // Initialize empty location duration data for a day
  initializeLocationData(customDay?: string): LocationDurationData {
    if (!this.uid) {
      throw new Error('Phase1DataService not initialized');
    }

    return {
      uid: this.uid,
      day: customDay || this.getCurrentDay(),
      loc_home_dur: 0,
      loc_leisure_dur: 0,
      loc_other_dorm_dur: 0,
      loc_self_dorm_dur: 0,
      loc_social_dur: 0,
      loc_study_dur: 0,
      loc_workout_dur: 0,
      visits_count: 0,
      dwell_locations: [],
    };
  }

  // Initialize empty activity data for a day
  initializeActivityData(customDay?: string): ActivityDurationData {
    if (!this.uid) {
      throw new Error('Phase1DataService not initialized');
    }

    return {
      uid: this.uid,
      day: customDay || this.getCurrentDay(),
      act_on_bike_ep_0: 0,
      act_on_foot_ep_0: 0,
      act_running_ep_0: 0,
      act_still_ep_0: 0,
      act_walking_ep_0: 0,
      confidence_scores: {
        bike: 0,
        foot: 0,
        running: 0,
        still: 0,
        walking: 0,
      },
    };
  }

  // Save Phase 1 data to storage
  async savePhase1Data(data: Phase1Data): Promise<void> {
    const storageKey = `phase1_data_${data.basic.day}`;
    
    try {
      const dataWithTimestamp = {
        ...data,
        updated_at: Date.now(),
      };
      
      await AsyncStorage.setItem(storageKey, JSON.stringify(dataWithTimestamp));
      console.log('✅ Phase 1 data saved for day:', data.basic.day);
    } catch (error) {
      console.error('❌ Failed to save Phase 1 data:', error);
      throw error;
    }
  }

  // Load Phase 1 data for a specific day
  async loadPhase1Data(day?: string): Promise<Phase1Data | null> {
    const targetDay = day || this.getCurrentDay();
    const storageKey = `phase1_data_${targetDay}`;
    
    try {
      const savedData = await AsyncStorage.getItem(storageKey);
      
      if (savedData) {
        const parsed = JSON.parse(savedData) as Phase1Data;
        console.log('📊 Loaded Phase 1 data for day:', targetDay);
        return parsed;
      }
      
      return null;
    } catch (error) {
      console.error('❌ Failed to load Phase 1 data:', error);
      return null;
    }
  }

  // Get or create today's Phase 1 data structure
  async getTodaysData(): Promise<Phase1Data> {
    const today = this.getCurrentDay();
    
    let existingData = await this.loadPhase1Data(today);
    
    if (!existingData) {
      // Create new data structure for today
      existingData = {
        basic: this.generateBasicTrackingData(),
        location: this.initializeLocationData(today),
        activity: this.initializeActivityData(today),
        created_at: Date.now(),
        updated_at: Date.now(),
      };
      
      await this.savePhase1Data(existingData);
      console.log('🆕 Created new Phase 1 data for today:', today);
    }
    
    return existingData;
  }

  // Update activity durations
  async updateActivityDurations(
    activityType: keyof ActivityDurationData['confidence_scores'],
    durationMinutes: number,
    confidence: number = 1.0
  ): Promise<void> {
    const todaysData = await this.getTodaysData();
    
    // Map activity types to data fields
    const activityFieldMap = {
      bike: 'act_on_bike_ep_0',
      foot: 'act_on_foot_ep_0', 
      running: 'act_running_ep_0',
      still: 'act_still_ep_0',
      walking: 'act_walking_ep_0',
    } as const;
    
    const field = activityFieldMap[activityType];
    if (field) {
      todaysData.activity[field] += durationMinutes;
      todaysData.activity.confidence_scores[activityType] = 
        Math.max(todaysData.activity.confidence_scores[activityType], confidence);
      
      await this.savePhase1Data(todaysData);
      console.log(`📊 Updated ${activityType} activity: +${durationMinutes}min`);
    }
  }

  // Add a dwell location
  async addDwellLocation(dwellLocation: DwellLocation): Promise<void> {
    const todaysData = await this.getTodaysData();
    
    // Add to dwell locations array
    todaysData.location.dwell_locations.push(dwellLocation);
    todaysData.location.visits_count++;
    
    // Update location bucket duration
    const bucketField = `loc_${dwellLocation.bucket}_dur` as keyof LocationDurationData;
    if (typeof todaysData.location[bucketField] === 'number') {
      (todaysData.location[bucketField] as number) += dwellLocation.duration_minutes;
    }
    
    await this.savePhase1Data(todaysData);
    console.log(`📍 Added dwell location: ${dwellLocation.bucket} for ${dwellLocation.duration_minutes}min`);
  }

  // Get Phase 1 data summary for multiple days
  async getDataSummary(dayCount: number = 7): Promise<Phase1Data[]> {
    const summaries: Phase1Data[] = [];
    
    for (let i = 0; i < dayCount; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const day = date.toISOString().split('T')[0];
      
      const data = await this.loadPhase1Data(day);
      if (data) {
        summaries.push(data);
      }
    }
    
    return summaries.sort((a, b) => a.basic.day.localeCompare(b.basic.day));
  }

  // Export Phase 1 data to CSV format
  async exportToCSV(): Promise<string> {
    const allData = await this.getDataSummary(30); // Last 30 days
    
    if (allData.length === 0) {
      return '';
    }
    
    // CSV headers matching your plan's column names
    const headers = [
      'uid', 'is_ios', 'day',
      'loc_home_dur', 'loc_leisure_dur', 'loc_other_dorm_dur', 'loc_self_dorm_dur', 
      'loc_social_dur', 'loc_study_dur', 'loc_workout_dur', 'visits_count',
      'act_on_bike_ep_0', 'act_on_foot_ep_0', 'act_running_ep_0', 'act_still_ep_0', 'act_walking_ep_0'
    ];
    
    const rows = allData.map(data => [
      data.basic.uid,
      data.basic.is_ios ? '1' : '0',
      data.basic.day,
      data.location.loc_home_dur.toString(),
      data.location.loc_leisure_dur.toString(),
      data.location.loc_other_dorm_dur.toString(),
      data.location.loc_self_dorm_dur.toString(),
      data.location.loc_social_dur.toString(),
      data.location.loc_study_dur.toString(),
      data.location.loc_workout_dur.toString(),
      data.location.visits_count.toString(),
      data.activity.act_on_bike_ep_0.toString(),
      data.activity.act_on_foot_ep_0.toString(),
      data.activity.act_running_ep_0.toString(),
      data.activity.act_still_ep_0.toString(),
      data.activity.act_walking_ep_0.toString(),
    ]);
    
    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    
    console.log('📊 Exported Phase 1 data to CSV:', csv.split('\n').length - 1, 'rows');
    return csv;
  }

  // Clear all Phase 1 data
  async clearAllData(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const phase1Keys = keys.filter(key => key.startsWith('phase1_data_'));
      
      if (phase1Keys.length > 0) {
        await AsyncStorage.multiRemove(phase1Keys);
        console.log('🗑️ Cleared all Phase 1 data:', phase1Keys.length, 'entries');
      }
    } catch (error) {
      console.error('❌ Failed to clear Phase 1 data:', error);
      throw error;
    }
  }

  // Get current UID (for external use)
  getUID(): string | null {
    return this.uid;
  }

  // Check if service is initialized
  isInitialized(): boolean {
    return this.initialized;
  }

  // Get current activity durations in a simple format
  async getCurrentActivityDurations(): Promise<{
    act_on_bike_ep_0: number;
    act_on_foot_ep_0: number;
    act_running_ep_0: number;
    act_still_ep_0: number;
    act_walking_ep_0: number;
    total_minutes: number;
  }> {
    const todaysData = await this.getTodaysData();
    const activity = todaysData.activity;
    
    const total = activity.act_on_bike_ep_0 + activity.act_on_foot_ep_0 + 
                  activity.act_running_ep_0 + activity.act_still_ep_0 + 
                  activity.act_walking_ep_0;
    
    return {
      act_on_bike_ep_0: Math.round(activity.act_on_bike_ep_0 * 100) / 100,
      act_on_foot_ep_0: Math.round(activity.act_on_foot_ep_0 * 100) / 100, 
      act_running_ep_0: Math.round(activity.act_running_ep_0 * 100) / 100,
      act_still_ep_0: Math.round(activity.act_still_ep_0 * 100) / 100,
      act_walking_ep_0: Math.round(activity.act_walking_ep_0 * 100) / 100,
      total_minutes: Math.round(total * 100) / 100,
    };
  }
}

export default Phase1DataService.getInstance();