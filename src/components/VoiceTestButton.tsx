import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import Voice from 'react-native-voice-hold';

const VoiceTestButton: React.FC = () => {
  const runDiagnostics = async () => {
    try {
      console.log('🔍 Running voice diagnostics...');
      
      // Test 1: Check if voice is available
      const isAvailable = await Voice.isAvailable();
      console.log('✅ Voice.isAvailable():', isAvailable);
      
      // Test 2: Get speech recognition services
      try {
        const services = await Voice.getSpeechRecognitionServices();
        console.log('✅ Speech services:', services);
        
        if (services && services.length > 0) {
          console.log('🎯 Found speech services:', services);
        } else {
          console.log('❌ No speech services found!');
        }
      } catch (serviceError) {
        console.log('❌ getSpeechRecognitionServices failed:', serviceError);
      }
      
      // Test 3: Check if currently recognizing
      try {
        const isRecognizing = await Voice.isRecognizing();
        console.log('✅ Currently recognizing:', isRecognizing);
      } catch (recognizingError) {
        console.log('❌ isRecognizing failed:', recognizingError);
      }
      
      // Show results in alert
      Alert.alert(
        'Voice Diagnostics',
        `Available: ${isAvailable}\nCheck console for detailed results`,
        [{ text: 'OK' }]
      );
      
    } catch (error) {
      console.log('❌ Diagnostics failed:', error);
      Alert.alert('Error', `Diagnostics failed: ${error.message}`);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.button} onPress={runDiagnostics}>
        <Text style={styles.buttonText}>🔍 Test Voice Services</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 10,
    alignItems: 'center',
  },
  button: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default VoiceTestButton;