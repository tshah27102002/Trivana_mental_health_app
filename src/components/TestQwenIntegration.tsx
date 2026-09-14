import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { useQwenModel } from '../hooks/useQwenModel';
import QwenDownloadProgress from './model/QwenDownloadProgress';

const TestQwenIntegration: React.FC = () => {
  const {
    isInitialized,
    isLoading,
    isDownloading,
    downloadProgress,
    error,
    modelStatus,
    downloadModel,
    initializeModel,
    ensureModelReady,
    generateResponse,
    clearError
  } = useQwenModel();

  const [testMessage, setTestMessage] = useState('Hello, how are you today?');
  const [response, setResponse] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);

  const handleDownloadModel = async () => {
    try {
      await downloadModel();
      Alert.alert('Success', 'Model downloaded successfully!');
    } catch (err) {
      Alert.alert('Error', 'Failed to download model');
    }
  };

  const handleInitializeModel = async () => {
    try {
      await initializeModel();
      Alert.alert('Success', 'Model initialized successfully!');
    } catch (err) {
      Alert.alert('Error', 'Failed to initialize model');
    }
  };

  const handleEnsureReady = async () => {
    try {
      await ensureModelReady();
      Alert.alert('Success', 'Model is ready!');
    } catch (err) {
      Alert.alert('Error', 'Failed to ensure model ready');
    }
  };

  const handleGenerateResponse = async () => {
    if (!testMessage.trim()) return;
    
    try {
      setIsGenerating(true);
      setResponse('');
      
      const result = await generateResponse(testMessage);
      setResponse(result.text);
      
      Alert.alert('Success', 'Response generated!');
    } catch (err) {
      Alert.alert('Error', 'Failed to generate response');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <QwenDownloadProgress
        visible={isDownloading || isLoading}
        progress={downloadProgress}
      />
      
      <Text style={styles.title}>AI Model Test</Text>
      
      {/* Status */}
      <View style={styles.statusContainer}>
        <Text style={styles.statusTitle}>Status:</Text>
        <Text style={styles.statusText}>
          Initialized: {isInitialized ? '✅' : '❌'}
        </Text>
        <Text style={styles.statusText}>
          Downloaded: {modelStatus?.downloaded ? '✅' : '❌'}
        </Text>
        <Text style={styles.statusText}>
          Model Ready: {modelStatus?.initialized ? '✅' : '❌'}
        </Text>
        <Text style={styles.statusText}>
          Loading: {isLoading ? '⏳' : '✅'}
        </Text>
        <Text style={styles.statusText}>
          Downloading: {isDownloading ? '⏳' : '✅'}
        </Text>
      </View>

      {/* Error Display */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error: {error}</Text>
          <TouchableOpacity style={styles.clearButton} onPress={clearError}>
            <Text style={styles.clearButtonText}>Clear Error</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Actions */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.button, styles.downloadButton]}
          onPress={handleDownloadModel}
          disabled={isDownloading || modelStatus?.downloaded}
        >
          <Text style={styles.buttonText}>
            {modelStatus?.downloaded ? 'Downloaded' : 'Download Model'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.initButton]}
          onPress={handleInitializeModel}
          disabled={isLoading || !modelStatus?.downloaded || modelStatus?.initialized}
        >
          <Text style={styles.buttonText}>
            {modelStatus?.initialized ? 'Initialized' : 'Initialize Model'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.readyButton]}
          onPress={handleEnsureReady}
          disabled={isLoading || isDownloading}
        >
          <Text style={styles.buttonText}>Ensure Ready</Text>
        </TouchableOpacity>
      </View>

      {/* Test Input */}
      <View style={styles.testContainer}>
        <TextInput
          style={styles.textInput}
          value={testMessage}
          onChangeText={setTestMessage}
          placeholder="Enter test message..."
          multiline
        />
        
        <TouchableOpacity
          style={[styles.button, styles.generateButton]}
          onPress={handleGenerateResponse}
          disabled={!isInitialized || !modelStatus?.initialized || isGenerating}
        >
          <Text style={styles.buttonText}>
            {isGenerating ? 'Generating...' : 'Generate Response'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Response Display */}
      {response && (
        <View style={styles.responseContainer}>
          <Text style={styles.responseTitle}>Response:</Text>
          <Text style={styles.responseText}>{response}</Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#F5F5F5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    color: '#333',
  },
  statusContainer: {
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  statusText: {
    fontSize: 14,
    marginBottom: 4,
    color: '#666',
  },
  errorContainer: {
    backgroundColor: '#FFE6E6',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FF6B6B',
  },
  errorText: {
    color: '#D63031',
    fontSize: 14,
    marginBottom: 8,
  },
  clearButton: {
    backgroundColor: '#FF6B6B',
    padding: 8,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  clearButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  actionsContainer: {
    marginBottom: 16,
  },
  button: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  downloadButton: {
    backgroundColor: '#4ECDC4',
  },
  initButton: {
    backgroundColor: '#45B7D1',
  },
  readyButton: {
    backgroundColor: '#96CEB4',
  },
  generateButton: {
    backgroundColor: '#FECA57',
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  testContainer: {
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  responseContainer: {
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  responseTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  responseText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});

export default TestQwenIntegration;