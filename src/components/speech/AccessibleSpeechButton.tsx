import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Dimensions,
  Alert,
  AccessibilityInfo,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SpeechButtonProps, SpeechState, SpeechErrorCode } from '../../types/speech';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import AudioVisualizer from './AudioVisualizer';

const { width } = Dimensions.get('window');

const AccessibleSpeechButton: React.FC<SpeechButtonProps> = ({
  onTextReceived,
  placeholder = 'Tap to speak',
  disabled = false,
  style,
  size = 'medium',
  variant = 'primary',
  showWaveform = true,
  language = 'en-US',
}) => {
  const [isPressed, setIsPressed] = useState(false);
  const [transcriptText, setTranscriptText] = useState('');
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);
  const announcementTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check if screen reader is enabled
  React.useEffect(() => {
    const checkScreenReader = async () => {
      try {
        const isEnabled = await AccessibilityInfo.isScreenReaderEnabled();
        setScreenReaderEnabled(isEnabled);
      } catch (error) {
        console.error('Error checking screen reader status:', error);
      }
    };
    
    checkScreenReader();
    
    const subscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setScreenReaderEnabled
    );
    
    return () => subscription?.remove();
  }, []);

  const announceToScreenReader = useCallback((message: string) => {
    if (screenReaderEnabled) {
      // Clear any existing announcement timeout
      if (announcementTimeoutRef.current) {
        clearTimeout(announcementTimeoutRef.current);
      }
      
      // Announce after a short delay to ensure it's heard
      announcementTimeoutRef.current = setTimeout(() => {
        AccessibilityInfo.announceForAccessibility(message);
      }, 100);
    }
  }, [screenReaderEnabled]);

  const handleResult = useCallback((result) => {
    setTranscriptText(result.text);
    
    if (result.isFinal) {
      onTextReceived(result.text);
      announceToScreenReader(`Speech recognized: ${result.text}`);
    } else if (screenReaderEnabled) {
      // For screen readers, announce partial results less frequently
      announceToScreenReader(`Listening: ${result.text}`);
    }
  }, [onTextReceived, announceToScreenReader, screenReaderEnabled]);

  const handleError = useCallback((error) => {
    let errorMessage = 'Speech recognition failed. Please try again.';
    let accessibilityMessage = 'Speech recognition error occurred.';

    switch (error.code) {
      case SpeechErrorCode.PERMISSION_DENIED:
        errorMessage = 'Microphone permission is required. Please enable it in your device settings.';
        accessibilityMessage = 'Microphone permission denied. Please enable microphone access in settings.';
        break;
      case SpeechErrorCode.NETWORK_ERROR:
        errorMessage = 'Network error. Please check your internet connection and try again.';
        accessibilityMessage = 'Network error. Check internet connection and try again.';
        break;
      case SpeechErrorCode.AUDIO_ERROR:
        errorMessage = 'Audio recording error. Please check your microphone and try again.';
        accessibilityMessage = 'Microphone error. Please check your microphone.';
        break;
      case SpeechErrorCode.TIMEOUT:
        errorMessage = 'Speech recognition timed out. Please try again.';
        accessibilityMessage = 'Speech recognition timed out. Try speaking again.';
        break;
      case SpeechErrorCode.SERVICE_NOT_AVAILABLE:
        errorMessage = 'Speech recognition service is not available. Please try again later.';
        accessibilityMessage = 'Speech recognition service unavailable. Try again later.';
        break;
      default:
        errorMessage = error.message || 'An error occurred during speech recognition.';
        accessibilityMessage = 'Speech recognition error occurred.';
    }

    // Announce error to screen reader
    announceToScreenReader(accessibilityMessage);

    Alert.alert('Speech Recognition Error', errorMessage, [
      { text: 'OK', style: 'default' }
    ]);

    setTranscriptText('');
  }, [announceToScreenReader]);

  const handleStateChange = useCallback((state) => {
    let announcement = '';
    
    switch (state) {
      case SpeechState.INITIALIZING:
        announcement = 'Initializing speech recognition';
        break;
      case SpeechState.LISTENING:
        announcement = 'Listening for speech. Start speaking now.';
        break;
      case SpeechState.PROCESSING:
        announcement = 'Processing speech';
        break;
      case SpeechState.COMPLETED:
        announcement = 'Speech recognition completed';
        setIsPressed(false);
        break;
      case SpeechState.ERROR:
        announcement = 'Speech recognition error';
        setIsPressed(false);
        break;
      default:
        break;
    }
    
    if (announcement) {
      announceToScreenReader(announcement);
    }
  }, [announceToScreenReader]);

  const {
    state,
    startListening,
    stopListening,
    isListening,
    isProcessing,
    hasPermission,
    requestPermission,
    currentText,
    error,
    clearError,
    reset,
  } = useSpeechToText({
    onResult: handleResult,
    onError: handleError,
    onStateChange: handleStateChange,
    config: {
      language,
      partialResults: true,
      timeout: 30000,
      silenceTimeout: 3000,
    },
  });

  const handlePress = useCallback(async () => {
    if (disabled) return;

    if (isListening) {
      await stopListening();
      setIsPressed(false);
      announceToScreenReader('Stopped listening');
    } else {
      clearError();
      setTranscriptText('');
      setIsPressed(true);
      announceToScreenReader('Starting speech recognition');
      await startListening();
    }
  }, [disabled, isListening, stopListening, startListening, clearError, announceToScreenReader]);

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return { width: 40, height: 40, iconSize: 16 };
      case 'large':
        return { width: 80, height: 80, iconSize: 32 };
      default:
        return { width: 56, height: 56, iconSize: 24 };
    }
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'secondary':
        return {
          backgroundColor: '#F1F5F9',
          borderColor: '#CBD5E1',
          iconColor: '#64748B',
        };
      case 'minimal':
        return {
          backgroundColor: 'transparent',
          borderColor: '#E2E8F0',
          iconColor: '#64748B',
        };
      default:
        return {
          backgroundColor: '#3B82F6',
          borderColor: '#3B82F6',
          iconColor: '#FFFFFF',
        };
    }
  };

  const sizeStyles = getSizeStyles();
  const variantStyles = getVariantStyles();

  const getButtonContent = () => {
    if (isListening) {
      return showWaveform ? (
        <AudioVisualizer 
          isActive={true} 
          audioLevel={0.7} 
          size={sizeStyles.width * 0.6}
          color={variantStyles.iconColor}
        />
      ) : (
        <Text style={[styles.icon, { fontSize: sizeStyles.iconSize, color: variantStyles.iconColor }]}>
          ⏸️
        </Text>
      );
    }

    if (isProcessing) {
      return (
        <Text style={[styles.icon, { fontSize: sizeStyles.iconSize, color: variantStyles.iconColor }]}>
          ⏳
        </Text>
      );
    }

    return (
      <Text style={[styles.icon, { fontSize: sizeStyles.iconSize, color: variantStyles.iconColor }]}>
        🎤
      </Text>
    );
  };

  const getAccessibilityState = () => {
    return {
      disabled: disabled,
      selected: isListening,
      busy: isProcessing,
    };
  };

  const getAccessibilityLabel = () => {
    if (isListening) {
      return 'Stop speech recognition';
    }
    if (isProcessing) {
      return 'Processing speech';
    }
    if (error) {
      return 'Speech recognition error. Tap to try again.';
    }
    return 'Start speech recognition';
  };

  const getAccessibilityHint = () => {
    if (isListening) {
      return 'Tap to stop listening and process your speech';
    }
    if (error) {
      return 'Double tap to retry speech recognition';
    }
    return 'Double tap to start speaking and convert your speech to text';
  };

  const getAccessibilityValue = () => {
    if (currentText) {
      return { text: `Current text: ${currentText}` };
    }
    if (isListening) {
      return { text: 'Listening for speech' };
    }
    if (isProcessing) {
      return { text: 'Processing speech' };
    }
    return undefined;
  };

  const getStatusText = () => {
    if (isListening) {
      return currentText || 'Listening...';
    }
    if (isProcessing) {
      return 'Processing...';
    }
    if (error) {
      return 'Error occurred';
    }
    return placeholder;
  };

  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity
        style={[
          styles.button,
          {
            width: sizeStyles.width,
            height: sizeStyles.height,
            backgroundColor: disabled ? '#94A3B8' : variantStyles.backgroundColor,
            borderColor: disabled ? '#94A3B8' : variantStyles.borderColor,
            transform: [{ scale: isPressed ? 0.95 : 1 }],
          },
        ]}
        onPress={handlePress}
        disabled={disabled}
        activeOpacity={0.8}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={getAccessibilityLabel()}
        accessibilityHint={getAccessibilityHint()}
        accessibilityState={getAccessibilityState()}
        accessibilityValue={getAccessibilityValue()}
      >
        {variant === 'primary' && !disabled ? (
          <LinearGradient
            colors={isListening ? ['#EF4444', '#DC2626'] : ['#3B82F6', '#1D4ED8']}
            style={[styles.gradientButton, { borderRadius: sizeStyles.width / 2 }]}
          >
            {getButtonContent()}
          </LinearGradient>
        ) : (
          getButtonContent()
        )}
      </TouchableOpacity>

      {/* Status text */}
      <Text 
        style={[
          styles.statusText,
          {
            color: error ? '#EF4444' : isListening ? '#3B82F6' : '#64748B',
            fontSize: size === 'small' ? 12 : size === 'large' ? 16 : 14,
          }
        ]}
        accessible={true}
        accessibilityRole="text"
        accessibilityLabel={`Status: ${getStatusText()}`}
      >
        {getStatusText()}
      </Text>

      {/* Transcript preview */}
      {transcriptText && !error && (
        <View style={styles.transcriptContainer}>
          <Text 
            style={styles.transcriptText} 
            numberOfLines={2}
            accessible={true}
            accessibilityRole="text"
            accessibilityLabel={`Recognized text: ${transcriptText}`}
          >
            "{transcriptText}"
          </Text>
        </View>
      )}

      {/* Permission prompt */}
      {!hasPermission && (
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={requestPermission}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Grant microphone permission"
          accessibilityHint="Double tap to open permission settings"
        >
          <Text style={styles.permissionText}>
            Grant microphone permission
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
  },
  button: {
    borderRadius: 28,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  gradientButton: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  icon: {
    textAlign: 'center',
  },
  statusText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    maxWidth: width * 0.6,
  },
  transcriptContainer: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    maxWidth: width * 0.8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  transcriptText: {
    fontSize: 13,
    color: '#374151',
    fontStyle: 'italic',
    textAlign: 'center',
    lineHeight: 18,
  },
  permissionButton: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  permissionText: {
    fontSize: 12,
    color: '#D97706',
    fontWeight: '500',
  },
});

export default AccessibleSpeechButton;