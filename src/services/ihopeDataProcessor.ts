import AsyncStorage from '@react-native-async-storage/async-storage';
import ActivityRecognitionService from './activityRecognitionService';

// I-HOPE model feature interface
export interface IHOPEFeatures {
  uid: string;
  day: string;
  
  // Activity recognition features
  act_on_bike_ep_0: number;
  act_on_foot_ep_0: number;
  act_running_ep_0: number;
  act_still_ep_0: number;
  act_walking_ep_0: number;
  
  // Future features for I-HOPE model (placeholders for now)
  audio_convo_duration_ep_0?: number;
  call_in_num_ep_0?: number;
  call_out_num_ep_0?: number;
  call_in_duration_ep_0?: number;
  call_out_duration_ep_0?: number;
  unlock_num_ep_0?: number;
  unlock_duration_ep_0?: number;
  sleep_duration?: number;
  sleep_start?: number;
  sleep_end?: number;
  
  // Location context features (future implementation)
  loc_home_time?: number;
  loc_food_time?: number;
  loc_study_time?: number;
  loc_social_time?: number;
  
  // Metadata
  timestamp: number;
  processed_at: number;
}

const PROCESSED_DATA_KEY = 'ihope_processed_data';

class IHOPEDataProcessor {
  private userId: string = '';

  async initialize(userId: string): Promise<void> {
    this.userId = userId;
  }

  /**
   * Process raw activity data into I-HOPE model format
   */
  async processActivityDataForDay(date: string): Promise<IHOPEFeatures | null> {
    try {
      // Get activity data for the specified day
      const activityData = await ActivityRecognitionService.getActivityDataForDate(date);
      
      if (!activityData) {
        console.warn(`No activity data found for ${date}`);
        return null;
      }

      // Convert to I-HOPE format
      const processedFeatures: IHOPEFeatures = {
        uid: this.userId,
        day: date,
        
        // Activity recognition features (directly from activity service)
        act_on_bike_ep_0: activityData.act_on_bike_ep_0,
        act_on_foot_ep_0: activityData.act_on_foot_ep_0,
        act_running_ep_0: activityData.act_running_ep_0,
        act_still_ep_0: activityData.act_still_ep_0,
        act_walking_ep_0: activityData.act_walking_ep_0,
        
        // Placeholder values for future features
        audio_convo_duration_ep_0: 0,
        call_in_num_ep_0: 0,
        call_out_num_ep_0: 0,
        call_in_duration_ep_0: 0,
        call_out_duration_ep_0: 0,
        unlock_num_ep_0: 0,
        unlock_duration_ep_0: 0,
        sleep_duration: 0,
        sleep_start: 0,
        sleep_end: 0,
        
        // Location features (placeholders)
        loc_home_time: 0,
        loc_food_time: 0,
        loc_study_time: 0,
        loc_social_time: 0,
        
        timestamp: activityData.timestamp,
        processed_at: Date.now(),
      };

      // Save processed data
      await this.saveProcessedData(date, processedFeatures);
      
      return processedFeatures;
    } catch (error) {
      console.error(`Failed to process activity data for ${date}:`, error);
      return null;
    }
  }

  /**
   * Process activity data for a date range
   */
  async processActivityDataRange(startDate: string, endDate: string): Promise<IHOPEFeatures[]> {
    const processedData: IHOPEFeatures[] = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dayData = await this.processActivityDataForDay(dateStr);
      
      if (dayData) {
        processedData.push(dayData);
      }
    }
    
    return processedData;
  }

  /**
   * Get processed data for export to I-HOPE model
   */
  async getProcessedDataForExport(startDate?: string, endDate?: string): Promise<IHOPEFeatures[]> {
    try {
      if (startDate && endDate) {
        return await this.getProcessedDataRange(startDate, endDate);
      }
      
      // Get all processed data
      const keys = await AsyncStorage.getAllKeys();
      const processedKeys = keys.filter(key => key.startsWith(PROCESSED_DATA_KEY));
      const allData: IHOPEFeatures[] = [];
      
      for (const key of processedKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          allData.push(JSON.parse(data));
        }
      }
      
      return allData.sort((a, b) => a.day.localeCompare(b.day));
    } catch (error) {
      console.error('Failed to get processed data for export:', error);
      return [];
    }
  }

  /**
   * Calculate behavioral category scores (future implementation)
   * These would map to the 5 behavioral categories in I-HOPE:
   * routine, social, physical, sleep, phone-usage
   */
  async calculateBehavioralScores(features: IHOPEFeatures): Promise<{
    routine: number;
    social: number;
    physical: number;
    sleep: number;
    phone_usage: number;
  }> {
    // This is a simplified implementation
    // In the actual I-HOPE model, these would be learned mappings
    
    const physical = (
      features.act_walking_ep_0 +
      features.act_running_ep_0 +
      features.act_on_bike_ep_0 +
      features.act_on_foot_ep_0
    ) / Math.max(1, features.act_still_ep_0 + 1);
    
    const phone_usage = (features.unlock_num_ep_0 || 0) + (features.unlock_duration_ep_0 || 0) / 3600; // convert to hours
    
    const sleep = (features.sleep_duration || 0) / 3600; // convert to hours
    
    const social = (features.call_in_num_ep_0 || 0) + (features.call_out_num_ep_0 || 0) + 
                   (features.audio_convo_duration_ep_0 || 0) / 3600;
    
    // Routine score based on consistency of activities
    const routine = this.calculateRoutineScore(features);
    
    return {
      routine: Math.max(0, Math.min(1, routine)),
      social: Math.max(0, Math.min(1, social / 10)), // normalize
      physical: Math.max(0, Math.min(1, physical / 10)),
      sleep: Math.max(0, Math.min(1, sleep / 12)), // normalize to 12 hours max
      phone_usage: Math.max(0, Math.min(1, phone_usage / 8)), // normalize to 8 hours max
    };
  }

  private calculateRoutineScore(features: IHOPEFeatures): number {
    // Simple routine score based on activity pattern consistency
    // In practice, this would require historical data comparison
    const totalActivity = features.act_walking_ep_0 + features.act_running_ep_0 + 
                          features.act_on_bike_ep_0 + features.act_on_foot_ep_0 + 
                          features.act_still_ep_0;
    
    if (totalActivity === 0) return 0;
    
    // Higher still time might indicate more routine
    return features.act_still_ep_0 / totalActivity;
  }

  private async saveProcessedData(date: string, data: IHOPEFeatures): Promise<void> {
    try {
      const key = `${PROCESSED_DATA_KEY}_${date}`;
      await AsyncStorage.setItem(key, JSON.stringify(data));
      console.log(`Processed I-HOPE data saved for ${date}`);
    } catch (error) {
      console.error('Failed to save processed data:', error);
    }
  }

  private async getProcessedDataRange(startDate: string, endDate: string): Promise<IHOPEFeatures[]> {
    const data: IHOPEFeatures[] = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dayData = await this.getProcessedDataForDate(dateStr);
      if (dayData) {
        data.push(dayData);
      }
    }
    
    return data;
  }

  private async getProcessedDataForDate(date: string): Promise<IHOPEFeatures | null> {
    try {
      const key = `${PROCESSED_DATA_KEY}_${date}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Failed to get processed data:', error);
      return null;
    }
  }

  /**
   * Export data in CSV format for I-HOPE model training/inference
   */
  async exportToCSV(startDate?: string, endDate?: string): Promise<string> {
    const data = await this.getProcessedDataForExport(startDate, endDate);
    
    if (data.length === 0) {
      return '';
    }
    
    // CSV headers
    const headers = [
      'uid', 'day',
      'act_on_bike_ep_0', 'act_on_foot_ep_0', 'act_running_ep_0', 'act_still_ep_0', 'act_walking_ep_0',
      'audio_convo_duration_ep_0', 'call_in_num_ep_0', 'call_out_num_ep_0', 'call_in_duration_ep_0', 'call_out_duration_ep_0',
      'unlock_num_ep_0', 'unlock_duration_ep_0', 'sleep_duration', 'sleep_start', 'sleep_end',
      'loc_home_time', 'loc_food_time', 'loc_study_time', 'loc_social_time'
    ];
    
    let csv = headers.join(',') + '\n';
    
    for (const row of data) {
      const values = [
        row.uid, row.day,
        row.act_on_bike_ep_0, row.act_on_foot_ep_0, row.act_running_ep_0, row.act_still_ep_0, row.act_walking_ep_0,
        row.audio_convo_duration_ep_0 || 0, row.call_in_num_ep_0 || 0, row.call_out_num_ep_0 || 0, 
        row.call_in_duration_ep_0 || 0, row.call_out_duration_ep_0 || 0,
        row.unlock_num_ep_0 || 0, row.unlock_duration_ep_0 || 0, row.sleep_duration || 0, 
        row.sleep_start || 0, row.sleep_end || 0,
        row.loc_home_time || 0, row.loc_food_time || 0, row.loc_study_time || 0, row.loc_social_time || 0
      ];
      
      csv += values.join(',') + '\n';
    }
    
    return csv;
  }

  async clearAllProcessedData(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const processedKeys = keys.filter(key => key.startsWith(PROCESSED_DATA_KEY));
      await AsyncStorage.multiRemove(processedKeys);
      console.log('All processed I-HOPE data cleared');
    } catch (error) {
      console.error('Failed to clear processed data:', error);
    }
  }
}

export default new IHOPEDataProcessor();