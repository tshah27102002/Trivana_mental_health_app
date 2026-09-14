import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { globalSpeechService } from '../services/globalSpeechService';

interface SpeechContextType {
  activeInputId: string | null;
  requestMicrophoneAccess: (inputId: string) => Promise<boolean>;
  releaseMicrophoneAccess: (inputId: string) => Promise<void>;
  isInputActive: (inputId: string) => boolean;
  isAnyInputActive: () => boolean;
}

const SpeechContext = createContext<SpeechContextType | null>(null);

export const SpeechProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeInputId, setActiveInputId] = useState<string | null>(null);

  useEffect(() => {
    // Initialize global speech service
    globalSpeechService.initialize();
    
    return () => {
      globalSpeechService.destroy();
    };
  }, []);

  const requestMicrophoneAccess = useCallback(async (inputId: string): Promise<boolean> => {
    console.log(`🎯 SpeechContext - Requesting access for: ${inputId}`);
    
    // Always update state first
    setActiveInputId(inputId);
    
    const success = await globalSpeechService.startListening(inputId);
    if (!success) {
      // Reset state if failed
      setActiveInputId(null);
    }
    
    console.log(`🎯 SpeechContext - Access ${success ? 'granted' : 'denied'} for: ${inputId}`);
    return success;
  }, []);

  const releaseMicrophoneAccess = useCallback(async (inputId: string) => {
    console.log(`🎯 SpeechContext - Releasing access for: ${inputId}`);
    
    // Always try to stop and reset state, regardless of current activeInputId
    // This handles cases where state gets out of sync
    try {
      await globalSpeechService.stopListening();
    } catch (error) {
      console.error('🎯 SpeechContext - Error stopping listening:', error);
      // Force stop if regular stop fails
      await globalSpeechService.forceStopListening();
    }
    
    // Always reset state when releasing access
    setActiveInputId(null);
    console.log(`🎯 SpeechContext - Access released for: ${inputId}`);
  }, []);

  const isInputActive = useCallback((inputId: string): boolean => {
    return activeInputId === inputId && globalSpeechService.isInputActive(inputId);
  }, [activeInputId]);

  const isAnyInputActive = useCallback((): boolean => {
    return globalSpeechService.isCurrentlyListening();
  }, []);

  const value: SpeechContextType = {
    activeInputId,
    requestMicrophoneAccess,
    releaseMicrophoneAccess,
    isInputActive,
    isAnyInputActive,
  };

  return (
    <SpeechContext.Provider value={value}>
      {children}
    </SpeechContext.Provider>
  );
};

export const useSpeechContext = (): SpeechContextType => {
  const context = useContext(SpeechContext);
  if (!context) {
    throw new Error('useSpeechContext must be used within a SpeechProvider');
  }
  return context;
};