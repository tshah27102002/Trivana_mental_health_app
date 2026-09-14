import React, {useEffect, useState, useRef} from 'react';
import {Platform} from 'react-native';
import {View, TextInput, TouchableOpacity, StyleSheet, PermissionsAndroid} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import globalVoiceService from '../services/globalVoiceService';
// Import types from globalVoiceService
type SpeechRecognizedEvent = { isFinal: boolean };
type SpeechResultsEvent = { value: string[] };
type SpeechErrorEvent = { error: any };

interface VoiceTextInputProps {
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  style?: any;
  inputStyle?: any;
  placeholderTextColor?: string;
  multiline?: boolean;
}

const VoiceTextInput: React.FC<VoiceTextInputProps> = ({
  placeholder = 'Type or speak...',
  value,
  onChangeText,
  style,
  inputStyle,
  placeholderTextColor = '#999',
  multiline = false
}) => {
  const componentId = useRef(`voice-input-${Math.random().toString(36).substr(2, 9)}`).current;
  const [isListening, setIsListening] = useState(false);
  const [recognized, setRecognized] = useState('');
  const [error, setError] = useState('');
  const [results, setResults] = useState<string[]>([]);
  const [partialResults, setPartialResults] = useState<string[]>([]);
  const [timeoutId, setTimeoutId] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const androidPermissionChecking = async () => {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'This app needs access to your microphone to recognize speech',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          console.log('✅ Microphone permission granted');
        } else {
          console.log('❌ Microphone permission denied');
        }
      }
    };

    androidPermissionChecking();

    // Check if this component is currently the active one
    const checkActiveStatus = () => {
      const currentComponent = globalVoiceService.getCurrentComponentId();
      const globalIsListening = globalVoiceService.getIsListening();
      
      if (currentComponent === componentId && globalIsListening) {
        setIsListening(true);
      } else {
        setIsListening(false);
      }
    };

    // Check status periodically
    const interval = setInterval(checkActiveStatus, 100);

    return () => {
      clearInterval(interval);
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [componentId, timeoutId]);

  const onSpeechStart = (e: any) => {
    console.log('🎤 Speech started: ', e);
    console.log(`🎯 Component ${componentId} is now listening...`);
    setIsListening(true);
    setError('');
  };

  const onSpeechRecognized = (e: SpeechRecognizedEvent) => {
    console.log('🎯 Speech recognized: ', e);
    setRecognized('√');
  };

  const onSpeechEnd = (e: any) => {
    console.log('🛑 Speech ended: ', e);
    setIsListening(false);
  };

  const onSpeechError = (e: SpeechErrorEvent) => {
    console.log('❌ Speech error: ', e);
    console.log('🔍 Error details:', {
      code: e.error?.code,
      message: e.error?.message,
      fullError: e.error
    });
    
    setIsListening(false);
    setError(JSON.stringify(e.error));
    
    // Handle common errors gracefully
    if (e.error?.code === '7' || e.error?.code === '11') {
      // No match or didn't understand - just silent fail, let user try again
      console.log('🔄 Speech not understood, ready to try again');
    } else if (e.error?.code === '5') {
      // Client side error - might be network issue
      console.log('🌐 Network or device issue, ready to try again');
    } else if (e.error?.code === '8') {
      // Recognition service busy
      console.log('⏳ Recognition service busy, try again');
    } else if (e.error?.code === '9') {
      // Insufficient permissions
      console.log('🔒 Insufficient permissions');
    } else {
      console.log(`🔍 Unknown error code: ${e.error?.code} - ${e.error?.message}`);
    }
  };

  const onSpeechResults = (e: SpeechResultsEvent) => {
    console.log('✅ Speech results: ', e);
    console.log('📝 All results:', e.value);
    console.log('🎯 Best result:', e.value?.[0]);
    
    if (e.value && e.value.length > 0) {
      const text = e.value[0];
      setResults(e.value);
      onChangeText(text);
      setError(''); // Clear any previous errors
      console.log(`✨ Successfully set text for ${componentId}: "${text}"`);
    } else {
      console.log('❌ No speech results received');
    }
  };

  const onSpeechPartialResults = (e: SpeechResultsEvent) => {
    console.log('🔄 Partial results: ', e);
    if (e.value && e.value.length > 0) {
      setPartialResults(e.value);
      // Optionally show partial results in real-time
      // onChangeText(e.value[0]);
    }
  };

  const clearState = () => {
    setRecognized('');
    setError('');
    setResults([]);
    setPartialResults([]);
  };

  const startListening = async () => {
    clearState();
    
    // Clear any existing timeout
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    
    const callbacks = {
      onSpeechStart,
      onSpeechRecognized,
      onSpeechEnd,
      onSpeechError,
      onSpeechResults,
      onSpeechPartialResults,
    };

    const success = await globalVoiceService.startListening(componentId, callbacks);
    
    if (success) {
      // Auto-stop after 10 seconds to prevent hanging
      const newTimeoutId = setTimeout(async () => {
        const currentComponent = globalVoiceService.getCurrentComponentId();
        if (currentComponent === componentId) {
          console.log('⏰ Auto-stopping speech recognition after 10 seconds');
          await stopListening();
        }
      }, 10000);
      setTimeoutId(newTimeoutId);
    }
  };

  const stopListening = async () => {
    // Clear timeout
    if (timeoutId) {
      clearTimeout(timeoutId);
      setTimeoutId(null);
    }
    
    // Only stop if this component is currently active
    const currentComponent = globalVoiceService.getCurrentComponentId();
    if (currentComponent === componentId) {
      await globalVoiceService.stopListening();
    }
  };

  const styles = StyleSheet.create({
    container: {
      flexDirection: 'row',
      backgroundColor: '#f1f1f1',
      borderRadius: 30,
      alignItems: multiline ? 'flex-start' : 'center',
      paddingHorizontal: 15,
      paddingVertical: multiline ? 10 : 0,
      margin: 10,
      elevation: 3,
      ...style,
    },
    input: {
      flex: 1,
      minHeight: multiline ? 100 : 45,
      fontSize: 16,
      color: '#000',
      textAlignVertical: multiline ? 'top' : 'center',
      ...inputStyle,
    },
    iconContainer: {
      marginLeft: 10,
      paddingTop: multiline ? 5 : 0,
    },
    dotsContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#333',
      marginHorizontal: 2,
    }
  });

  return (
    <View style={styles.container}>
      <TextInput
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
        placeholderTextColor={placeholderTextColor}
        multiline={multiline}
      />

      <TouchableOpacity
        onPress={() => {
          isListening ? stopListening() : startListening();
        }}
        style={styles.iconContainer}
      >
        {isListening ? (
          <View style={styles.dotsContainer}>
            <View style={[styles.dot, { backgroundColor: recognized ? '#22C55E' : '#EF4444' }]}/>
            <View style={[styles.dot, { backgroundColor: recognized ? '#22C55E' : '#EF4444' }]}/>
            <View style={[styles.dot, { backgroundColor: recognized ? '#22C55E' : '#EF4444' }]}/>
          </View>
        ) : (
          <Icon 
            name={error ? 'microphone-off' : 'microphone'} 
            size={24} 
            color={error ? '#EF4444' : (results.length > 0 ? '#22C55E' : '#333')}
          />
        )}
      </TouchableOpacity>
    </View>
  );
};

export default VoiceTextInput;