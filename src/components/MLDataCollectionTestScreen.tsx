/**
 * ML Data Collection Test Screen
 *
 * This test screen has been deprecated in favor of MLDataDashboardScreen.
 * Use the unified implementation instead.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMLFeatures } from '../contexts/UnifiedMLFeaturesContext';

const MLDataCollectionTestScreen: React.FC = () => {
  const {
    isInitialized,
    isCollecting,
    totalDaysCollected,
    dataQuality,
    collectToday
  } = useMLFeatures();

  const handleManualCollect = async () => {
    try {
      await collectToday();
      alert('Collection complete! Check the logs for details.');
    } catch (error) {
      alert('Collection failed: ' + (error as Error).message);
    }
  };

  const openMLDashboard = () => {
    // The full dashboard is at MLDataDashboardScreen
    alert('Navigate to MLDataDashboardScreen for the full dashboard UI');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>ML Data Collection Test</Text>
        <Text style={styles.subtitle}>Unified Implementation</Text>

        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Initialized:</Text>
            <Text style={[styles.statusValue, isInitialized && styles.statusActive]}>
              {isInitialized ? '✅ Yes' : '❌ No'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Collecting:</Text>
            <Text style={[styles.statusValue, isCollecting && styles.statusActive]}>
              {isCollecting ? '🔄 Yes' : '⏸️ No'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Days Collected:</Text>
            <Text style={styles.statusValue}>{totalDaysCollected}</Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Data Quality:</Text>
            <Text style={styles.statusValue}>
              {dataQuality ? `${(dataQuality * 100).toFixed(0)}%` : 'N/A'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Platform:</Text>
            <Text style={styles.statusValue}>{Platform.OS}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={handleManualCollect}
          disabled={!isInitialized || isCollecting}
        >
          <Text style={styles.buttonText}>
            {isCollecting ? 'Collecting...' : 'Collect Today\'s Data'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.secondaryButton]}
          onPress={openMLDashboard}
        >
          <Text style={styles.buttonText}>View Full Dashboard</Text>
        </TouchableOpacity>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📊 Features Collected</Text>
          <Text style={styles.infoText}>
            • Activity (5 features): biking, walking, running, still, on foot{'\n'}
            • Location (5 features): home, leisure, social, study, workout{'\n'}
            • Location-Phone (3 features): unlocks at home/social/study{'\n'}
            • Sleep (2 features): duration, start/end time{'\n'}
            • Phone Usage (2 features): unlock count, screen time{'\n'}
            • Platform-specific: calls (Android), HealthKit sleep (iOS)
          </Text>
          <Text style={styles.infoText}>
            {'\n'}Total: 17+ features collected automatically!
          </Text>
        </View>

        <View style={styles.noteCard}>
          <Text style={styles.noteText}>
            💡 This is a simplified test screen. For the full dashboard with detailed
            feature breakdown, CSV export, and collection history, use MLDataDashboardScreen.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  statusCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  statusLabel: {
    fontSize: 14,
    color: '#666',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  statusActive: {
    color: '#4CAF50',
  },
  button: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#5856D6',
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: '#E3F2FD',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#90CAF9',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976D2',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 13,
    color: '#333',
    lineHeight: 20,
  },
  noteCard: {
    backgroundColor: '#FFFDE7',
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FFF59D',
  },
  noteText: {
    fontSize: 12,
    color: '#666',
    lineHeight: 18,
  },
});

export default MLDataCollectionTestScreen;
