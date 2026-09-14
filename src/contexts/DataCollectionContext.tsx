/**
 * DATA COLLECTION CONTEXT
 * Single context providing all collected data to the app.
 * Replaces UnifiedMLFeaturesContext with proper state management.
 *
 * Manages: background collection, health data, phone usage,
 * activity, mood, predictions, trends, permissions.
 */

import React, { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react';
import { Platform } from 'react-native';
import UnifiedDatabaseService from '../services/UnifiedDatabaseService';
import BackgroundCollectionOrchestrator from '../services/ImprovedBackgroundCollectionService';
import HealthDataAggregator from '../services/HealthDataAggregator';
import UnifiedMLDataCollector, { MLRawFeatureData } from '../services/UnifiedMLDataCollector';
import { HealthSnapshot } from '../services/ImprovedHealthKitService';
import ImprovedUnlockTracker, { PhoneUsageSnapshot } from '../services/ImprovedUnlockTracker';

interface DataCollectionState {
  isBackgroundRunning: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  lastCollectionTime: number | null;
  lastCatchUpTime: number | null;

  // Today's data
  todayHealth: HealthSnapshot | null;
  todayPhoneUsage: PhoneUsageSnapshot | null;

  // Trends
  trends: {
    sleep7dAvg: number;
    mood7dAvg: number;
    steps7dAvg: number;
    sleepTrend: 'improving' | 'stable' | 'declining';
    moodTrend: 'improving' | 'stable' | 'declining';
  } | null;

  // Latest prediction
  latestPrediction: { phq4Score: number; category: string; confidence: number } | null;

  // Data quality
  collectionQuality: number;
}

interface DataCollectionContextType extends DataCollectionState {
  initialize: (userId: string, startBackground?: boolean) => Promise<void>;
  collectNow: () => Promise<void>;
  refreshFromDB: () => Promise<void>;
  getHistoricalData: (days: number) => Promise<any[]>;

  // Backward compatibility with useMLFeatures
  collectToday: () => Promise<MLRawFeatureData | null>;
  getHistoricalFeatures: (days: number) => Promise<MLRawFeatureData[]>;
}

const DataCollectionContext = createContext<DataCollectionContextType | undefined>(undefined);

export const useDataCollection = (): DataCollectionContextType => {
  const context = useContext(DataCollectionContext);
  if (!context) {
    throw new Error('useDataCollection must be used within DataCollectionProvider');
  }
  return context;
};

// Backward compatibility alias
export const useMLFeatures = (): DataCollectionContextType => {
  return useDataCollection();
};

interface DataCollectionProviderProps {
  children: ReactNode;
}

export const DataCollectionProvider: React.FC<DataCollectionProviderProps> = ({ children }) => {
  const [state, setState] = useState<DataCollectionState>({
    isBackgroundRunning: false,
    isInitialized: false,
    isLoading: false,
    lastCollectionTime: null,
    lastCatchUpTime: null,
    todayHealth: null,
    todayPhoneUsage: null,
    trends: null,
    latestPrediction: null,
    collectionQuality: 0,
  });

  const [userId, setUserId] = useState<string | null>(null);
  const isInitializedRef = useRef(false);

  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  };

  const isInitializingRef = useRef(false);

  const initialize = useCallback(async (uid: string, startBackground: boolean = true) => {
    if (isInitializedRef.current && userId === uid) return;
    if (isInitializingRef.current) return;
    isInitializingRef.current = true;

    try {
      setState(prev => ({ ...prev, isLoading: true }));
      setUserId(uid);

      // 1. Init SQLite
      await UnifiedDatabaseService.initialize();

      // 2. Init health aggregator
      await HealthDataAggregator.initialize();

      // 3. Start background collection
      if (startBackground) {
        await BackgroundCollectionOrchestrator.start(uid);
      }

      // 4. Run catchUp (fills data gaps, collects latest health data)
      await BackgroundCollectionOrchestrator.catchUp(uid);

      // 5. Collect health data and save to SQLite
      const today = formatDate(new Date());
      try {
        const healthSnapshot = await HealthDataAggregator.collectForDate(today);
        await UnifiedDatabaseService.saveHealthData(uid, healthSnapshot);
        setState(prev => ({ ...prev, todayHealth: healthSnapshot }));
      } catch (error) {
        console.warn('[DataCollection] Health collection error:', error);
      }

      // 5b. Read phone usage from SQLite (already collected by catchUp → collectSnapshot above)
      try {
        const storedUsage = await UnifiedDatabaseService.getPhoneUsage(uid, today);
        if (storedUsage) {
          setState(prev => ({
            ...prev,
            todayPhoneUsage: {
              date: storedUsage.date,
              unlockCount: storedUsage.unlock_count,
              totalScreenTimeMs: storedUsage.total_screen_time_ms,
              topApps: storedUsage.top_apps_json ? JSON.parse(storedUsage.top_apps_json) : [],
              hourlyDistribution: storedUsage.hourly_distribution_json ? JSON.parse(storedUsage.hourly_distribution_json) : [],
              longestSessionMs: storedUsage.longest_session_ms || 0,
              source: storedUsage.source || 'app_state_proxy',
              confidence: storedUsage.confidence || 0,
              timestamp: storedUsage.collected_at || Date.now(),
            } as PhoneUsageSnapshot,
          }));
        }
      } catch (error) {
        console.warn('[DataCollection] Phone usage read error:', error);
      }

      // 6. Load latest prediction
      const prediction = await UnifiedDatabaseService.getLatestPrediction(uid);

      // 7. Compute trends
      const trends = await computeTrends(uid);

      setState(prev => ({
        ...prev,
        isInitialized: true,
        isBackgroundRunning: BackgroundCollectionOrchestrator.getIsRunning(),
        isLoading: false,
        lastCatchUpTime: Date.now(),
        latestPrediction: prediction ? {
          phq4Score: prediction.predicted_phq4,
          category: prediction.predicted_category,
          confidence: prediction.confidence,
        } : null,
        trends,
      }));

      isInitializedRef.current = true;

      console.log('[DataCollection] Initialized for user', uid);
    } catch (error) {
      console.error('[DataCollection] Init error:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    } finally {
      isInitializingRef.current = false;
    }
  }, [userId]);

  const collectNow = useCallback(async () => {
    if (!userId) return;

    try {
      const today = formatDate(new Date());

      // Collect health data
      const healthSnapshot = await HealthDataAggregator.collectForDate(today);
      await UnifiedDatabaseService.saveHealthData(userId, healthSnapshot);

      // Collect phone usage
      let phoneUsage: PhoneUsageSnapshot | null = null;
      try {
        phoneUsage = await ImprovedUnlockTracker.getUnlockData();
        if (phoneUsage) {
          await UnifiedDatabaseService.savePhoneUsage(userId, phoneUsage);
        }
      } catch (e) {
        console.warn('[DataCollection] Phone usage error:', e);
      }

      // Collect ML features
      await UnifiedMLDataCollector.collectFeaturesForDate(today);

      setState(prev => ({
        ...prev,
        todayHealth: healthSnapshot,
        todayPhoneUsage: phoneUsage,
        lastCollectionTime: Date.now(),
      }));
    } catch (error) {
      console.error('[DataCollection] collectNow error:', error);
    }
  }, [userId]);

  const refreshFromDB = useCallback(async () => {
    if (!userId) return;

    try {
      const today = formatDate(new Date());
      const healthData = await UnifiedDatabaseService.getHealthData(userId, today);
      const prediction = await UnifiedDatabaseService.getLatestPrediction(userId);
      const trends = await computeTrends(userId);

      setState(prev => ({
        ...prev,
        todayHealth: healthData ? {
          date: today,
          steps: healthData.steps,
          heartRate: healthData.heart_rate_avg ? {
            avg: healthData.heart_rate_avg,
            min: healthData.heart_rate_min,
            max: healthData.heart_rate_max,
          } : null,
          sleepDetails: {
            totalMinutes: healthData.sleep_total_min,
            deepMinutes: healthData.sleep_deep_min,
            remMinutes: healthData.sleep_rem_min,
            coreMinutes: 0,
            lightMinutes: healthData.sleep_light_min,
            inBedMinutes: healthData.sleep_inbed_min || 0,
            awakeMinutes: 0,
            stages: [],
            source: healthData.source,
          },
          activeCalories: healthData.active_calories,
          exerciseMinutes: healthData.exercise_minutes,
          walkingDistanceMeters: healthData.walking_distance_m,
          source: healthData.source,
        } : null,
        latestPrediction: prediction ? {
          phq4Score: prediction.predicted_phq4,
          category: prediction.predicted_category,
          confidence: prediction.confidence,
        } : null,
        trends,
      }));
    } catch (error) {
      console.error('[DataCollection] refreshFromDB error:', error);
    }
  }, [userId]);

  const getHistoricalData = useCallback(async (days: number): Promise<any[]> => {
    if (!userId) return [];

    const endDate = formatDate(new Date());
    const startDate = formatDate(new Date(Date.now() - days * 24 * 60 * 60 * 1000));

    return UnifiedDatabaseService.getHealthDataRange(userId, startDate, endDate);
  }, [userId]);

  // Backward compatibility methods
  const collectToday = useCallback(async (): Promise<MLRawFeatureData | null> => {
    const today = formatDate(new Date());
    try {
      return await UnifiedMLDataCollector.collectFeaturesForDate(today);
    } catch {
      return null;
    }
  }, []);

  const getHistoricalFeatures = useCallback(async (days: number): Promise<MLRawFeatureData[]> => {
    try {
      const allData = await UnifiedMLDataCollector.getAllCollectedData();
      // Filter by requested days window
      const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
      return allData.filter(d => {
        const ts = d.date ? new Date(
          parseInt(d.date.substring(0, 4)),
          parseInt(d.date.substring(4, 6)) - 1,
          parseInt(d.date.substring(6, 8))
        ).getTime() : 0;
        return ts >= cutoff;
      });
    } catch {
      return [];
    }
  }, []);

  const contextValue: DataCollectionContextType = {
    ...state,
    initialize,
    collectNow,
    refreshFromDB,
    getHistoricalData,
    collectToday,
    getHistoricalFeatures,
  };

  return (
    <DataCollectionContext.Provider value={contextValue}>
      {children}
    </DataCollectionContext.Provider>
  );
};

// Compute 7-day trends from SQLite
async function computeTrends(userId: string) {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const formatD = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${y}${m}${dd}`;
    };

    const healthData = await UnifiedDatabaseService.getHealthDataRange(
      userId, formatD(sevenDaysAgo), formatD(now)
    );

    const moods = await UnifiedDatabaseService.getMoodEntries(userId, 7);

    if (healthData.length === 0) {
      return {
        sleep7dAvg: 0, mood7dAvg: 0, steps7dAvg: 0,
        sleepTrend: 'stable' as const, moodTrend: 'stable' as const,
      };
    }

    const sleepValues = healthData.map(h => h.sleep_total_min).filter((v: number) => v > 0);
    const stepValues = healthData.map(h => h.steps).filter((v: number) => v > 0);
    const moodValues = moods.map(m => m.mood);

    const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    // Simple trend: compare first half vs second half
    const trend = (arr: number[]): 'improving' | 'stable' | 'declining' => {
      if (arr.length < 4) return 'stable';
      const mid = Math.floor(arr.length / 2);
      const firstHalf = avg(arr.slice(0, mid));
      const secondHalf = avg(arr.slice(mid));
      const diff = secondHalf - firstHalf;
      const threshold = firstHalf * 0.1;
      if (diff > threshold) return 'improving';
      if (diff < -threshold) return 'declining';
      return 'stable';
    };

    return {
      sleep7dAvg: Math.round(avg(sleepValues)),
      mood7dAvg: Math.round(avg(moodValues) * 10) / 10,
      steps7dAvg: Math.round(avg(stepValues)),
      sleepTrend: trend(sleepValues),
      moodTrend: trend(moodValues),
    };
  } catch {
    return {
      sleep7dAvg: 0, mood7dAvg: 0, steps7dAvg: 0,
      sleepTrend: 'stable' as const, moodTrend: 'stable' as const,
    };
  }
}

// Re-export for backward compatibility
export { UnifiedMLFeaturesProvider } from './UnifiedMLFeaturesContext';
