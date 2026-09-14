/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  Dimensions,
  Alert,
  Keyboard,
  Platform,
} from 'react-native';
import { SpeechInputProps, SpeechState, SpeechErrorCode, SpeechRecognitionError } from '../../types/speech';
import { useSpeechToText } from '../../hooks/useSpeechToText';
import AudioVisualizer from './AudioVisualizer';

const { width } = Dimensions.get('window');

const SpeechInput: React.FC<SpeechInputProps> = ({
  value,
  onChangeText,
  placeholder = 'Type or tap microphone to speak...',
  multiline = false,
  style,
  speechConfig,
  disabled = false,
  showSpeechButton = true,
  onSpeechStart,
  onSpeechEnd,
  onSpeechError,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [cursorPosition, setCursorPosition] = useState(0);
  const textInputRef = useRef<TextInput>(null);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', () => {
      setIsKeyboardVisible(true);
    });
    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const handleResult = useCallback((result: { isFinal: any; text: string | any[]; }) => {
    if (result.isFinal) {
      // Insert speech text at cursor position or append if no cursor position
      const beforeCursor = value.substring(0, cursorPosition);
      const afterCursor = value.substring(cursorPosition);
      const newText = beforeCursor + (beforeCursor ? ' ' : '') + result.text + afterCursor;
      
      onChangeText(newText);
      
      // Update cursor position
      const newCursorPosition = beforeCursor.length + result.text.length + (beforeCursor ? 1 : 0);
      setCursorPosition(newCursorPosition);
      
      // Focus back to text input
      setTimeout(() => {
        textInputRef.current?.focus();
        textInputRef.current?.setSelection(newCursorPosition, newCursorPosition);
      }, 100);
    }
  }, [value, cursorPosition, onChangeText]);

  const handleError = useCallback((error: SpeechRecognitionError) => {
    let errorMessage = 'Speech recognition failed. Please try again.';

    switch (error.code) {
      case SpeechErrorCode.PERMISSION_DENIED:
        errorMessage = 'Microphone permission is required for speech-to-text.';
        break;
      case SpeechErrorCode.NETWORK_ERROR:
        errorMessage = 'Network error. Please check your connection.';
        break;
      case SpeechErrorCode.TIMEOUT:
        errorMessage = 'Speech recognition timed out. Please try again.';
        break;
      default:
        errorMessage = error.message || 'Speech recognition error occurred.';
    }

    onSpeechError?.(error);
    
    // Show a subtle error indication
    Alert.alert('Speech Recognition', errorMessage, [
      { text: 'OK', style: 'default' }
    ]);
  }, [onSpeechError]);

  const handleStateChange = useCallback((state: SpeechState) => {
    if (state === SpeechState.LISTENING) {
      onSpeechStart?.();
      // Dismiss keyboard when starting speech
      Keyboard.dismiss();
    } else if (state === SpeechState.COMPLETED || state === SpeechState.ERROR) {
      onSpeechEnd?.();
    }
  }, [onSpeechStart, onSpeechEnd]);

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
  } = useSpeechToText({
    onResult: handleResult,
    onError: handleError,
    onStateChange: handleStateChange,
    config: {
      language: 'en-US',
      partialResults: true,
      timeout: 30000,
      silenceTimeout: 3000,
      ...speechConfig,
    },
  });

  const handleSpeechButtonPress = useCallback(async () => {
    if (disabled) return;

    if (isListening) {
      await stopListening();
    } else {
      clearError();
      await startListening();
    }
  }, [disabled, isListening, stopListening, startListening, clearError]);

  const handleTextInputFocus = useCallback(() => {
    setIsFocused(true);
  }, []);

  const handleTextInputBlur = useCallback(() => {
    setIsFocused(false);
  }, []);

  const handleSelectionChange = useCallback((event: { nativeEvent: { selection: { start: React.SetStateAction<number>; }; }; }) => {
    setCursorPosition(event.nativeEvent.selection.start);
  }, []);

  const getSpeechButtonIcon = () => {
    if (isListening) {
      return '⏸️';
    }
    if (isProcessing) {
      return '⏳';
    }
    if (error) {
      return '❗';
    }
    return '🎤';
  };

  const getSpeechButtonColor = () => {
    if (isListening) {
      return '#EF4444';
    }
    if (error) {
      return '#F59E0B';
    }
    return '#3B82F6';
  };

  const containerStyle = [
    styles.container,
    {
      borderColor: isFocused ? '#3B82F6' : '#E2E8F0',
      backgroundColor: disabled ? '#F8FAFC' : '#FFFFFF',
    },
    style,
  ];

  return (
    <View style={styles.wrapper}>
      <View style={containerStyle}>
        <TextInput
          ref={textInputRef}
          style={[
            styles.textInput,
            {
              minHeight: multiline ? 80 : 44,
              maxHeight: multiline ? 200 : 44,
              color: disabled ? '#94A3B8' : '#1F2937',
              paddingRight: showSpeechButton ? 50 : 16,
            },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={handleTextInputFocus}
          onBlur={handleTextInputBlur}
          onSelectionChange={handleSelectionChange}
          editable={!disabled}
          blurOnSubmit={!multiline}
        />

        {showSpeechButton && (
          <TouchableOpacity
            style={[
              styles.speechButton,
              {
                opacity: disabled ? 0.5 : 1,
              },
            ]}
            onPress={handleSpeechButtonPress}
            disabled={disabled}
            activeOpacity={0.7}
          >
            {isListening ? (
              <AudioVisualizer
                isActive={true}
                audioLevel={0.7}
                size={20}
                color={getSpeechButtonColor()}
              />
            ) : (
              <Text style={[styles.speechButtonIcon, { color: getSpeechButtonColor() }]}>
                {getSpeechButtonIcon()}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Speech feedback */}
      {isListening && currentText && (
        <View style={styles.speechFeedback}>
          <Text style={styles.speechFeedbackText}>
            "{currentText}"
          </Text>
        </View>
      )}

      {/* Permission prompt */}
      {!hasPermission && showSpeechButton && (
        <TouchableOpacity
          style={styles.permissionPrompt}
          onPress={requestPermission}
        >
          <Text style={styles.permissionText}>
            🎤 Grant microphone permission for speech-to-text
          </Text>
        </TouchableOpacity>
      )}

      {/* Error message */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            {error.message}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  container: {
    borderWidth: 1,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    position: 'relative',
  },
  textInput: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    lineHeight: 24,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
  },
  speechButton: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  speechButtonIcon: {
    fontSize: 18,
  },
  speechFeedback: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#EBF8FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  speechFeedbackText: {
    fontSize: 14,
    color: '#1E40AF',
    fontStyle: 'italic',
  },
  permissionPrompt: {
    marginTop: 8,
    paddingHorizontal: 12,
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
    textAlign: 'center',
  },
  errorContainer: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    textAlign: 'center',
  },
});

export default SpeechInput;