/**
 * Model Download Context
 * Manages global model download state across the entire app
 * Allows background downloading while user navigates freely
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import qwenModelService, { ModelDownloadProgress } from '../services/qwenModelService';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ModelDownloadContextType {
  isDownloading: boolean;
  isInitializing: boolean;
  isReady: boolean;
  progress: ModelDownloadProgress | null;
  error: string | null;
  startDownload: () => Promise<void>;
  initializeModel: () => Promise<void>;
  retryDownload: () => Promise<void>;
  dismissError: () => void;
}

const ModelDownloadContext = createContext<ModelDownloadContextType | undefined>(undefined);

export const useModelDownload = () => {
  const context = useContext(ModelDownloadContext);
  if (!context) {
    throw new Error('useModelDownload must be used within ModelDownloadProvider');
  }
  return context;
};

interface ModelDownloadProviderProps {
  children: ReactNode;
}

export const ModelDownloadProvider: React.FC<ModelDownloadProviderProps> = ({ children }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [progress, setProgress] = useState<ModelDownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Check model status on mount
  useEffect(() => {
    checkModelStatus();
  }, []);

  const checkModelStatus = async () => {
    try {
      const status = await qwenModelService.getModelStatus();

      if (status.initialized) {
        setIsReady(true);
        console.log('✅ Model already ready');
      } else if (status.downloaded) {
        // Model is on disk — do NOT auto-initialize here.
        // Loading a 2GB+ model silently in the background exceeds iOS memory limits
        // and causes an OOM kill loop. The model is initialized lazily when the
        // user opens the chat screen for the first time.
        console.log('📦 Model downloaded — will initialize when chat opens');
      } else {
        console.log('📥 Model not downloaded');
        setTimeout(() => {
          startDownloadInBackground();
        }, 3000);
      }
    } catch (error) {
      console.error('Error checking model status:', error);
    }
  };

  const startDownloadInBackground = async () => {
    try {
      // Check if user has used chat before
      const hasUsedChat = await AsyncStorage.getItem('has_used_vana_chat');

      // Only auto-download if user has shown interest in chat
      if (hasUsedChat === 'true') {
        console.log('🚀 Auto-starting model download in background...');
        await startDownload();
      }
    } catch (error) {
      console.error('Error auto-starting download:', error);
    }
  };

  const startDownload = async () => {
    try {
      setIsDownloading(true);
      setError(null);

      // Subscribe to progress updates
      const unsubscribe = qwenModelService.subscribeToProgress((progressUpdate) => {
        setProgress(progressUpdate);

        if (progressUpdate.stage === 'complete') {
          console.log('✅ Download complete — model ready, will initialize when chat opens');
          setIsDownloading(false);
          // Do NOT call initializeModel() here — loading the model immediately after
          // download causes an OOM kill. Initialization happens lazily via ensureModelReady()
          // when the user opens the chat screen.
        } else if (progressUpdate.stage === 'error') {
          console.error('❌ Download error:', progressUpdate.error);
          setIsDownloading(false);
          setError(progressUpdate.error || 'Download failed');
        }
      });

      await qwenModelService.downloadModel();
      // Reset downloading flag. When model was already on disk, no progress
      // event fires (so 'complete' callback never resets it). Calling
      // setIsDownloading(false) here is idempotent if the callback already ran.
      setIsDownloading(false);
      unsubscribe();
    } catch (error: any) {
      console.error('❌ Download failed:', error);
      setIsDownloading(false);
      setError(error.message || 'Download failed');
    }
  };

  const initializeModel = async () => {
    try {
      setIsInitializing(true);
      setError(null);

      await qwenModelService.initializeModel();

      console.log('✅ Model initialized and ready');
      setIsReady(true);
      setIsInitializing(false);
    } catch (error: any) {
      console.error('❌ Initialization failed:', error);
      setIsInitializing(false);
      setError(error.message || 'Initialization failed');
    }
  };

  const retryDownload = async () => {
    setError(null);
    await startDownload();
  };

  const dismissError = () => {
    setError(null);
  };

  const value: ModelDownloadContextType = {
    isDownloading,
    isInitializing,
    isReady,
    progress,
    error,
    startDownload,
    initializeModel,
    retryDownload,
    dismissError,
  };

  return (
    <ModelDownloadContext.Provider value={value}>
      {children}
    </ModelDownloadContext.Provider>
  );
};
