import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
  Alert,
  Easing,
  InteractionManager,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { PERMISSIONS, request, check, RESULTS } from 'react-native-permissions';
import Voice from '@react-native-voice/voice';
import { useSpeechContext } from '../../contexts/SpeechContext';
import { globalSpeechService } from '../../services/globalSpeechService';
import { audioFeedbackService } from '../../services/audioFeedbackService';

interface AdvancedSpeechInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  numberOfLines?: number;
  style?: any;
  maxLength?: number;
  editable?: boolean;
  inputId?: string;
}

const AdvancedSpeechInput: React.FC<AdvancedSpeechInputProps> = ({
  value,
  onChangeText,
  placeholder = "Start typing...",
  multiline = true,
  numberOfLines = 4,
  style,
  maxLength,
  editable = true,
  inputId
}) => {
  const speechContext = useSpeechContext();
  const uniqueInputId = inputId || `input_${Math.random().toString(36).substr(2, 9)}`;
  
  // State management
  const [isListening, setIsListening] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [partialResults, setPartialResults] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  // Use refs to ensure callbacks always have latest values
  const valueRef = useRef(value);
  const onChangeTextRef = useRef(onChangeText);
  
  // Update refs when props change
  useEffect(() => {
    valueRef.current = value;
    onChangeTextRef.current = onChangeText;
  }, [value, onChangeText]);

  // Animation references - Much simpler and cleaner
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const borderAnim = useRef(new Animated.Value(0)).current;

  // Audio feedback using system sounds
  const playStartSound = useCallback(() => {
    InteractionManager.runAfterInteractions(() => {
      audioFeedbackService.playStartSound();
    });
  }, []);

  const playStopSound = useCallback(() => {
    InteractionManager.runAfterInteractions(() => {
      audioFeedbackService.playStopSound();
    });
  }, []);

  const playSuccessSound = useCallback(() => {
    InteractionManager.runAfterInteractions(() => {
      audioFeedbackService.playSuccessSound();
    });
  }, []);

  const playErrorSound = useCallback(() => {
    InteractionManager.runAfterInteractions(() => {
      audioFeedbackService.playErrorSound();
    });
  }, []);

  // Component setup
  useEffect(() => {
    requestPermissions();
    
    // Register this input with the global service
    globalSpeechService.registerInput(uniqueInputId, {
      onStart: () => {
        console.log(`🎤 ${uniqueInputId} - Speech started`);
        setIsListening(true);
        setPartialResults('');
        setError(null);
        startAnimation();
        playStartSound();
      },
      onEnd: () => {
        console.log(`🎤 ${uniqueInputId} - Speech ended`);
        setIsListening(false);
        setPartialResults('');
        stopAnimation();
        playStopSound();
      },
      onResults: (text: string) => {
        console.log(`🎤 ${uniqueInputId} - Final results received:`, text);
        console.log(`🎤 ${uniqueInputId} - onResults callback CALLED with text: "${text}"`);
        console.log(`🎤 ${uniqueInputId} - Current valueRef:`, valueRef.current);
        console.log(`🎤 ${uniqueInputId} - onChangeTextRef:`, typeof onChangeTextRef.current);
        
        if (text && text.trim()) {
          // CRITICAL FIX: Use refs to avoid stale closure
          const currentValue = valueRef.current || '';
          const newText = currentValue ? `${currentValue} ${text}` : text;
          console.log(`🎤 ${uniqueInputId} - Updating text from "${currentValue}" to "${newText}"`);
          console.log(`🎤 ${uniqueInputId} - About to call onChangeText with:`, newText);
          
          try {
            onChangeTextRef.current(newText);
            console.log(`🎤 ${uniqueInputId} - onChangeText called successfully!`);
            playSuccessSound();
          } catch (error) {
            console.error(`🎤 ${uniqueInputId} - ERROR calling onChangeText:`, error);
          }
        } else {
          console.log(`🎤 ${uniqueInputId} - Empty text, skipping update`);
        }
      },
      onPartialResults: (text: string) => {
        console.log(`🎤 ${uniqueInputId} - Partial results:`, text);
        setPartialResults(text);
      },
      onError: (errorMessage: string) => {
        console.error(`🎤 ${uniqueInputId} - Error:`, errorMessage);
        setError(errorMessage);
        setIsListening(false);
        setPartialResults('');
        stopAnimation();
        playErrorSound();
      }
    });

    return () => {
      globalSpeechService.unregisterInput(uniqueInputId);
    };
  }, [uniqueInputId]); // Remove value and onChangeText from deps since we use refs

  const requestPermissions = async () => {
    try {
      const permission = Platform.OS === 'ios' 
        ? PERMISSIONS.IOS.MICROPHONE 
        : PERMISSIONS.ANDROID.RECORD_AUDIO;

      const currentStatus = await check(permission);
      
      if (currentStatus === RESULTS.GRANTED) {
        setHasPermission(true);
        return;
      }

      if (currentStatus === RESULTS.DENIED) {
        const requestResult = await request(permission);
        setHasPermission(requestResult === RESULTS.GRANTED);
        return;
      }

      setHasPermission(false);
    } catch (err) {
      console.error('🎤 Permission request error:', err);
      setHasPermission(false);
    }
  };

  const startAnimation = () => {
    // Border animation - smooth transition to active state
    Animated.timing(borderAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start();

    // Gentle scale pulse for microphone
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Subtle rotation for visual interest
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      })
    ).start();

    // Recording indicator pulse
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const stopAnimation = () => {
    scaleAnim.stopAnimation();
    rotateAnim.stopAnimation();
    pulseAnim.stopAnimation();
    
    Animated.parallel([
      Animated.timing(borderAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(rotateAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const toggleListening = async () => {
    if (!hasPermission || !editable || isToggling) {
      if (!hasPermission) {
        Alert.alert(
          'Permission Required',
          'Please grant microphone permission to use voice input.',
          [{ text: 'OK' }]
        );
      }
      return;
    }

    setIsToggling(true);
    
    try {
      if (isListening) {
        console.log(`🎤 ${uniqueInputId} - Stopping voice recognition...`);
        // Immediately update UI state to prevent multiple clicks
        setIsListening(false);
        setPartialResults('');
        stopAnimation();
        
        // Then handle the actual stopping
        await speechContext.releaseMicrophoneAccess(uniqueInputId);
      } else {
        console.log(`🎤 ${uniqueInputId} - Starting voice recognition...`);
        setError(null);
        const success = await speechContext.requestMicrophoneAccess(uniqueInputId);
        if (!success) {
          console.log(`🎤 ${uniqueInputId} - Failed to get microphone access`);
          setError('Failed to start voice recognition');
        }
      }
    } catch (err) {
      console.error(`🎤 ${uniqueInputId} - Toggle listening error:`, err);
      setError('Voice recognition failed');
      setIsListening(false);
      setPartialResults('');
      stopAnimation();
    } finally {
      // Add a small delay to prevent rapid clicking
      setTimeout(() => setIsToggling(false), 500);
    }
  };

  const getDisplayValue = () => {
    if (isListening && partialResults) {
      return value + (value ? ' ' : '') + partialResults;
    }
    return value;
  };

  const getMicrophoneIconName = () => {
    if (!hasPermission) return 'mic-off';
    return isListening ? 'mic' : 'mic-outline';
  };

  const isOtherInputActive = speechContext.isAnyInputActive() && !speechContext.isInputActive(uniqueInputId);
  const isThisInputActive = speechContext.isInputActive(uniqueInputId);

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E5E7EB', '#3B82F6'],
  });

  const microphoneBackgroundColor = isThisInputActive && isListening ? '#EF4444' : (isOtherInputActive ? '#9CA3AF' : '#3B82F6');
  const microphoneIconColor = '#FFFFFF';

  return (
    <View style={[styles.container, style]}>
      {/* Input Container with clean modern design */}
      <Animated.View style={[
        styles.inputWrapper,
        {
          borderColor: borderColor,
          shadowColor: borderColor,
        }
      ]}>
        <TextInput
          style={[
            styles.textInput,
            multiline && styles.multilineInput,
            isListening && styles.textInputListening
          ]}
          value={getDisplayValue()}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          multiline={multiline}
          numberOfLines={numberOfLines}
          maxLength={maxLength}
          editable={editable && !isListening}
          textAlignVertical={multiline ? 'top' : 'center'}
          selectionColor="#3B82F6"
        />

        {/* Modern Microphone Button */}
        <TouchableOpacity
          style={[
            styles.micButton,
            { backgroundColor: microphoneBackgroundColor },
            (!hasPermission || !editable || isToggling) && styles.micButtonDisabled,
          ]}
          onPress={toggleListening}
          disabled={!editable || !hasPermission || isToggling}
          activeOpacity={0.8}
        >
          <Animated.View
            style={[
              styles.micIconContainer,
              {
                transform: [
                  { scale: scaleAnim },
                  {
                    rotate: rotateAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    })
                  }
                ],
              },
            ]}
          >
            <Icon
              name={getMicrophoneIconName()}
              size={20}
              color={microphoneIconColor}
            />
          </Animated.View>
          
          {/* Recording indicator dot */}
          {isListening && (
            <Animated.View
              style={[
                styles.recordingDot,
                {
                  transform: [{ scale: pulseAnim }],
                }
              ]}
            />
          )}
        </TouchableOpacity>
      </Animated.View>

      {/* Clean Status Indicator */}
      {isListening && (
        <View style={styles.statusContainer}>
          <View style={styles.listeningIndicator}>
            <Animated.View style={[
              styles.statusDot,
              {
                transform: [{ scale: pulseAnim }],
              }
            ]} />
            <Text style={styles.listeningText}>Recording...</Text>
          </View>
        </View>
      )}

      {/* Partial Results - Clean design */}
      {isListening && partialResults && (
        <View style={styles.partialResultsContainer}>
          <Text style={styles.partialResultsText}>"{partialResults}"</Text>
        </View>
      )}

      {/* Error Message */}
      {error && (
        <View style={styles.errorContainer}>
          <Icon name="warning-outline" size={16} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Other Input Active - Simple message */}
      {isOtherInputActive && (
        <View style={styles.disabledContainer}>
          <Text style={styles.disabledText}>Another input is using the microphone</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  inputWrapper: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  textInput: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingRight: 60, // Space for microphone button
    fontSize: 16,
    fontWeight: '400',
    color: '#374151',
    lineHeight: 24,
    backgroundColor: 'transparent',
  },
  multilineInput: {
    minHeight: 100,
    maxHeight: 200,
    textAlignVertical: 'top',
    paddingTop: 16,
    paddingBottom: 16,
  },
  textInputListening: {
    color: '#3B82F6',
  },
  micButton: {
    position: 'absolute',
    top: '50%',
    right: 12,
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  micButtonDisabled: {
    backgroundColor: '#D1D5DB',
    shadowOpacity: 0,
    elevation: 0,
  },
  micIconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordingDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  statusContainer: {
    marginTop: 8,
    alignItems: 'center',
  },
  listeningIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginRight: 6,
  },
  listeningText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  partialResultsContainer: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#3B82F6',
  },
  partialResultsText: {
    fontSize: 14,
    color: '#3B82F6',
    fontStyle: 'italic',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginLeft: 4,
    fontWeight: '500',
  },
  disabledContainer: {
    marginTop: 8,
    paddingHorizontal: 4,
  },
  disabledText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    fontWeight: '500',
  },
});

export default AdvancedSpeechInput;