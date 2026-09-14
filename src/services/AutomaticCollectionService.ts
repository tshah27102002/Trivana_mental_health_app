/**
 * AUTOMATIC COLLECTION SERVICE
 * Schedules daily data collection at 2 AM
 * Provides CSV export functionality
 */

import BackgroundTimer from 'react-native-background-timer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import UnifiedMLDataCollector, { MLRawFeatureData } from './UnifiedMLDataCollector';

class AutomaticCollectionService {
  private static instance: AutomaticCollectionService;
  private userId: string | null = null;
  private isRunning: boolean = false;
  private backgroundInterval: any = null;
  private readonly COLLECTION_HOUR = 2; // 2 AM
  private readonly CHECK_INTERVAL = 60 * 60 * 1000; // Check every hour

  private constructor() {}

  static getInstance(): AutomaticCollectionService {
    if (!AutomaticCollectionService.instance) {
      AutomaticCollectionService.instance = new AutomaticCollectionService();
    }
    return AutomaticCollectionService.instance;
  }

  /**
   * Start automatic collection for a user
   */
  async startAutomaticCollection(userId: string): Promise<void> {
    if (this.isRunning) {
      console.log(' Automatic collection already running');
      return;
    }

    this.userId = userId;

    try {
      console.log('\nð PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log('ð STARTING AUTOMATIC ML DATA COLLECTION');
      console.log('ð PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log(`   Schedule: Daily at ${this.COLLECTION_HOUR}:00 AM`);
      console.log(`   User: ${userId}`);

      // Save schedule info
      await this.saveScheduleInfo({
        isRunning: true,
        userId,
        lastCollectionDate: null,
        collectionCount: 0,
        nextScheduledCollection: this.getNextCollectionTime(),
      });

      // Start background timer
      this.backgroundInterval = BackgroundTimer.setInterval(() => {
        this.checkAndCollect();
      }, this.CHECK_INTERVAL);

      this.isRunning = true;

      // Check immediately if we missed collection
      await this.checkAndCollect();

      console.log(' Automatic collection started\n');
    } catch (error) {
      console.error('L Failed to start automatic collection:', error);
      throw error;
    }
  }

  /**
   * Stop automatic collection
   */
  async stopAutomaticCollection(): Promise<void> {
    if (this.backgroundInterval) {
      BackgroundTimer.clearInterval(this.backgroundInterval);
      this.backgroundInterval = null;
    }

    this.isRunning = false;

    await this.saveScheduleInfo({
      isRunning: false,
      userId: this.userId,
      lastCollectionDate: null,
      collectionCount: 0,
      nextScheduledCollection: null,
    });

    console.log('ð Automatic collection stopped');
  }

  /**
   * Manually trigger collection for yesterday
   */
  async manualCollect(): Promise<void> {
    if (!this.userId) {
      throw new Error('User ID not set');
    }

    console.log('\n=Ê PPP MANUAL COLLECTION TRIGGERED PPP');

    try {
      // Collect yesterday's data
      const yesterday = this.getYesterdayDate();
      await UnifiedMLDataCollector.collectFeaturesForDate(yesterday);

      // Update schedule info
      const scheduleInfo = await this.getScheduleStatus();
      await this.saveScheduleInfo({
        ...scheduleInfo,
        lastCollectionDate: yesterday,
        collectionCount: (scheduleInfo.collectionCount || 0) + 1,
      });

      console.log(' Manual collection complete\n');
    } catch (error) {
      console.error('L Manual collection failed:', error);
      throw error;
    }
  }

  /**
   * Get schedule status
   */
  async getScheduleStatus(): Promise<any> {
    try {
      const saved = await AsyncStorage.getItem('auto_collection_schedule');
      return saved ? JSON.parse(saved) : {
        isRunning: false,
        userId: null,
        lastCollectionDate: null,
        collectionCount: 0,
        nextScheduledCollection: null,
      };
    } catch (error) {
      console.error('L Error getting schedule status:', error);
      return null;
    }
  }

  /**
   * Export all collected data to CSV
   */
  async exportToCSV(): Promise<string> {
    try {
      console.log('\n=Á Exporting data to CSV...');

      const allData = await UnifiedMLDataCollector.getAllCollectedData();

      if (allData.length === 0) {
        console.log('   No data available');
        return 'No data available';
      }

      // CSV Header - ALL 35 features
      const headers = [
        'date',
        'platform',
        // Activity (1-5)
        'act_on_bike_ep_0',
        'act_on_foot_ep_0',
        'act_running_ep_0',
        'act_still_ep_0',
        'act_walking_ep_0',
        // Audio (6)
        'audio_convo_duration_ep_0',
        // Calls (for 7)
        'call_in_num',
        'call_out_num',
        'call_in_duration',
        'call_out_duration',
        'call_rate_ratio',
        // Location audio voice (8-13)
        'loc_food_audio_voice',
        'loc_home_audio_voice',
        'loc_social_audio_voice',
        'loc_other_dorm_audio_voice',
        'loc_self_dorm_audio_voice',
        'loc_study_audio_voice',
        // Location convo (14-19)
        'loc_food_convo_duration',
        'loc_home_convo_duration',
        'loc_other_dorm_convo_duration',
        'loc_social_convo_duration',
        'loc_study_convo_duration',
        'loc_self_dorm_convo_duration',
        // Location durations (20-26)
        'loc_home_dur',
        'loc_leisure_dur',
        'loc_other_dorm_dur',
        'loc_self_dorm_dur',
        'loc_social_dur',
        'loc_study_dur',
        'loc_workout_dur',
        // Location unlocks (for 27-31)
        'loc_home_unlock_ratio',
        'loc_other_dorm_unlock_ratio',
        'loc_self_dorm_unlock_ratio',
        'loc_social_unlock_ratio',
        'loc_study_unlock_ratio',
        // Sleep (32-33, 35)
        'sleep_duration',
        'sleep_start',
        'sleep_end',
        'sleep_range',
        'sleep_heathkit_dur',
        // Phone usage (34)
        'unlock_num_ep_0',
        'unlock_duration_ep_0',
        'unlock_ratio_ep_0',
        // Quality
        'collection_quality',
      ];

      let csv = headers.join(',') + '\n';

      // Data rows
      for (const data of allData) {
        const callRateRatio = this.computeRatio(
          data.call_in_num + data.call_out_num,
          data.call_in_duration + data.call_out_duration
        );

        const row = [
          data.date,
          data.platform,
          // Activity
          data.act_on_bike_ep_0,
          data.act_on_foot_ep_0,
          data.act_running_ep_0,
          data.act_still_ep_0,
          data.act_walking_ep_0,
          // Audio
          data.audio_convo_duration_ep_0,
          // Calls
          data.call_in_num,
          data.call_out_num,
          data.call_in_duration,
          data.call_out_duration,
          callRateRatio,
          // Location audio
          data.loc_food_audio_voice,
          data.loc_home_audio_voice,
          data.loc_social_audio_voice,
          data.loc_other_dorm_audio_voice,
          data.loc_self_dorm_audio_voice,
          data.loc_study_audio_voice,
          // Location convo
          data.loc_food_convo_duration,
          data.loc_home_convo_duration,
          data.loc_other_dorm_convo_duration,
          data.loc_social_convo_duration,
          data.loc_study_convo_duration,
          data.loc_self_dorm_convo_duration,
          // Location durations
          data.loc_home_dur,
          data.loc_leisure_dur,
          data.loc_other_dorm_dur,
          data.loc_self_dorm_dur,
          data.loc_social_dur,
          data.loc_study_dur,
          data.loc_workout_dur,
          // Location unlocks
          this.computeRatio(data.loc_home_unlock_num, data.loc_home_unlock_duration),
          this.computeRatio(data.loc_other_dorm_unlock_num, data.loc_other_dorm_unlock_duration),
          this.computeRatio(data.loc_self_dorm_unlock_num, data.loc_self_dorm_unlock_duration),
          this.computeRatio(data.loc_social_unlock_num, data.loc_social_unlock_duration),
          this.computeRatio(data.loc_study_unlock_num, data.loc_study_unlock_duration),
          // Sleep
          data.sleep_duration,
          data.sleep_start,
          data.sleep_end,
          data.sleep_end - data.sleep_start,
          data.sleep_heathkit_dur,
          // Phone usage
          data.unlock_num_ep_0,
          data.unlock_duration_ep_0,
          this.computeRatio(data.unlock_num_ep_0, data.unlock_duration_ep_0),
          // Quality
          data.collection_quality,
        ];

        csv += row.join(',') + '\n';
      }

      console.log(` CSV exported: ${allData.length} records\n`);
      return csv;
    } catch (error) {
      console.error('L Error exporting to CSV:', error);
      throw error;
    }
  }

  /**
   * Get all collected data
   */
  async getAllCollectedData(): Promise<MLRawFeatureData[]> {
    return await UnifiedMLDataCollector.getAllCollectedData();
  }

  // ==================== PRIVATE METHODS ====================

  private async checkAndCollect(): Promise<void> {
    const now = new Date();
    const currentHour = now.getHours();

    // Check if it's collection time (2 AM)
    if (currentHour === this.COLLECTION_HOUR) {
      const yesterday = this.getYesterdayDate();
      const scheduleInfo = await this.getScheduleStatus();

      // Only collect if we haven't collected today yet
      if (scheduleInfo.lastCollectionDate !== yesterday) {
        console.log(`\nð Scheduled collection triggered at ${now.toLocaleTimeString()}`);

        try {
          await UnifiedMLDataCollector.collectFeaturesForDate(yesterday);

          await this.saveScheduleInfo({
            ...scheduleInfo,
            lastCollectionDate: yesterday,
            collectionCount: (scheduleInfo.collectionCount || 0) + 1,
            nextScheduledCollection: this.getNextCollectionTime(),
          });

          console.log(' Scheduled collection complete\n');
        } catch (error) {
          console.error('L Scheduled collection failed:', error);
        }
      }
    }
  }

  private getYesterdayDate(): string {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return this.formatDate(yesterday);
  }

  private getNextCollectionTime(): number {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(this.COLLECTION_HOUR, 0, 0, 0);
    return tomorrow.getTime();
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private async saveScheduleInfo(info: any): Promise<void> {
    try {
      await AsyncStorage.setItem('auto_collection_schedule', JSON.stringify(info));
    } catch (error) {
      console.error('L Error saving schedule info:', error);
    }
  }

  private computeRatio(numerator: number, denominator: number): number {
    if (denominator === 0 || !isFinite(denominator)) return 0;
    const ratio = numerator / denominator;
    return isFinite(ratio) ? Math.round(ratio * 1000) / 1000 : 0;
  }
}

export default AutomaticCollectionService.getInstance();
export { AutomaticCollectionService };
