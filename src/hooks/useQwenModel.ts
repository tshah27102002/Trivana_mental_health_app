import { useState, useEffect, useCallback, useRef } from 'react';
import qwenModelService, { ModelDownloadProgress } from '../services/qwenModelService';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface QwenModelState {
  isInitialized: boolean;
  isLoading: boolean;
  isDownloading: boolean;
  downloadProgress: ModelDownloadProgress | null;
  error: string | null;
  modelStatus: {
    downloaded: boolean;
    initialized: boolean;
    modelPath: string;
    modelSize?: number;
    downloadDate?: string;
    initDate?: string;
  } | null;
}

interface QwenModelActions {
  downloadModel: () => Promise<void>;
  initializeModel: () => Promise<void>;
  ensureModelReady: () => Promise<void>;
  generateResponse: (message: string, options?: any) => Promise<{ text: string; tokens?: any; model: string }>;
  generateStreamingResponse: (
    message: string,
    onToken: (data: { token: string; text: string }) => void,
    options?: any
  ) => Promise<{ text: string; tokens?: any; model: string }>;
  cleanupModel: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  clearError: () => void;
}

export interface UseQwenModel extends QwenModelState, QwenModelActions {}

export const useQwenModel = (): UseQwenModel => {
  const [state, setState] = useState<QwenModelState>({
    isInitialized: false,
    isLoading: false,
    isDownloading: false,
    downloadProgress: null,
    error: null,
    modelStatus: null
  });

  const progressUnsubscribeRef = useRef<(() => void) | null>(null);
  const initializationPromiseRef = useRef<Promise<void> | null>(null);

  // Subscribe to download progress on mount
  useEffect(() => {
    const unsubscribe = qwenModelService.subscribeToProgress((progress) => {
      setState(prev => ({
        ...prev,
        downloadProgress: progress,
        isDownloading: progress.stage === 'downloading' || progress.stage === 'initializing'
      }));
    });

    progressUnsubscribeRef.current = unsubscribe;

    return () => {
      unsubscribe();
    };
  }, []);

  // Load initial status and set up periodic sync
  useEffect(() => {
    const loadInitialStatus = async () => {
      try {
        const status = await qwenModelService.getModelStatus();
        setState(prev => ({
          ...prev,
          modelStatus: status,
          isInitialized: status.initialized
        }));

        // Do NOT auto-initialize here — loading a 2GB+ model in the background
        // exceeds iOS memory limits and crashes the app. The model is initialized
        // lazily via ensureModelReady() when the user first sends a message.
      } catch (error) {
        console.error('Error loading initial status:', error);
        setState(prev => ({
          ...prev,
          error: error.message
        }));
      }
    };

    loadInitialStatus();

    // Set up periodic state sync to catch state mismatches
    // Start with more frequent checks, then reduce frequency
    let checkCount = 0;
    const syncInterval = setInterval(() => {
      const serviceInitialized = qwenModelService.isModelInitialized();
      setState(prev => {
        if (prev.isInitialized !== serviceInitialized) {
          console.log(`🔄 Syncing state: service=${serviceInitialized}, hook=${prev.isInitialized}`);
          return { ...prev, isInitialized: serviceInitialized };
        }
        return prev;
      });
      
      checkCount++;
      // After 30 frequent checks (15 seconds), switch to less frequent checks
      if (checkCount === 30) {
        clearInterval(syncInterval);
        setInterval(() => {
          const serviceInitialized = qwenModelService.isModelInitialized();
          setState(prev => {
            if (prev.isInitialized !== serviceInitialized) {
              console.log(`🔄 Syncing state (slow): service=${serviceInitialized}, hook=${prev.isInitialized}`);
              return { ...prev, isInitialized: serviceInitialized };
            }
            return prev;
          });
        }, 5000); // Check every 5 seconds after initial period
      }
    }, 500); // Check every 500ms initially

    return () => {
      clearInterval(syncInterval);
    };
  }, []);

  const downloadModel = useCallback(async (): Promise<void> => {
    try {
      setState(prev => ({ ...prev, error: null, isLoading: true }));
      
      console.log('🤖 Starting Qwen model download...');
      await qwenModelService.downloadModel();
      
      // Refresh status after download
      const status = await qwenModelService.getModelStatus();
      setState(prev => ({
        ...prev,
        modelStatus: status,
        isLoading: false
      }));

      console.log('🤖 Qwen model download completed');
    } catch (error) {
      console.error('Error downloading model:', error);
      setState(prev => ({
        ...prev,
        error: error.message,
        isLoading: false
      }));
      throw error;
    }
  }, []);

  const initializeModel = useCallback(async (): Promise<void> => {
    try {
      setState(prev => ({ ...prev, error: null, isLoading: true }));
      
      console.log('🤖 Initializing Qwen model...');
      await qwenModelService.initializeModel();
      
      // Refresh status after initialization
      const status = await qwenModelService.getModelStatus();
      setState(prev => ({
        ...prev,
        modelStatus: status,
        isInitialized: status.initialized,
        isLoading: false
      }));

      console.log('🤖 Qwen model initialization completed');
    } catch (error) {
      console.error('Error initializing model:', error);
      setState(prev => ({
        ...prev,
        error: error.message,
        isInitialized: false,
        isLoading: false
      }));
      throw error;
    }
  }, []);

  const ensureModelReady = useCallback(async (): Promise<void> => {
    // Avoid multiple simultaneous initialization attempts
    if (initializationPromiseRef.current) {
      return initializationPromiseRef.current;
    }

    try {
      // Check if already ready using the service directly (not stale state)
      if (qwenModelService.isModelInitialized()) {
        // Update state to reflect reality if it's out of sync
        setState(prev => {
          if (!prev.isInitialized) {
            return { ...prev, isInitialized: true };
          }
          return prev;
        });
        return;
      }

      console.log('🤖 Ensuring Qwen model is ready...');
      
      const initPromise = qwenModelService.ensureModelReady();
      initializationPromiseRef.current = initPromise;
      
      setState(prev => ({ ...prev, error: null, isLoading: true }));
      
      await initPromise;
      
      // Refresh status
      const status = await qwenModelService.getModelStatus();
      setState(prev => ({
        ...prev,
        modelStatus: status,
        isInitialized: status.initialized,
        isLoading: false
      }));

      console.log('🤖 Qwen model is ready for use');
      
      // Force immediate state sync after model is ready
      setTimeout(() => {
        const serviceInitialized = qwenModelService.isModelInitialized();
        setState(prev => {
          if (prev.isInitialized !== serviceInitialized) {
            console.log(`🔄 Immediate sync after model ready: service=${serviceInitialized}, hook=${prev.isInitialized}`);
            return { ...prev, isInitialized: serviceInitialized };
          }
          return prev;
        });
      }, 100); // Small delay to ensure the service is fully ready
    } catch (error) {
      console.error('Error ensuring model ready:', error);
      setState(prev => ({
        ...prev,
        error: error.message,
        isInitialized: false,
        isLoading: false
      }));
      throw error;
    } finally {
      initializationPromiseRef.current = null;
    }
  }, []);

  const generateResponse = useCallback(async (
    message: string,
    options: any = {}
  ): Promise<{ text: string; tokens?: any; model: string }> => {
    try {
      setState(prev => ({ ...prev, error: null }));
      
      await ensureModelReady();
      
      console.log('🤖 Generating response with Qwen model...');
      const response = await qwenModelService.generateResponse(message, options);
      
      console.log('🤖 Response generated successfully');
      return response;
    } catch (error) {
      console.error('Error generating response:', error);
      setState(prev => ({ ...prev, error: error.message }));
      throw error;
    }
  }, [ensureModelReady]);

  const generateStreamingResponse = useCallback(async (
    message: string,
    onToken: (data: { token: string; text: string }) => void,
    options: any = {}
  ): Promise<{ text: string; tokens?: any; model: string }> => {
    try {
      setState(prev => ({ ...prev, error: null }));
      
      await ensureModelReady();
      
      console.log('🤖 Generating streaming response with Qwen model...');
      const response = await qwenModelService.generateStreamingResponse(message, onToken, options);
      
      console.log('🤖 Streaming response completed');
      return response;
    } catch (error) {
      console.error('Error generating streaming response:', error);
      setState(prev => ({ ...prev, error: error.message }));
      throw error;
    }
  }, [ensureModelReady]);

  const cleanupModel = useCallback(async (): Promise<void> => {
    try {
      setState(prev => ({ ...prev, error: null, isLoading: true }));
      
      await qwenModelService.cleanupModel();
      
      // Reset state
      setState(prev => ({
        ...prev,
        isInitialized: false,
        isLoading: false,
        modelStatus: null
      }));

      console.log('🤖 Model cleanup completed');
    } catch (error) {
      console.error('Error cleaning up model:', error);
      setState(prev => ({
        ...prev,
        error: error.message,
        isLoading: false
      }));
      throw error;
    }
  }, []);

  const refreshStatus = useCallback(async (): Promise<void> => {
    try {
      const status = await qwenModelService.getModelStatus();
      setState(prev => ({
        ...prev,
        modelStatus: status,
        isInitialized: status.initialized
      }));
    } catch (error) {
      console.error('Error refreshing status:', error);
      setState(prev => ({ ...prev, error: error.message }));
    }
  }, []);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  return {
    // State
    isInitialized: state.isInitialized,
    isLoading: state.isLoading,
    isDownloading: state.isDownloading,
    downloadProgress: state.downloadProgress,
    error: state.error,
    modelStatus: state.modelStatus,
    
    // Actions
    downloadModel,
    initializeModel,
    ensureModelReady,
    generateResponse,
    generateStreamingResponse,
    cleanupModel,
    refreshStatus,
    clearError
  };
};