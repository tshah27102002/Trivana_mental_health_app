import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Text,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Voice from 'react-native-voice-hold';

interface VoiceHoldInputProps {
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  style?: any;
  inputStyle?: any;
  placeholderTextColor?: string;
  multiline?: boolean;
}

const VoiceHoldInput: React.FC<VoiceHoldInputProps> = ({
  placeholder = 'Type or hold to speak...',
  value,
  onChangeText,
  style,
  inputStyle,
  placeholderTextColor = '#999',
  multiline = false
}) => {
  const [isListening, setIsListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  
  // Refs for fallback mechanism (as per documentation)
  const lastPartialResult = useRef<string>('');
  const resultsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInterrupted = useRef<boolean>(false);

  useEffect(() => {
    let listeners: any[] = [];
    
    const setupListeners = () => {
      // Use unique identifiers to avoid conflicts with globalVoiceService
      const onSpeechStart = DeviceEventEmitter.addListener('onSpeechStart', (e: any) => {
        console.log('🎤 VoiceHoldInput - Speech started');
        setIsListening(true);
        
        // Clear any existing timeout
        if (resultsTimeoutRef.current) {
          clearTimeout(resultsTimeoutRef.current);
          resultsTimeoutRef.current = null;
        }
        lastPartialResult.current = '';
        isInterrupted.current = false;
      });

      const onSpeechEnd = DeviceEventEmitter.addListener('onSpeechEnd', (e: any) => {
        console.log('🔇 VoiceHoldInput - Speech ended - processing...');
        setIsListening(false);
        
        // Add timeout to ensure we process transcript (as per documentation)
        resultsTimeoutRef.current = setTimeout(() => {
          console.log('⏰ VoiceHoldInput - Timeout: Using partial results');
          const fallbackTranscript = lastPartialResult.current;
          if (fallbackTranscript.trim() && !isInterrupted.current) {
            console.log('🔄 VoiceHoldInput - Fallback transcript:', fallbackTranscript);
            handleTranscript(fallbackTranscript);
          }
        }, 1000); // Wait 1 second for final results
      });

      const onSpeechResults = DeviceEventEmitter.addListener('onSpeechResults', (e: any) => {
        console.log('📝 VoiceHoldInput - Speech results:', e.value);
        
        // Clear the timeout since we got results
        if (resultsTimeoutRef.current) {
          clearTimeout(resultsTimeoutRef.current);
          resultsTimeoutRef.current = null;
        }

        if (e.value && e.value.length > 0) {
          const finalTranscript = e.value[0];
          console.log('⚡ VoiceHoldInput - Final transcript:', finalTranscript);
          handleTranscript(finalTranscript);
        } else {
          // Use partial results as fallback (as per documentation)
          console.log('⚠️ VoiceHoldInput - Final results empty, checking partial results...');
          const fallbackTranscript = lastPartialResult.current;
          if (fallbackTranscript.trim()) {
            console.log('🔄 VoiceHoldInput - Using fallback transcript:', fallbackTranscript);
            handleTranscript(fallbackTranscript);
          }
        }
      });

      const onSpeechPartialResults = DeviceEventEmitter.addListener('onSpeechPartialResults', (e: any) => {
        console.log('🔄 VoiceHoldInput - Partial results:', e.value);
        if (e.value && e.value.length > 0) {
          const partialTranscript = e.value[0];
          // Store the last partial result for fallback (as per documentation)
          if (partialTranscript.trim()) {
            lastPartialResult.current = partialTranscript;
          }
        }
      });

      const onSpeechError = DeviceEventEmitter.addListener('onSpeechError', (e: any) => {
        console.error('❌ VoiceHoldInput - Speech error:', e);
        setIsListening(false);
        isInterrupted.current = true;
        
        // Clear timeout on error
        if (resultsTimeoutRef.current) {
          clearTimeout(resultsTimeoutRef.current);
          resultsTimeoutRef.current = null;
        }
        
        // Only show alert if error is not a simple "no match" or interrupted
        const errorCode = e.error?.code;
        if (errorCode !== '7' && errorCode !== '11' && errorCode !== '5') {
          Alert.alert('Voice Error', 'Speech recognition failed. Please try again.');
        }
      });

      listeners = [onSpeechStart, onSpeechEnd, onSpeechResults, onSpeechPartialResults, onSpeechError];
    };

    setupListeners();

    return () => {
      // Cleanup all listeners
      listeners.forEach(listener => listener?.remove());
      
      // Clear timeout on cleanup
      if (resultsTimeoutRef.current) {
        clearTimeout(resultsTimeoutRef.current);
        resultsTimeoutRef.current = null;
      }
      
      // Stop any ongoing voice recognition
      Voice.stop().catch(console.error);
    };
  }, []);

  const handleTranscript = (transcript: string) => {
    console.log('🎯 Processing transcript:', transcript);
    setLastTranscript(transcript);
    
    // Append to existing text if there's content, otherwise replace
    if (value.trim()) {
      onChangeText(value + ' ' + transcript);
    } else {
      onChangeText(transcript);
    }
  };

  const startHoldRecording = async () => {
    try {
      console.log('🎙️ VoiceHoldInput - Starting hold recording...');
      isInterrupted.current = false;
      
      // Ensure Voice is available and not already recording
      const isRecognizing = await Voice.isRecognizing();
      if (isRecognizing) {
        console.log('⚠️ VoiceHoldInput - Already recording, stopping first...');
        await Voice.stop();
        await new Promise(resolve => setTimeout(resolve, 100)); // Small delay
      }
      
      await Voice.startHoldRecording('en-US', {
        continuous: true,
        maximumWaitTime: 300000, // 5 minutes max
      });
    } catch (error) {
      console.error('❌ VoiceHoldInput - Error starting hold recording:', error);
      setIsListening(false);
      // Don't show alert for common initialization errors
      const errorMessage = error?.message || '';
      if (!errorMessage.includes('already') && !errorMessage.includes('busy')) {
        Alert.alert('Error', 'Failed to start voice recording');
      }
    }
  };

  const stopHoldRecording = async () => {
    try {
      console.log('⏹️ VoiceHoldInput - Stopping hold recording...');
      await Voice.stopHoldRecording();
    } catch (error) {
      console.error('❌ VoiceHoldInput - Error stopping hold recording:', error);
      // Fallback to regular stop if hold recording fails
      try {
        await Voice.stop();
      } catch (stopError) {
        console.error('❌ VoiceHoldInput - Error with fallback stop:', stopError);
      }
    }
  };

  const styles = StyleSheet.create({
    container: {
      flexDirection: 'row',
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#E5E7EB',
      alignItems: multiline ? 'flex-start' : 'center',
      paddingHorizontal: 16,
      paddingVertical: multiline ? 12 : 0,
      elevation: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      ...style,
    },
    input: {
      flex: 1,
      minHeight: multiline ? 120 : 52,
      fontSize: 16,
      color: '#374151',
      textAlignVertical: multiline ? 'top' : 'center',
      paddingVertical: multiline ? 8 : 0,
      ...inputStyle,
    },
    voiceButton: {
      marginLeft: 12,
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isListening ? '#EF4444' : '#6366F1',
      alignSelf: multiline ? 'flex-start' : 'center',
      marginTop: multiline ? 4 : 0,
    },
    listeningIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    dot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: '#FFFFFF',
      marginHorizontal: 1,
    },
    instructionText: {
      fontSize: 12,
      color: '#6B7280',
      fontStyle: 'italic',
      marginTop: 4,
      textAlign: 'center',
    },
  });

  return (
    <View>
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
          style={styles.voiceButton}
          onPressIn={startHoldRecording}
          onPressOut={stopHoldRecording}
          activeOpacity={0.8}
        >
          {isListening ? (
            <View style={styles.listeningIndicator}>
              <View style={styles.dot} />
              <View style={styles.dot} />
              <View style={styles.dot} />
            </View>
          ) : (
            <Icon 
              name="microphone" 
              size={24} 
              color="#FFFFFF"
            />
          )}
        </TouchableOpacity>
      </View>
      
      {!value && (
        <Text style={styles.instructionText}>
          Hold the microphone button to speak
        </Text>
      )}
    </View>
  );
};

export default VoiceHoldInput;