/**
 * ML DATA CONTEXT
 * Centralized state management for ML data collection and predictions
 * Provides real-time access to collected data, predictions, and system status
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import UnifiedMLDataCollector, { MLRawFeatureData } from '../services/UnifiedMLDataCollector';
import MLPredictionService, { ActivityScores, PredictionResult } from '../services/MLPredictionService';
import ImprovedBackgroundCollectionService from '../services/ImprovedBackgroundCollectionService';

interface MLDataState {
  // Collection state
  isCollecting: boolean;
  collectedData: MLRawFeatureData[];
  currentDayData: MLRawFeatureData | null;

  // Prediction state
  todayScores: ActivityScores | null;
  tomorrowPrediction: PredictionResult | null;
  predictionHistory: PredictionResult[];

  // System status
  systemStatus: {
    totalDays: number;
    lastCollectionDate: string | null;
    lastPredictionDate: string | null;
    errorCount: number;
    isInitialized: boolean;
  };

  // Loading states
  isLoading: boolean;
  isPredicting: boolean;

  // Error state
  error: string | null;
}

interface MLDataContextType extends MLDataState {
  // Actions
  refreshData: () => Promise<void>;
  collectTodayData: () => Promise<void>;
  runPrediction: () => Promise<void>;
  getDataForDate: (date: string) => Promise<MLRawFeatureData | null>;
  getScoresForDate: (date: string) => Promise<ActivityScores | null>;
  clearError: () => void;

  // Utility
  formatDate: (date: Date) => string;
}

const MLDataContext = createContext<MLDataContextType | undefined>(undefined);

export const useMLData = () => {
  const context = useContext(MLDataContext);
  if (!context) {
    throw new Error('useMLData must be used within MLDataProvider');
  }
  return context;
};

interface MLDataProviderProps {
  children: ReactNode;
  userId: string;
  autoRefresh?: boolean;
  refreshInterval?: number; // milliseconds
}

export const MLDataProvider: React.FC<MLDataProviderProps> = ({
  children,
  userId,
  autoRefresh = true,
  refreshInterval = 30000, // 30 seconds
}) => {
  const [state, setState] = useState<MLDataState>({
    isCollecting: false,
    collectedData: [],
    currentDayData: null,
    todayScores: null,
    tomorrowPrediction: null,
    predictionHistory: [],
    systemStatus: {
      totalDays: 0,
      lastCollectionDate: null,
      lastPredictionDate: null,
      errorCount: 0,
      isInitialized: false,
    },
    isLoading: true,
    isPredicting: false,
    error: null,
  });

  // Format date helper
  const formatDate = useCallback((date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }, []);

  // Load all data
  const refreshData = useCallback(async () => {
    try {
      console.log('🔄 Refreshing ML data...');

      // Get all collected data
      const allData = await UnifiedMLDataCollector.getAllCollectedData();
      const today = formatDate(new Date());
      const todayData = allData.find(d => d.date === today) || null;

      // Get today's scores
      const scores = await MLPredictionService.getLatestPrediction();

      // Get prediction history (last 7 days)
      const predHistory: PredictionResult[] = [];
      for (let i = 0; i < 7; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = formatDate(date);
        const pred = await MLPredictionService.getLatestPrediction();
        if (pred) predHistory.push(pred);
      }

      // Get background collection status
      const bgStatus = await ImprovedBackgroundCollectionService.getScheduleStatus();

      setState(prev => ({
        ...prev,
        collectedData: allData,
        currentDayData: todayData,
        todayScores: scores?.predicted_scores || null,
        tomorrowPrediction: scores || null,
        predictionHistory: predHistory,
        isCollecting: bgStatus.isRunning,
        systemStatus: {
          totalDays: allData.length,
          lastCollectionDate: bgStatus.lastCollectionTimestamp ? new Date(bgStatus.lastCollectionTimestamp).toISOString().slice(0, 10).replace(/-/g, '') : null,
          lastPredictionDate: today,
          errorCount: 0,
          isInitialized: true,
        },
        isLoading: false,
        error: null,
      }));

      console.log('✅ ML data refreshed');
    } catch (error) {
      console.error('❌ Error refreshing ML data:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to refresh data',
      }));
    }
  }, [formatDate]);

  // Collect today's data
  const collectTodayData = useCallback(async () => {
    try {
      console.log('📊 Collecting today\'s data...');
      setState(prev => ({ ...prev, isLoading: true }));

      const today = formatDate(new Date());
      const data = await UnifiedMLDataCollector.collectFeaturesForDate(today);

      await refreshData();

      console.log('✅ Today\'s data collected');
    } catch (error) {
      console.error('❌ Error collecting data:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Failed to collect data',
      }));
    }
  }, [formatDate, refreshData]);

  // Run prediction pipeline
  const runPrediction = useCallback(async () => {
    try {
      console.log('🤖 Running prediction pipeline...');
      setState(prev => ({ ...prev, isPredicting: true }));

      const result = await MLPredictionService.runCompletePipeline();

      setState(prev => ({
        ...prev,
        todayScores: result.todayScores,
        tomorrowPrediction: result.tomorrowPrediction,
        isPredicting: false,
      }));

      await refreshData();

      console.log('✅ Prediction complete');
    } catch (error) {
      console.error('❌ Error running prediction:', error);
      setState(prev => ({
        ...prev,
        isPredicting: false,
        error: error instanceof Error ? error.message : 'Failed to run prediction',
      }));
    }
  }, [refreshData]);

  // Get data for specific date
  const getDataForDate = useCallback(async (date: string): Promise<MLRawFeatureData | null> => {
    try {
      return await UnifiedMLDataCollector.getFeatures(date);
    } catch (error) {
      console.error('❌ Error getting data for date:', error);
      return null;
    }
  }, []);

  // Get scores for specific date
  const getScoresForDate = useCallback(async (date: string): Promise<ActivityScores | null> => {
    try {
      // This would need to be implemented in MLPredictionService
      // For now, return null
      return null;
    } catch (error) {
      console.error('❌ Error getting scores for date:', error);
      return null;
    }
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // Initialize on mount
  useEffect(() => {
    const initialize = async () => {
      try {
        console.log('🚀 Initializing ML Data Context...');

        // Initialize services
        await UnifiedMLDataCollector.initialize(userId);
        MLPredictionService.initialize(userId);

        // Load initial data
        await refreshData();

        console.log('✅ ML Data Context initialized');
      } catch (error) {
        console.error('❌ Failed to initialize ML Data Context:', error);
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: error instanceof Error ? error.message : 'Failed to initialize',
        }));
      }
    };

    initialize();
  }, [userId, refreshData]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      refreshData();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, refreshData]);

  const contextValue: MLDataContextType = {
    ...state,
    refreshData,
    collectTodayData,
    runPrediction,
    getDataForDate,
    getScoresForDate,
    clearError,
    formatDate,
  };

  return (
    <MLDataContext.Provider value={contextValue}>
      {children}
    </MLDataContext.Provider>
  );
};

export default MLDataContext;
