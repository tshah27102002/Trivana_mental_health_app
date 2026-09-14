import Voice from 'react-native-voice-hold';
import { DeviceEventEmitter } from 'react-native';

type SpeechRecognizedEvent = { isFinal: boolean };
type SpeechResultsEvent = { value: string[] };
type SpeechErrorEvent = { error: any };

interface VoiceCallbacks {
  onSpeechStart?: (e: any) => void;
  onSpeechRecognized?: (e: SpeechRecognizedEvent) => void;
  onSpeechEnd?: (e: any) => void;
  onSpeechError?: (e: SpeechErrorEvent) => void;
  onSpeechResults?: (e: SpeechResultsEvent) => void;
  onSpeechPartialResults?: (e: SpeechResultsEvent) => void;
}

class GlobalVoiceService {
  private isListening = false;
  private currentCallbacks: VoiceCallbacks | null = null;
  private currentComponentId: string | null = null;

  private listeners: any[] = [];
  private lastPartialResult = '';
  private resultsTimeoutRef: NodeJS.Timeout | null = null;
  private isInterrupted = false;

  constructor() {
    // Set up the global Voice handlers using DeviceEventEmitter
    this.listeners = [
      DeviceEventEmitter.addListener('onSpeechStart', this.handleSpeechStart.bind(this)),
      DeviceEventEmitter.addListener('onSpeechRecognized', this.handleSpeechRecognized.bind(this)),
      DeviceEventEmitter.addListener('onSpeechEnd', this.handleSpeechEnd.bind(this)),
      DeviceEventEmitter.addListener('onSpeechError', this.handleSpeechError.bind(this)),
      DeviceEventEmitter.addListener('onSpeechResults', this.handleSpeechResults.bind(this)),
      DeviceEventEmitter.addListener('onSpeechPartialResults', this.handleSpeechPartialResults.bind(this)),
    ];
  }

  private handleSpeechStart = (e: any) => {
    console.log('🎤 Global - Speech started');
    this.isListening = true;
    // Clear any existing timeout and reset state
    if (this.resultsTimeoutRef) {
      clearTimeout(this.resultsTimeoutRef);
      this.resultsTimeoutRef = null;
    }
    this.lastPartialResult = '';
    this.isInterrupted = false;
    this.currentCallbacks?.onSpeechStart?.(e);
  };

  private handleSpeechRecognized = (e: SpeechRecognizedEvent) => {
    this.currentCallbacks?.onSpeechRecognized?.(e);
  };

  private handleSpeechEnd = (e: any) => {
    console.log('🔇 Global - Speech ended - processing...');
    
    // CRITICAL FIX: Add timeout to ensure we process transcript
    this.resultsTimeoutRef = setTimeout(() => {
      console.log('⏰ Global - Timeout: No final results received, using partial results fallback');
      const fallbackTranscript = this.lastPartialResult;
      if (fallbackTranscript.trim() && !this.isInterrupted) {
        console.log('🔄 Global - Timeout fallback transcript:', fallbackTranscript);
        // Create a mock results event with fallback transcript
        const mockResults = { value: [fallbackTranscript] };
        this.currentCallbacks?.onSpeechResults?.(mockResults);
      }
      this.isListening = false;
      this.currentCallbacks?.onSpeechEnd?.(e);
      this.clearCurrentComponent();
    }, 1000); // Wait 1 second for final results
  };

  private handleSpeechError = (e: any) => {
    console.log('❌ Global - Speech error:', e);
    this.isListening = false;
    this.isInterrupted = true;
    
    // Clear any pending timeout
    if (this.resultsTimeoutRef) {
      clearTimeout(this.resultsTimeoutRef);
      this.resultsTimeoutRef = null;
    }
    
    this.currentCallbacks?.onSpeechError?.(e);
    this.clearCurrentComponent();
  };

  private handleSpeechResults = (e: any) => {
    console.log('📝 Global - Speech results:', e.value);
    
    // Clear the timeout since we got results
    if (this.resultsTimeoutRef) {
      clearTimeout(this.resultsTimeoutRef);
      this.resultsTimeoutRef = null;
    }

    if (e.value && e.value.length > 0) {
      const finalTranscript = e.value[0];
      console.log('⚡ Global - Fast transcript:', finalTranscript);
      this.currentCallbacks?.onSpeechResults?.(e);
    } else {
      // CRITICAL FIX: Use partial results as fallback
      console.log('⚠️ Global - Final results empty, checking partial results...');
      const fallbackTranscript = this.lastPartialResult;
      if (fallbackTranscript.trim()) {
        console.log('🔄 Global - Using fallback transcript:', fallbackTranscript);
        const mockResults = { value: [fallbackTranscript] };
        this.currentCallbacks?.onSpeechResults?.(mockResults);
      }
    }
  };

  private handleSpeechPartialResults = (e: any) => {
    console.log('🔄 Global - Partial results:', e.value);
    
    if (e.value && e.value.length > 0) {
      const partialTranscript = e.value[0];
      // CRITICAL FIX: Store the last partial result for fallback
      if (partialTranscript.trim()) {
        this.lastPartialResult = partialTranscript;
      }
    }
    
    this.currentCallbacks?.onSpeechPartialResults?.(e);
  };

  private clearCurrentComponent() {
    this.currentCallbacks = null;
    this.currentComponentId = null;
    
    // Clear any pending timeout
    if (this.resultsTimeoutRef) {
      clearTimeout(this.resultsTimeoutRef);
      this.resultsTimeoutRef = null;
    }
  }

  async startListening(componentId: string, callbacks: VoiceCallbacks): Promise<boolean> {
    // Stop any existing recognition first
    if (this.isListening) {
      await this.stopListening();
    }

    this.currentComponentId = componentId;
    this.currentCallbacks = callbacks;

    try {
      console.log(`🎤 Starting speech recognition for component: ${componentId}`);
      
      // Check if speech recognition is available
      const isAvailable = await Voice.isAvailable();
      console.log('🔍 Voice recognition available:', isAvailable);
      
      if (!isAvailable) {
        console.log('❌ Speech recognition not available on this device');
        this.clearCurrentComponent();
        return false;
      }

      // Get available speech recognition services
      try {
        const services = await Voice.getSpeechRecognitionServices();
        console.log('🔧 Available speech services:', services);
      } catch (serviceError) {
        console.log('⚠️ Could not get speech services:', serviceError);
      }

      // Start speech recognition with react-native-voice-hold
      await Voice.start('en-US');
      return true;
    } catch (error) {
      console.log('❌ Start Listening Error:', error);
      this.clearCurrentComponent();
      return false;
    }
  }

  async stopListening(): Promise<void> {
    try {
      console.log('🛑 Stopping speech recognition...');
      await Voice.stop();
    } catch (error) {
      console.log('❌ Stop Listening Error:', error);
    }
    this.clearCurrentComponent();
  }

  getIsListening(): boolean {
    return this.isListening;
  }

  getCurrentComponentId(): string | null {
    return this.currentComponentId;
  }

  async destroy(): Promise<void> {
    try {
      await Voice.destroy();
      // Clean up event listeners
      this.listeners.forEach(listener => listener.remove());
      this.listeners = [];
    } catch (error) {
      console.log('Voice cleanup error:', error);
    }
    this.clearCurrentComponent();
  }
}

export const globalVoiceService = new GlobalVoiceService();
export default globalVoiceService;