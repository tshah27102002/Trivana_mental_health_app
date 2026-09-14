import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import ActivityRecognitionService from '../services/activityRecognitionService';

interface ComparisonStats {
  nativeAPI: { successCount: number; avgLatency: number; errorCount: number };
  motionTracker: { successCount: number; avgLatency: number; errorCount: number };
  sensorBased: { successCount: number; avgLatency: number; errorCount: number };
}

const ActivityComparisonScreen: React.FC = () => {
  const [isComparisonRunning, setIsComparisonRunning] = useState(false);
  const [stats, setStats] = useState<ComparisonStats | null>(null);
  const [results, setResults] = useState<any[]>([]);

  useEffect(() => {
    updateStatus();
    const interval = setInterval(updateStatus, 5000); // Update every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const updateStatus = () => {
    const running = ActivityRecognitionService.isComparisonModeActive();
    setIsComparisonRunning(running);
    
    if (running) {
      const performanceStats = ActivityRecognitionService.getComparisonPerformanceStats();
      setStats(performanceStats);
      
      const comparisonResults = ActivityRecognitionService.getComparisonResults();
      setResults(comparisonResults.slice(-5)); // Show last 5 results
    }
  };

  const startComparison = async () => {
    try {
      const success = await ActivityRecognitionService.startComparisonMode();
      if (success) {
        Alert.alert('Success', 'Activity recognition comparison started!');
        updateStatus();
      } else {
        Alert.alert('Error', 'Failed to start comparison mode');
      }
    } catch (error) {
      Alert.alert('Error', `Failed to start comparison: ${error}`);
    }
  };

  const stopComparison = async () => {
    try {
      await ActivityRecognitionService.stopComparisonMode();
      Alert.alert('Success', 'Activity recognition comparison stopped!');
      updateStatus();
    } catch (error) {
      Alert.alert('Error', `Failed to stop comparison: ${error}`);
    }
  };

  const startNativeAPIOnly = async () => {
    try {
      const success = await ActivityRecognitionService.startNativeAPIOnly();
      if (success) {
        Alert.alert('Success', 'Native API started!');
      } else {
        Alert.alert('Error', 'Failed to start Native API');
      }
    } catch (error) {
      Alert.alert('Error', `Failed to start Native API: ${error}`);
    }
  };

  const startMotionTrackerOnly = async () => {
    try {
      const success = await ActivityRecognitionService.startMotionTrackerOnly();
      if (success) {
        Alert.alert('Success', 'Motion Tracker started!');
      } else {
        Alert.alert('Error', 'Failed to start Motion Tracker');
      }
    } catch (error) {
      Alert.alert('Error', `Failed to start Motion Tracker: ${error}`);
    }
  };

  const showDebugInfo = () => {
    const debugInfo = ActivityRecognitionService.getEnhancedDebugInfo();
    console.log('🔍 ENHANCED DEBUG INFO:', JSON.stringify(debugInfo, null, 2));
    Alert.alert('Debug Info', 'Check console for detailed debug information');
  };

  const renderStats = () => {
    if (!stats) return null;

    return (
      <View style={styles.statsContainer}>
        <Text style={styles.sectionTitle}>Performance Statistics</Text>
        
        {Object.entries(stats).map(([service, stat]) => (
          <View key={service} style={styles.statItem}>
            <Text style={styles.serviceName}>{service.toUpperCase()}</Text>
            <Text style={styles.statText}>Success: {stat.successCount}</Text>
            <Text style={styles.statText}>
              Avg Latency: {stat.successCount > 0 ? (stat.totalLatency / stat.successCount).toFixed(0) : 0}ms
            </Text>
            <Text style={styles.statText}>Errors: {stat.errorCount}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderRecentResults = () => {
    if (results.length === 0) return null;

    return (
      <View style={styles.resultsContainer}>
        <Text style={styles.sectionTitle}>Recent Results</Text>
        {results.map((result, index) => (
          <View key={index} style={styles.resultItem}>
            <Text style={styles.timestamp}>
              {new Date(result.timestamp).toLocaleTimeString()}
            </Text>
            <Text style={styles.agreement}>
              Agreement: {result.agreement.agreementPercentage.toFixed(1)}%
            </Text>
            <Text style={styles.majority}>
              Majority: {result.agreement.majorityActivity}
            </Text>
            {result.nativeAPI && (
              <Text style={styles.method}>
                Native API: {result.nativeAPI.activity} ({result.nativeAPI.confidence}%)
              </Text>
            )}
            {result.motionTracker && (
              <Text style={styles.method}>
                Motion Tracker: {result.motionTracker.activity} ({result.motionTracker.confidence}%)
              </Text>
            )}
            {result.sensorBased && (
              <Text style={styles.method}>
                Sensor-Based: {result.sensorBased.activity} ({result.sensorBased.confidence}%)
              </Text>
            )}
          </View>
        ))}
      </View>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Activity Recognition Comparison</Text>
      
      <View style={styles.statusContainer}>
        <Text style={styles.statusText}>
          Status: {isComparisonRunning ? '🟢 Running' : '🔴 Stopped'}
        </Text>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[styles.button, isComparisonRunning && styles.buttonDisabled]}
          onPress={startComparison}
          disabled={isComparisonRunning}
        >
          <Text style={styles.buttonText}>Start Comparison</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, !isComparisonRunning && styles.buttonDisabled]}
          onPress={stopComparison}
          disabled={!isComparisonRunning}
        >
          <Text style={styles.buttonText}>Stop Comparison</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.individualContainer}>
        <Text style={styles.sectionTitle}>Individual Services</Text>
        
        <TouchableOpacity style={styles.smallButton} onPress={startNativeAPIOnly}>
          <Text style={styles.smallButtonText}>Start Native API Only</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.smallButton} onPress={startMotionTrackerOnly}>
          <Text style={styles.smallButtonText}>Start Motion Tracker Only</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.smallButton} onPress={showDebugInfo}>
          <Text style={styles.smallButtonText}>Show Debug Info</Text>
        </TouchableOpacity>
      </View>

      {renderStats()}
      {renderRecentResults()}

      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>How It Works</Text>
        <Text style={styles.infoText}>
          • Comparison mode runs 3 activity recognition approaches simultaneously
        </Text>
        <Text style={styles.infoText}>
          • Native API: Uses platform-native activity recognition
        </Text>
        <Text style={styles.infoText}>
          • Motion Tracker: Uses react-native-motion-activity-tracker library
        </Text>
        <Text style={styles.infoText}>
          • Sensor-Based: Uses raw sensor data with ML classification
        </Text>
        <Text style={styles.infoText}>
          • Results are compared for accuracy and performance
        </Text>
        <Text style={styles.warningText}>
          ⚠️ Comparison mode may increase battery consumption
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    color: '#333',
  },
  statusContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  statusText: {
    fontSize: 18,
    textAlign: 'center',
    fontWeight: '600',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 120,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  individualContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  smallButton: {
    backgroundColor: '#34C759',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginBottom: 8,
  },
  smallButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  statsContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#333',
  },
  statItem: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
    color: '#007AFF',
  },
  statText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  resultsContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  resultItem: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
    marginBottom: 4,
  },
  agreement: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
    color: '#34C759',
  },
  majority: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
    color: '#333',
  },
  method: {
    fontSize: 12,
    color: '#666',
    marginBottom: 1,
  },
  infoContainer: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    color: '#FF9500',
    marginTop: 8,
    fontWeight: '500',
  },
});

export default ActivityComparisonScreen;