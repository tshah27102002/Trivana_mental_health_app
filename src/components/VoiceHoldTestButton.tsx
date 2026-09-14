import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { DeviceEventEmitter } from 'react-native';
import Voice from 'react-native-voice-hold';
import { useVoiceRecognition } from 'react-native-voice-hold';

const VoiceHoldTestButton: React.FC = () => {
  const [transcript, setTranscript] = useState('');
  const [isManualTest, setIsManualTest] = useState(false);
  const [isManualListening, setIsManualListening] = useState(false);

  // Test using the hook (recommended approach from docs)
  const [state, actions] = useVoiceRecognition({
    locale: 'en-US',
    onStart: () => {
      console.log('\ud83c\udfa4 Hook - Speech started');
      // Clear any existing timeout and reset state
    },
    onEnd: () => {
      console.log('\ud83d\udd07 Hook - Speech ended - processing...');
      // Hook automatically handles 1-second timeout for transcript processing
    },
    onResults: results => {
      console.log('\ud83d\udcdd Hook - Final results received:', results);
      if (results.length > 0) {
        setTranscript(results[0]);
      } else {
        console.log('\u26a0\ufe0f Hook - Final results empty, hook will use partial results fallback');
      }
    },
    onPartialResults: partial => {
      console.log('\ud83d\udd04 Hook - Partial results:', partial);
      // Hook automatically stores partial results for fallback
    },
    onError: (err) => {
      console.error('\u274c Hook - Error:', err);
      Alert.alert('Hook Voice Error', err.message);
    },
  });

  // Manual DeviceEventEmitter approach (as documented)
  useEffect(() => {
    if (!isManualTest) return;

    // CRITICAL: Use DeviceEventEmitter for RN 0.76+ compatibility
    const onSpeechStart = DeviceEventEmitter.addListener('onSpeechStart', () => {
      console.log('\ud83c\udfa4 Manual - Speech started');
      setIsManualListening(true);
    });

    const onSpeechEnd = DeviceEventEmitter.addListener('onSpeechEnd', () => {
      console.log('\ud83d\udd07 Manual - Speech ended');
      setIsManualListening(false);
    });

    const onSpeechResults = DeviceEventEmitter.addListener('onSpeechResults', (e: any) => {
      console.log('\ud83d\udcdd Manual - Speech results:', e.value);
      if (e.value && e.value.length > 0) {
        setTranscript(e.value[0]);
      }
    });

    const onSpeechPartialResults = DeviceEventEmitter.addListener('onSpeechPartialResults', (e: any) => {
      console.log('\ud83d\udd04 Manual - Partial results:', e.value);
    });

    const onSpeechError = DeviceEventEmitter.addListener('onSpeechError', (e: any) => {
      console.error('\u274c Manual - Speech error:', e);
      setIsManualListening(false);
      Alert.alert('Manual Voice Error', JSON.stringify(e));
    });

    return () => {
      onSpeechStart.remove();
      onSpeechEnd.remove();
      onSpeechResults.remove();
      onSpeechPartialResults.remove();
      onSpeechError.remove();
    };
  }, [isManualTest]);

  const testHookApproach = () => {
    setIsManualTest(false);
    setTranscript('');
    console.log('Testing hook approach...');
  };

  const testManualApproach = async () => {
    setIsManualTest(true);
    setTranscript('');
    console.log('Testing manual DeviceEventEmitter approach...');
    
    try {
      await Voice.start('en-US');
    } catch (error) {
      console.error('Error starting manual voice recognition:', error);
      Alert.alert('Error', error.message);
    }
  };

  const stopManualRecording = async () => {
    try {
      await Voice.stop();
    } catch (error) {
      console.error('Error stopping manual voice recognition:', error);
    }
  };

  const testHoldRecording = () => {
    setIsManualTest(false);
    setTranscript('');
    console.log('Testing hold recording with hook...');
  };

  const startHoldRecordingManual = async () => {
    setIsManualTest(true);
    setTranscript('');
    console.log('Testing manual hold recording...');
    
    try {
      await Voice.startHoldRecording('en-US', {
        continuous: true,
        maximumWaitTime: 300000, // 5 minutes max
      });
      console.log('\ud83c\udfa4 Hold recording started');
    } catch (error) {
      console.error('Error starting hold recording:', error);
      Alert.alert('Error', error.message);
    }
  };

  const stopHoldRecordingManual = async () => {
    try {
      await Voice.stopHoldRecording();
      console.log('\u23f9\ufe0f Hold recording stopped');
    } catch (error) {
      console.error('Error stopping hold recording:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>react-native-voice-hold Test</Text>
      
      {transcript ? (
        <View style={styles.transcriptContainer}>
          <Text style={styles.transcriptLabel}>Transcript:</Text>
          <Text style={styles.transcript}>"{transcript}"</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Hook Approach (Recommended)</Text>
      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={[styles.button, { backgroundColor: '#10B981' }]}
          onPress={testHookApproach}
        >
          <Text style={styles.buttonText}>Switch to Hook Mode</Text>
        </TouchableOpacity>

        {!isManualTest && (
          <TouchableOpacity 
            style={[styles.button, { backgroundColor: state.isListening ? '#EF4444' : '#3B82F6' }]}
            onPressIn={() => actions.startHoldRecording()}
            onPressOut={() => actions.stopHoldRecording()}
          >
            <Text style={styles.buttonText}>
              {state.isListening ? 'Recording... (Release)' : 'Hold to Speak'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionTitle}>Manual DeviceEventEmitter</Text>
      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={[styles.button, { backgroundColor: '#F59E0B' }]}
          onPress={testManualApproach}
        >
          <Text style={styles.buttonText}>Switch to Manual Mode</Text>
        </TouchableOpacity>

        {isManualTest && (
          <>
            <TouchableOpacity 
              style={[styles.button, { backgroundColor: isManualListening ? '#EF4444' : '#8B5CF6' }]}
              onPress={isManualListening ? stopManualRecording : testManualApproach}
            >
              <Text style={styles.buttonText}>
                {isManualListening ? 'Stop Recording' : 'Start Recording'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, { backgroundColor: '#6366F1' }]}
              onPress={startHoldRecordingManual}
            >
              <Text style={styles.buttonText}>Start Hold Recording</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, { backgroundColor: '#DC2626' }]}
              onPress={stopHoldRecordingManual}
            >
              <Text style={styles.buttonText}>Stop Hold Recording</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <View style={styles.statusContainer}>
        <Text style={styles.statusText}>
          Mode: {isManualTest ? 'Manual DeviceEventEmitter' : 'Hook (useVoiceRecognition)'}
        </Text>
        {!isManualTest && (
          <Text style={styles.statusText}>
            Hook Status: {state.isListening ? 'Listening' : 'Idle'}
          </Text>
        )}
        {isManualTest && (
          <Text style={styles.statusText}>
            Manual Status: {isManualListening ? 'Listening' : 'Idle'}
          </Text>
        )}
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>Features Tested:</Text>
        <Text style={styles.infoText}>✅ DeviceEventEmitter (RN 0.76+ compatibility)</Text>
        <Text style={styles.infoText}>✅ Empty final results fallback</Text>
        <Text style={styles.infoText}>✅ Hold recording support</Text>
        <Text style={styles.infoText}>✅ Partial results storage</Text>
        <Text style={styles.infoText}>✅ 1-second timeout fallback</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#1F2937',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
    color: '#374151',
  },
  transcriptContainer: {
    backgroundColor: '#F3F4F6',
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
    width: '100%',
  },
  transcriptLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#6B7280',
    marginBottom: 5,
  },
  transcript: {
    fontSize: 16,
    color: '#1F2937',
    fontStyle: 'italic',
  },
  buttonContainer: {
    width: '100%',
    gap: 10,
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
  statusContainer: {
    marginTop: 20,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 5,
  },
  infoContainer: {
    marginTop: 20,
    backgroundColor: '#EBF8FF',
    padding: 15,
    borderRadius: 10,
    width: '100%',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E40AF',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 12,
    color: '#1E40AF',
    marginBottom: 5,
  },
});

export default VoiceHoldTestButton;