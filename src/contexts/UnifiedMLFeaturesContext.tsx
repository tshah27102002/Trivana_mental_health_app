/**
 * Unified ML Features Context - Single Source of Truth for State Management
 *
 * Manages the EXACT 35 features from I-HOPE research paper
 * Provides React Context for accessing feature data throughout the app
 *
 * Features with derived ratios (computed from raw data):
 * - Feature 7: (call_in_num + call_out_num) / (call_in_duration + call_out_duration)
 * - Features 27-31: loc_*_unlock_num / loc_*_unlock_duration
 * - Feature 33: sleep_end - sleep_start
 * - Feature 34: unlock_num_ep_0 / unlock_duration_ep_0
 */

import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import MLDataCollector, { MLRawFeatureData } from '../services/UnifiedMLDataCollector';

/**
 * The EXACT 35 features from the paper with proper names
 * This structure includes computed ratios from raw data
 */
export interface IHOPEFeatures {
  // Metadata
  date: string;
  timestamp: number;

  // Activity Features (1-5)
  act_on_bike_ep_0: number;        // [Labels: 0, 1]
  act_on_foot_ep_0: number;        // [Labels: 0, 1, 4]
  act_running_ep_0: number;        // [Labels: 0, 1]
  act_still_ep_0: number;          // [Labels: 1, 3]
  act_walking_ep_0: number;        // [Labels: 0, 1, 4]

  // Audio/Conversation Feature (6)
  audio_convo_duration_ep_0: number; // [Labels: 0, 2, 4]

  // Call Rate Ratio (7) - COMPUTED
  call_rate_ratio: number;         // (call_in_num + call_out_num) / (call_in_duration + call_out_duration) [Labels: 0, 2]

  // Location Audio Voice (8-13)
  loc_food_audio_voice: number;        // [Labels: 4]
  loc_home_audio_voice: number;        // [Labels: 1, 2, 3]
  loc_social_audio_voice: number;      // [Labels: 0, 2, 4]
  loc_other_dorm_audio_voice: number;  // [Labels: 0, 4]
  loc_self_dorm_audio_voice: number;   // [Labels: 1, 2]
  loc_study_audio_voice: number;       // [Labels: 1, 4]

  // Location Conversation Duration (14-19)
  loc_food_convo_duration: number;       // [Labels: 4]
  loc_home_convo_duration: number;       // [Labels: 1, 2, 3]
  loc_other_dorm_convo_duration: number; // [Labels: 0, 4]
  loc_social_convo_duration: number;     // [Labels: 0, 4]
  loc_study_convo_duration: number;      // [Labels: 1, 4]
  loc_self_dorm_convo_duration: number;  // [Labels: 1, 2]

  // Location Durations (20-26)
  loc_home_dur: number;      // [Labels: 1, 3]
  loc_leisure_dur: number;   // [Labels: 0, 4]
  loc_other_dorm_dur: number; // [Labels: 4]
  loc_self_dorm_dur: number; // [Labels: 1, 3]
  loc_social_dur: number;    // [Labels: 4]
  loc_study_dur: number;     // [Labels: 1, 4]
  loc_workout_dur: number;   // [Labels: 0, 1]

  // Location-Specific Unlock Ratios (27-31) - COMPUTED
  loc_home_unlock_ratio: number;       // loc_home_unlock_num / loc_home_unlock_duration [Labels: 0, 1, 2]
  loc_other_dorm_unlock_ratio: number; // loc_other_dorm_unlock_num / loc_other_dorm_unlock_duration [Labels: 0, 4, 2]
  loc_self_dorm_unlock_ratio: number;  // loc_self_dorm_unlock_num / loc_self_dorm_unlock_duration [Labels: 1, 2]
  loc_social_unlock_ratio: number;     // loc_social_unlock_num / loc_social_unlock_duration [Labels: 2, 4]
  loc_study_unlock_ratio: number;      // loc_study_unlock_num / loc_study_unlock_duration [Labels: 1, 2, 3]

  // Sleep Features (32-33)
  sleep_duration: number;       // [Labels: 3]
  sleep_range: number;          // sleep_end - sleep_start - COMPUTED [Labels: 3]

  // Global Unlock Ratio (34) - COMPUTED
  unlock_ratio_ep_0: number;    // unlock_num_ep_0 / unlock_duration_ep_0 [Labels: 2]

  // HealthKit Sleep (35)
  sleep_heathkit_dur: number;   // [Labels: 3]
}

interface MLContextState {
  // Current features (computed with ratios)
  features: IHOPEFeatures | null;

  // Raw feature data (before computing ratios)
  rawData: MLRawFeatureData | null;

  // Collection state
  isCollecting: boolean;
  isInitialized: boolean;
  lastCollectionDate: string | null;
  totalDaysCollected: number;

  // Quality
  dataQuality: number; // 0-1
  missingData: string[];
}

interface MLContextActions {
  // Initialize collector with user ID
  initialize: (userId: string, autoCollect?: boolean) => Promise<void>;

  // Collect features
  collectToday: () => Promise<void>;
  collectForDate: (dateString: string) => Promise<void>;

  // Retrieve features
  getFeaturesForDate: (dateString: string) => Promise<IHOPEFeatures | null>;
  getHistoricalFeatures: (startDate: string, endDate: string) => Promise<IHOPEFeatures[]>;

  // Utilities
  refreshStatus: () => Promise<void>;
  clearAllData: () => Promise<void>;
  exportToJSON: () => Promise<string>;
}

type MLFeaturesContextType = MLContextState & MLContextActions;

const UnifiedMLFeaturesContext = createContext<MLFeaturesContextType | undefined>(undefined);

interface Props {
  children: ReactNode;
}

export const UnifiedMLFeaturesProvider: React.FC<Props> = ({ children }) => {
  const [state, setState] = useState<MLContextState>({
    features: null,
    rawData: null,
    isCollecting: false,
    isInitialized: false,
    lastCollectionDate: null,
    totalDaysCollected: 0,
    dataQuality: 0,
    missingData: [],
  });

  /**
   * Initialize the ML data collector AND start automatic collection
   */
  const initialize = useCallback(async (userId: string, autoCollect: boolean = true) => {
    try {
      console.log('🚀 Initializing Unified ML Features Context...');
      await MLDataCollector.initialize(userId);

      setState(prev => ({ ...prev, isInitialized: true }));

      // Load status
      await refreshStatus();

      // Start automatic background collection
      if (autoCollect) {
        const AutomaticCollectionService = require('../services/AutomaticCollectionService').default;
        await AutomaticCollectionService.startAutomaticCollection(userId);
        console.log('✅ Automatic collection started');
      }

      console.log('✅ Unified ML Features Context initialized');
    } catch (error) {
      console.error('❌ Failed to initialize ML Features Context:', error);
      throw error;
    }
  }, []);

  /**
   * Collect features for today
   */
  const collectToday = useCallback(async () => {
    setState(prev => ({ ...prev, isCollecting: true }));

    try {
      const rawData = await MLDataCollector.collectTodayFeatures();
      const features = computeFeaturesFromRaw(rawData);

      setState(prev => ({
        ...prev,
        features,
        rawData,
        isCollecting: false,
        lastCollectionDate: rawData.date,
        dataQuality: rawData.collection_quality,
        missingData: rawData.missing_data,
      }));

      await refreshStatus();

      console.log('✅ Today\'s features collected successfully');
    } catch (error) {
      console.error('❌ Failed to collect today\'s features:', error);
      setState(prev => ({ ...prev, isCollecting: false }));
      throw error;
    }
  }, []);

  /**
   * Collect features for a specific date
   */
  const collectForDate = useCallback(async (dateString: string) => {
    setState(prev => ({ ...prev, isCollecting: true }));

    try {
      const rawData = await MLDataCollector.collectFeaturesForDate(dateString);
      const features = computeFeaturesFromRaw(rawData);

      setState(prev => ({
        ...prev,
        features,
        rawData,
        isCollecting: false,
        lastCollectionDate: rawData.date,
        dataQuality: rawData.collection_quality,
        missingData: rawData.missing_data,
      }));

      await refreshStatus();

      console.log(`✅ Features collected for ${dateString}`);
    } catch (error) {
      console.error(`❌ Failed to collect features for ${dateString}:`, error);
      setState(prev => ({ ...prev, isCollecting: false }));
      throw error;
    }
  }, []);

  /**
   * Get features for a specific date
   */
  const getFeaturesForDate = useCallback(async (dateString: string): Promise<IHOPEFeatures | null> => {
    try {
      const rawData = await MLDataCollector.getFeatures(dateString);
      if (!rawData) return null;

      return computeFeaturesFromRaw(rawData);
    } catch (error) {
      console.error(`❌ Failed to get features for ${dateString}:`, error);
      return null;
    }
  }, []);

  /**
   * Get historical features for a date range
   */
  const getHistoricalFeatures = useCallback(async (
    startDate: string,
    endDate: string
  ): Promise<IHOPEFeatures[]> => {
    try {
      const start = parseDate(startDate);
      const end = parseDate(endDate);
      const features: IHOPEFeatures[] = [];

      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = formatDate(d);
        const dayFeatures = await getFeaturesForDate(dateStr);
        if (dayFeatures) {
          features.push(dayFeatures);
        }
      }

      console.log(`✅ Retrieved ${features.length} historical feature sets`);
      return features;
    } catch (error) {
      console.error('❌ Failed to get historical features:', error);
      return [];
    }
  }, [getFeaturesForDate]);

  /**
   * Refresh collection status
   */
  const refreshStatus = useCallback(async () => {
    try {
      const status = await MLDataCollector.getCollectionStatus();

      setState(prev => ({
        ...prev,
        lastCollectionDate: status.lastCollectionDate,
        totalDaysCollected: status.totalDaysCollected,
      }));
    } catch (error) {
      console.error('❌ Failed to refresh status:', error);
    }
  }, []);

  /**
   * Clear all collected data
   */
  const clearAllData = useCallback(async () => {
    try {
      await MLDataCollector.clearAllData();

      setState({
        features: null,
        rawData: null,
        isCollecting: false,
        isInitialized: true,
        lastCollectionDate: null,
        totalDaysCollected: 0,
        dataQuality: 0,
        missingData: [],
      });

      console.log('✅ All ML data cleared');
    } catch (error) {
      console.error('❌ Failed to clear data:', error);
      throw error;
    }
  }, []);

  /**
   * Export all data as JSON
   */
  const exportToJSON = useCallback(async (): Promise<string> => {
    try {
      if (!state.lastCollectionDate) {
        return JSON.stringify({ message: 'No data available' }, null, 2);
      }

      // Get last 30 days of data
      const endDate = state.lastCollectionDate;
      const start = parseDate(endDate);
      start.setDate(start.getDate() - 30);
      const startDate = formatDate(start);

      const historicalData = await getHistoricalFeatures(startDate, endDate);

      const exportData = {
        exportDate: new Date().toISOString(),
        totalRecords: historicalData.length,
        dateRange: { start: startDate, end: endDate },
        features: historicalData,
      };

      return JSON.stringify(exportData, null, 2);
    } catch (error) {
      console.error('❌ Failed to export data:', error);
      throw error;
    }
  }, [state.lastCollectionDate, getHistoricalFeatures]);

  const contextValue: MLFeaturesContextType = {
    ...state,
    initialize,
    collectToday,
    collectForDate,
    getFeaturesForDate,
    getHistoricalFeatures,
    refreshStatus,
    clearAllData,
    exportToJSON,
  };

  return (
    <UnifiedMLFeaturesContext.Provider value={contextValue}>
      {children}
    </UnifiedMLFeaturesContext.Provider>
  );
};

/**
 * Hook to use the ML Features context
 */
export const useMLFeatures = (): MLFeaturesContextType => {
  const context = useContext(UnifiedMLFeaturesContext);
  if (!context) {
    throw new Error('useMLFeatures must be used within UnifiedMLFeaturesProvider');
  }
  return context;
};

// ==================== HELPER FUNCTIONS ====================

/**
 * Compute the 35 I-HOPE features with ratios from raw data
 */
function computeFeaturesFromRaw(raw: MLRawFeatureData): IHOPEFeatures {
  return {
    // Metadata
    date: raw.date,
    timestamp: raw.timestamp,

    // Activity (1-5) - Direct copy
    act_on_bike_ep_0: raw.act_on_bike_ep_0,
    act_on_foot_ep_0: raw.act_on_foot_ep_0,
    act_running_ep_0: raw.act_running_ep_0,
    act_still_ep_0: raw.act_still_ep_0,
    act_walking_ep_0: raw.act_walking_ep_0,

    // Audio conversation (6) - Direct copy
    audio_convo_duration_ep_0: raw.audio_convo_duration_ep_0,

    // Call rate ratio (7) - Direct copy (already computed in collector)
    call_rate_ratio: raw.call_rate_ratio,

    // Location audio voice (8-13) - Direct copy
    loc_food_audio_voice: raw.loc_food_audio_voice,
    loc_home_audio_voice: raw.loc_home_audio_voice,
    loc_social_audio_voice: raw.loc_social_audio_voice,
    loc_other_dorm_audio_voice: raw.loc_other_dorm_audio_voice,
    loc_self_dorm_audio_voice: raw.loc_self_dorm_audio_voice,
    loc_study_audio_voice: raw.loc_study_audio_voice,

    // Location conversation duration (14-19) - Direct copy
    loc_food_convo_duration: raw.loc_food_convo_duration,
    loc_home_convo_duration: raw.loc_home_convo_duration,
    loc_other_dorm_convo_duration: raw.loc_other_dorm_convo_duration,
    loc_social_convo_duration: raw.loc_social_convo_duration,
    loc_study_convo_duration: raw.loc_study_convo_duration,
    loc_self_dorm_convo_duration: raw.loc_self_dorm_convo_duration,

    // Location durations (20-26) - Direct copy
    loc_home_dur: raw.loc_home_dur,
    loc_leisure_dur: raw.loc_leisure_dur,
    loc_other_dorm_dur: raw.loc_other_dorm_dur,
    loc_self_dorm_dur: raw.loc_self_dorm_dur,
    loc_social_dur: raw.loc_social_dur,
    loc_study_dur: raw.loc_study_dur,
    loc_workout_dur: raw.loc_workout_dur,

    // Location unlock ratios (27-31) - COMPUTE
    loc_home_unlock_ratio: computeRatio(raw.loc_home_unlock_num, raw.loc_home_unlock_duration),
    loc_other_dorm_unlock_ratio: computeRatio(raw.loc_other_dorm_unlock_num, raw.loc_other_dorm_unlock_duration),
    loc_self_dorm_unlock_ratio: computeRatio(raw.loc_self_dorm_unlock_num, raw.loc_self_dorm_unlock_duration),
    loc_social_unlock_ratio: computeRatio(raw.loc_social_unlock_num, raw.loc_social_unlock_duration),
    loc_study_unlock_ratio: computeRatio(raw.loc_study_unlock_num, raw.loc_study_unlock_duration),

    // Sleep (32-33) - Direct copy (sleep_range already computed in collector)
    sleep_duration: raw.sleep_duration,
    sleep_range: raw.sleep_range,

    // Global unlock ratio (34) - COMPUTE
    unlock_ratio_ep_0: computeRatio(raw.unlock_num_ep_0, raw.unlock_duration_ep_0),

    // HealthKit sleep (35) - Direct copy
    sleep_heathkit_dur: raw.sleep_heathkit_dur,
  };
}

/**
 * Safely compute ratio (handles division by zero)
 */
function computeRatio(numerator: number, denominator: number): number {
  if (denominator === 0 || !isFinite(denominator)) return 0;
  const ratio = numerator / denominator;
  return isFinite(ratio) ? Math.round(ratio * 1000) / 1000 : 0; // Round to 3 decimals
}

/**
 * Parse date string (YYYYMMDD) to Date object
 */
function parseDate(dateString: string): Date {
  const year = parseInt(dateString.substring(0, 4));
  const month = parseInt(dateString.substring(4, 6)) - 1;
  const day = parseInt(dateString.substring(6, 8));
  return new Date(year, month, day);
}

/**
 * Format Date object to YYYYMMDD string
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export default UnifiedMLFeaturesContext;
