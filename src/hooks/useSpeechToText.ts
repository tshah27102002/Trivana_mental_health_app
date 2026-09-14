import { useState, useEffect, useCallback, useRef } from 'react';
import {
  SpeechRecognitionResult,
  SpeechRecognitionError,
  SpeechState,
  SpeechToTextConfig,
  SpeechToTextHookProps,
  SpeechToTextReturn,
  SpeechErrorCode,
} from '../types/speech';
import speechService from '../services/speechService';
import speechPermissionService from '../services/speechPermissionService';

const DEFAULT_CONFIG: SpeechToTextConfig = {
  language: 'en-US',
  maxResults: 5,
  partialResults: true,
  timeout: 30000,
  enablePunctuation: true,
  enableContinuousRecognition: false,
  silenceTimeout: 3000,
};

export const useSpeechToText = ({
  onResult,
  onError,
  onStateChange,
  config = {},
}: SpeechToTextHookProps): SpeechToTextReturn => {
  const [state, setState] = useState<SpeechState>(SpeechState.IDLE);
  const [hasPermission, setHasPermission] = useState(false);
  const [currentText, setCurrentText] = useState('');
  const [error, setError] = useState<SpeechRecognitionError | null>(null);
  
  const configRef = useRef<SpeechToTextConfig>({ ...DEFAULT_CONFIG, ...config });
  const isListeningRef = useRef(false);
  const isProcessingRef = useRef(false);

  // Update config when props change
  useEffect(() => {
    configRef.current = { ...DEFAULT_CONFIG, ...config };
    speechService.updateConfig(configRef.current);
  }, [config]);

  // Check permission on mount
  useEffect(() => {
    const checkPermission = async () => {
      const status = await speechPermissionService.checkPermission();
      setHasPermission(status.granted);
    };
    
    checkPermission();
  }, []);

  // Handle state changes
  const handleStateChange = useCallback((newState: SpeechState) => {
    setState(newState);
    
    isListeningRef.current = newState === SpeechState.LISTENING;
    isProcessingRef.current = newState === SpeechState.PROCESSING;
    
    // Clear error when starting new session
    if (newState === SpeechState.INITIALIZING) {
      setError(null);
    }
    
    onStateChange(newState);
  }, [onStateChange]);

  // Handle speech results
  const handleResult = useCallback((result: SpeechRecognitionResult) => {
    setCurrentText(result.text);
    onResult(result);
  }, [onResult]);

  // Handle speech errors
  const handleError = useCallback((speechError: SpeechRecognitionError) => {
    setError(speechError);
    
    // Update permission status if it's a permission error
    if (speechError.code === SpeechErrorCode.PERMISSION_DENIED) {
      setHasPermission(false);
    }
    
    onError(speechError);
  }, [onError]);

  // Request microphone permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const granted = await speechPermissionService.requestPermission();
      setHasPermission(granted);
      
      if (!granted) {
        const permissionError: SpeechRecognitionError = {
          code: SpeechErrorCode.PERMISSION_DENIED,
          message: 'Microphone permission is required for speech-to-text functionality.',
        };
        handleError(permissionError);
      }
      
      return granted;
    } catch (error) {
      console.error('Error requesting permission:', error);
      const permissionError: SpeechRecognitionError = {
        code: SpeechErrorCode.PERMISSION_DENIED,
        message: 'Failed to request microphone permission.',
        details: error,
      };
      handleError(permissionError);
      return false;
    }
  }, [handleError]);

  // Start listening
  const startListening = useCallback(async (): Promise<void> => {
    if (isListeningRef.current || isProcessingRef.current) {
      console.warn('Speech recognition is already active');
      return;
    }

    try {
      // Check permission first
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) {
          return;
        }
      }

      // Clear previous state
      setCurrentText('');
      setError(null);

      // Start speech recognition
      await speechService.startListening(
        handleResult,
        handleError,
        handleStateChange,
        configRef.current
      );
    } catch (error) {
      console.error('Failed to start listening:', error);
      const speechError: SpeechRecognitionError = {
        code: SpeechErrorCode.RECOGNITION_ERROR,
        message: 'Failed to start speech recognition.',
        details: error,
      };
      handleError(speechError);
    }
  }, [hasPermission, requestPermission, handleResult, handleError, handleStateChange]);

  // Stop listening
  const stopListening = useCallback(async (): Promise<void> => {
    if (!isListeningRef.current) {
      console.warn('Speech recognition is not active');
      return;
    }

    try {
      await speechService.stopListening();
    } catch (error) {
      console.error('Failed to stop listening:', error);
      const speechError: SpeechRecognitionError = {
        code: SpeechErrorCode.RECOGNITION_ERROR,
        message: 'Failed to stop speech recognition.',
        details: error,
      };
      handleError(speechError);
    }
  }, [handleError]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Reset everything
  const reset = useCallback(() => {
    setCurrentText('');
    setError(null);
    setState(SpeechState.IDLE);
    isListeningRef.current = false;
    isProcessingRef.current = false;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isListeningRef.current) {
        speechService.cancelListening().catch(console.error);
      }
    };
  }, []);

  return {
    state,
    startListening,
    stopListening,
    isListening: isListeningRef.current,
    isProcessing: isProcessingRef.current,
    hasPermission,
    requestPermission,
    currentText,
    error,
    clearError,
    reset,
  };
};

export default useSpeechToText;