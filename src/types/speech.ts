export interface SpeechRecognitionResult {
  text: string;
  confidence: number;
  isFinal: boolean;
  timestamp: number;
}

export interface SpeechRecognitionError {
  code: SpeechErrorCode;
  message: string;
  details?: any;
}

export enum SpeechErrorCode {
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  AUDIO_ERROR = 'AUDIO_ERROR',
  SERVICE_NOT_AVAILABLE = 'SERVICE_NOT_AVAILABLE',
  TIMEOUT = 'TIMEOUT',
  RECOGNITION_ERROR = 'RECOGNITION_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export enum SpeechState {
  IDLE = 'IDLE',
  INITIALIZING = 'INITIALIZING',
  LISTENING = 'LISTENING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR',
}

export interface SpeechToTextConfig {
  language: string;
  maxResults?: number;
  partialResults?: boolean;
  timeout?: number;
  enablePunctuation?: boolean;
  enableContinuousRecognition?: boolean;
  silenceTimeout?: number;
}

export interface SpeechToTextHookProps {
  onResult: (result: SpeechRecognitionResult) => void;
  onError: (error: SpeechRecognitionError) => void;
  onStateChange: (state: SpeechState) => void;
  config?: Partial<SpeechToTextConfig>;
}

export interface SpeechToTextReturn {
  state: SpeechState;
  startListening: () => Promise<void>;
  stopListening: () => Promise<void>;
  isListening: boolean;
  isProcessing: boolean;
  hasPermission: boolean;
  requestPermission: () => Promise<boolean>;
  currentText: string;
  error: SpeechRecognitionError | null;
  clearError: () => void;
  reset: () => void;
}

export interface SpeechPermissionStatus {
  granted: boolean;
  canAsk: boolean;
  blocked: boolean;
}

export interface SpeechButtonProps {
  onTextReceived: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
  style?: any;
  size?: 'small' | 'medium' | 'large';
  variant?: 'primary' | 'secondary' | 'minimal';
  showWaveform?: boolean;
  language?: string;
}

export interface AudioVisualizerProps {
  isActive: boolean;
  audioLevel: number;
  size?: number;
  color?: string;
}

export interface SpeechInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  style?: any;
  speechConfig?: Partial<SpeechToTextConfig>;
  disabled?: boolean;
  showSpeechButton?: boolean;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  onSpeechError?: (error: SpeechRecognitionError) => void;
}