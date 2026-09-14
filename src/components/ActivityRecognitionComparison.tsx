import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import SensorActivityRecognitionService from '../services/sensorActivityRecognitionService';
import Phase1DataService from '../services/phase1DataService';

interface ActivityResult {
  source: 'sensor_based';
  type: string;
  confidence: number;
  timestamp: number;
  accuracy: string;
  rawData?: any;
}

const ActivityRecognitionComparison: React.FC = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [sensorResults, setSensorResults] = useState<ActivityResult[]>([]);
  const [currentDurations, setCurrentDurations] = useState<any>({});
  const [sensorStatus, setSensorStatus] = useState('Stopped');

  useEffect(() => {
    // Update durations every 10 seconds
    const interval = setInterval(async () => {
      try {
        const durations = await Phase1DataService.getCurrentActivityDurations();
        setCurrentDurations(durations);
      } catch (error) {
        console.error('Failed to get activity durations:', error);
      }
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const startComparison = async () => {
    try {
      setIsRunning(true);
      setSensorResults([]);

      // Start Sensor-Based Activity Recognition
      console.log('🚀 Starting Sensor-Based Activity Recognition...');
      const sensorStarted = await SensorActivityRecognitionService.start();
      setSensorStatus(sensorStarted ? 'Running (Real sensors - 70-80% accuracy)' : 'Failed to start');

      if (sensorStarted) {
        // Add activity listener
        SensorActivityRecognitionService.addListener((result) => {
          const activityResult: ActivityResult = {
            source: 'sensor_based',
            type: result.type,
            confidence: result.confidence,
            timestamp: result.timestamp,
            accuracy: '~70-80%',
            rawData: result
          };
          
          setSensorResults(prev => [...prev.slice(-9), activityResult]); // Keep last 10
          console.log(`🔬 SENSOR: ${activityResult.type} (${result.confidence?.toFixed(1) || 'N/A'}%)`);
        });
      }

    } catch (error) {
      console.error('Failed to start sensor activity recognition:', error);
      setIsRunning(false);
    }
  };

  const stopComparison = async () => {
    try {
      setIsRunning(false);

      await SensorActivityRecognitionService.stop();
      SensorActivityRecognitionService.removeAllListeners();

      setSensorStatus('Stopped');

      console.log('🛑 Sensor activity recognition stopped');
    } catch (error) {
      console.error('Failed to stop sensor activity recognition:', error);
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const ActivityCard = ({ title, results, status, color }: { 
    title: string; 
    results: ActivityResult[]; 
    status: string;
    color: string;
  }) => (
    <View style={[styles.card, { borderLeftColor: color }]}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={[styles.status, { color }]}>{status}</Text>
      
      <ScrollView style={styles.resultsContainer}>
        {results.map((result, index) => (
          <View key={index} style={styles.resultItem}>
            <View style={styles.resultHeader}>
              <Text style={styles.activityType}>{result.type}</Text>
              <Text style={styles.confidence}>{result.confidence.toFixed(1)}%</Text>
            </View>
            <Text style={styles.timestamp}>{formatTime(result.timestamp)}</Text>
          </View>
        ))}
        {results.length === 0 && (
          <Text style={styles.noResults}>No results yet...</Text>
        )}
      </ScrollView>
    </View>
  );

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Sensor Activity Recognition</Text>
        <Text style={styles.subtitle}>Real-time accelerometer, gyroscope & magnetometer</Text>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.button, isRunning ? styles.stopButton : styles.startButton]}
          onPress={isRunning ? stopComparison : startComparison}
        >
          <Text style={styles.buttonText}>
            {isRunning ? 'Stop Recognition' : 'Start Recognition'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.singleCardContainer}>
        <ActivityCard
          title="🔬 Sensor-Based Activity Recognition"
          results={sensorResults}
          status={sensorStatus}
          color="#FF9800"
        />
      </View>

      <View style={styles.durationsCard}>
        <Text style={styles.cardTitle}>📊 Today's Activity Durations</Text>
        <View style={styles.durationsGrid}>
          <View style={styles.durationItem}>
            <Text style={styles.durationLabel}>🛏️ Still</Text>
            <Text style={styles.durationValue}>{currentDurations.act_still_ep_0?.toFixed(1) || '0.0'}m</Text>
          </View>
          <View style={styles.durationItem}>
            <Text style={styles.durationLabel}>🚶 Walking</Text>
            <Text style={styles.durationValue}>{currentDurations.act_walking_ep_0?.toFixed(1) || '0.0'}m</Text>
          </View>
          <View style={styles.durationItem}>
            <Text style={styles.durationLabel}>🏃 Running</Text>
            <Text style={styles.durationValue}>{currentDurations.act_running_ep_0?.toFixed(1) || '0.0'}m</Text>
          </View>
          <View style={styles.durationItem}>
            <Text style={styles.durationLabel}>🚴 Bike</Text>
            <Text style={styles.durationValue}>{currentDurations.act_on_bike_ep_0?.toFixed(1) || '0.0'}m</Text>
          </View>
          <View style={styles.durationItem}>
            <Text style={styles.durationLabel}>🦶 Foot</Text>
            <Text style={styles.durationValue}>{currentDurations.act_on_foot_ep_0?.toFixed(1) || '0.0'}m</Text>
          </View>
          <View style={styles.durationItem}>
            <Text style={styles.durationLabel}>⏰ Total</Text>
            <Text style={styles.durationValue}>{currentDurations.total_minutes?.toFixed(1) || '0.0'}m</Text>
          </View>
        </View>
      </View>

      <View style={styles.legend}>
        <Text style={styles.legendTitle}>📋 Sensor Activity Recognition Features</Text>
        <Text style={styles.legendItem}>🔬 Accuracy: 70-80% (Real sensor data)</Text>
        <Text style={styles.legendItem}>📱 Sensors: Accelerometer + Gyroscope + Magnetometer</Text>
        <Text style={styles.legendItem}>🔋 Battery: MODERATE impact (real-time processing)</Text>
        <Text style={styles.legendItem}>⏰ Updates: Every 2 seconds (20Hz sampling)</Text>
        <Text style={styles.legendItem}>🧠 Method: Feature extraction + ML classification</Text>
        <Text style={styles.legendItem}>🔒 Privacy: All processing on-device</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 20,
    backgroundColor: '#2196F3',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  controls: {
    padding: 20,
    alignItems: 'center',
  },
  button: {
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    minWidth: 200,
    alignItems: 'center',
  },
  startButton: {
    backgroundColor: '#4CAF50',
  },
  stopButton: {
    backgroundColor: '#F44336',
  },
  buttonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  comparison: {
    flexDirection: 'row',
    padding: 10,
    gap: 10,
  },
  singleCardContainer: {
    padding: 15,
  },
  card: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    borderLeftWidth: 4,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#333',
  },
  status: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  resultsContainer: {
    maxHeight: 200,
  },
  resultItem: {
    padding: 10,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginBottom: 8,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activityType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  confidence: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  timestamp: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  noResults: {
    textAlign: 'center',
    color: '#999',
    fontStyle: 'italic',
    padding: 20,
  },
  durationsCard: {
    margin: 15,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  durationsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  durationItem: {
    width: '48%',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
  },
  durationLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  durationValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  legend: {
    margin: 15,
    padding: 15,
    backgroundColor: 'white',
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  legendTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  legendItem: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
    paddingLeft: 10,
  },
  setupCard: {
    margin: 15,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    maxHeight: 300,
  },
  setupScrollView: {
    maxHeight: 200,
  },
  setupText: {
    fontSize: 12,
    color: '#333',
    fontFamily: 'monospace',
    lineHeight: 18,
  },
});

export default ActivityRecognitionComparison;