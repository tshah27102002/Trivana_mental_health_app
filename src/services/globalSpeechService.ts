import { Alert, DeviceEventEmitter } from 'react-native';
import Voice from '@react-native-voice/voice';
import { PERMISSIONS, request, check, RESULTS } from 'react-native-permissions';
import { Platform } from 'react-native';

class GlobalSpeechService {
  private isInitialized = false;
  private isListening = false;
  private activeInputId: string | null = null;
  private listeners: Map<string, {
    onStart: () => void;
    onEnd: () => void;
    onResults: (text: string) => void;
    onPartialResults: (text: string) => void;
    onError: (error: string) => void;
  }> = new Map();
  private currentTimeout: NodeJS.Timeout | null = null;

  async initialize() {
    if (this.isInitialized) return true;

    try {
      console.log('🎤 Initializing global speech service');
      
      // Clean up any existing state first
      await this.forceStopListening();
      
      // Check if speech recognition is available
      const isAvailable = await Voice.isAvailable();
      if (!isAvailable) {
        console.error('🎤 Speech recognition not available');
        return false;
      }

      this.setupGlobalListeners();
      
      this.isInitialized = true;
      console.log('🎤 Global speech service initialized successfully');
      return true;
    } catch (error) {
      console.error('🎤 Failed to initialize global speech service:', error);
      this.isInitialized = false;
      return false;
    }
  }

  private setupGlobalListeners() {
    // Clean up any existing listeners first to prevent duplicates
    Voice.onSpeechStart = null;
    Voice.onSpeechEnd = null;
    Voice.onSpeechResults = null;
    Voice.onSpeechPartialResults = null;
    Voice.onSpeechError = null;
    
    // Set up event listeners using Voice library
    Voice.onSpeechStart = () => {
      console.log('🎤 Global - Speech started');
      this.isListening = true;
      if (this.activeInputId) {
        const listener = this.listeners.get(this.activeInputId);
        listener?.onStart();
      }
    };

    Voice.onSpeechEnd = () => {
      console.log('🎤 Global - Speech ended');
      const previousInputId = this.activeInputId;
      this.isListening = false;
      
      if (previousInputId) {
        const listener = this.listeners.get(previousInputId);
        listener?.onEnd();
      }
    };

    Voice.onSpeechResults = (event) => {
      console.log('🎤 Global - Final results:', event);
      console.log(`🎤 Global - activeInputId: ${this.activeInputId}`);
      console.log(`🎤 Global - registered listeners:`, Array.from(this.listeners.keys()));
      
      const currentInputId = this.activeInputId;
      
      if (currentInputId) {
        const listener = this.listeners.get(currentInputId);
        console.log(`🎤 Global - listener found for ${currentInputId}:`, !!listener);
        
        let resultText = '';
        if (event?.value && Array.isArray(event.value) && event.value.length > 0) {
          resultText = event.value[0];
        } else if (typeof event?.value === 'string') {
          resultText = event.value;
        }
        
        console.log(`🎤 Global - resultText: "${resultText}"`);
        
        if (resultText && resultText.trim()) {
          console.log(`🎤 Global - About to call onResults for ${currentInputId} with: "${resultText}"`);
          if (listener && listener.onResults) {
            console.log(`🎤 Global - Calling onResults now...`);
            listener.onResults(resultText.trim());
            console.log(`🎤 Global - onResults called successfully`);
          } else {
            console.error(`🎤 Global - ERROR: No onResults callback for ${currentInputId}`);
          }
        } else {
          console.log(`🎤 Global - Empty result text, skipping`);
        }
        
        // Reset the activeInputId after processing results
        this.activeInputId = null;
        console.log(`🎤 Global - Reset activeInputId after processing results`);
      } else {
        console.log(`🎤 Global - No activeInputId, skipping results`);
      }
    };

    Voice.onSpeechPartialResults = (event) => {
      if (this.activeInputId) {
        const listener = this.listeners.get(this.activeInputId);
        let partialText = '';
        if (event?.value && Array.isArray(event.value) && event.value.length > 0) {
          partialText = event.value[0];
        } else if (typeof event?.value === 'string') {
          partialText = event.value;
        }
        listener?.onPartialResults(partialText);
      }
    };

    Voice.onSpeechError = (event) => {
      console.error('🎤 Global - Speech error:', event);
      const previousInputId = this.activeInputId;
      
      if (this.currentTimeout) {
        clearTimeout(this.currentTimeout);
        this.currentTimeout = null;
      }
      
      // Handle specific error codes
      const errorCode = event?.error?.code || event?.code;
      const errorMessage = event?.error?.message || event?.message || 'Speech recognition failed';
      
      // Error code 5 is "Client side error" - usually means permission or initialization issue
      if (errorCode === '5' || errorCode === 5) {
        console.log('🎤 Client side error detected, resetting speech service...');
        this.isInitialized = false;
        // Force cleanup and reinitialize on next use
        this.forceStopListening().then(() => {
          console.log('🎤 Speech service reset complete');
        });
      } else {
        // For non-critical errors, just clean up state
        this.isListening = false;
        this.activeInputId = null;
      }
      
      if (previousInputId) {
        const listener = this.listeners.get(previousInputId);
        listener?.onError(errorMessage);
      }
    };
  }

  registerInput(inputId: string, callbacks: {
    onStart: () => void;
    onEnd: () => void;
    onResults: (text: string) => void;
    onPartialResults: (text: string) => void;
    onError: (error: string) => void;
  }) {
    console.log(`🎤 Registering input: ${inputId}`);
    this.listeners.set(inputId, callbacks);
  }

  unregisterInput(inputId: string) {
    console.log(`🎤 Unregistering input: ${inputId}`);
    this.listeners.delete(inputId);
    if (this.activeInputId === inputId) {
      this.forceStopListening();
    }
  }

  async startListening(inputId: string): Promise<boolean> {
    console.log(`🎤 Start listening request from: ${inputId}`);
    console.log(`🎤 Current state - isListening: ${this.isListening}, activeInputId: ${this.activeInputId}`);

    if (!this.isInitialized) {
      const initialized = await this.initialize();
      if (!initialized) {
        return false;
      }
    }

    // Check permissions first
    try {
      const permission = Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.MICROPHONE 
        : PERMISSIONS.ANDROID.RECORD_AUDIO;

      const currentStatus = await check(permission);
      
      if (currentStatus !== RESULTS.GRANTED) {
        if (currentStatus === RESULTS.DENIED) {
          const requestResult = await request(permission);
          if (requestResult !== RESULTS.GRANTED) {
            console.error('🎤 Microphone permission denied');
            return false;
          }
        } else {
          console.error('🎤 Microphone permission not available');
          return false;
        }
      }
    } catch (err) {
      console.error('🎤 Permission check error:', err);
      return false;
    }

    // If another input is already using the microphone, stop it first
    if (this.isListening && this.activeInputId && this.activeInputId !== inputId) {
      console.log(`🎤 Stopping previous input: ${this.activeInputId} for new input: ${inputId}`);
      await this.forceStopListening();
      // Small delay to ensure cleanup
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // If already listening for this input, don't start again
    if (this.isListening && this.activeInputId === inputId) {
      console.log(`🎤 Already listening for this input: ${inputId}`);
      return false;
    }

    try {
      this.activeInputId = inputId;
      console.log(`🎤 Starting speech recognition for input: ${inputId}`);
      await Voice.start('en-US');
      
      // Auto-stop after 15 seconds
      this.currentTimeout = setTimeout(() => {
        if (this.isListening && this.activeInputId === inputId) {
          console.log('🎤 Auto-stopping due to timeout');
          this.forceStopListening();
        }
      }, 15000);

      return true;
    } catch (error) {
      console.error('🎤 Failed to start listening:', error);
      this.activeInputId = null;
      return false;
    }
  }

  async stopListening(): Promise<void> {
    if (!this.isListening) return;

    try {
      console.log('🎤 Stopping speech recognition');
      await Voice.stop();
      
      if (this.currentTimeout) {
        clearTimeout(this.currentTimeout);
        this.currentTimeout = null;
      }
    } catch (error) {
      console.error('🎤 Failed to stop listening:', error);
    }
    
    this.isListening = false;
    this.activeInputId = null;
  }

  async forceStopListening(): Promise<void> {
    console.log('🎤 Force stopping speech recognition');
    const previousInputId = this.activeInputId;
    
    try {
      if (this.isListening) {
        await Voice.cancel();
      }
      
      // Also try to destroy and clean up completely
      await Voice.destroy();
      
      if (this.currentTimeout) {
        clearTimeout(this.currentTimeout);
        this.currentTimeout = null;
      }
    } catch (error) {
      console.error('🎤 Error force stopping:', error);
      // Continue with cleanup even if there's an error
    }
    
    this.isListening = false;
    this.activeInputId = null;
    
    // Notify the previous input that it's been stopped
    if (previousInputId) {
      const listener = this.listeners.get(previousInputId);
      listener?.onEnd();
    }
  }

  isInputActive(inputId: string): boolean {
    return this.activeInputId === inputId && this.isListening;
  }

  getActiveInputId(): string | null {
    return this.activeInputId;
  }

  isCurrentlyListening(): boolean {
    return this.isListening;
  }

  async destroy() {
    try {
      if (this.isListening) {
        await this.forceStopListening();
      }
      
      // Clean up event listeners
      Voice.onSpeechStart = null;
      Voice.onSpeechEnd = null;
      Voice.onSpeechResults = null;
      Voice.onSpeechPartialResults = null;
      Voice.onSpeechError = null;
      
      if (this.currentTimeout) {
        clearTimeout(this.currentTimeout);
        this.currentTimeout = null;
      }
      
      await Voice.destroy();
      this.listeners.clear();
      this.isInitialized = false;
      this.activeInputId = null;
    } catch (error) {
      console.error('🎤 Error destroying speech service:', error);
    }
  }
}

export const globalSpeechService = new GlobalSpeechService();