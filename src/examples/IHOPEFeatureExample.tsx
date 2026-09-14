/**
 * Example: Using I-HOPE Feature Collection System
 * Demonstrates how to collect, view, and manage the 35 features
 */

import React, { useEffect, useState } from 'react';
import { View, Text, Button, ScrollView, StyleSheet, Alert } from 'react-native';
import { useMLFeatures } from '../contexts/MLFeaturesContext';
import IHOPEDataCollector from '../services/ihopeDataCollector';

const IHOPEFeatureExample = () => {
  const {
    features,
    status,
    updateRawData,
    computeFeatures,
    getHistoricalFeatures,
    clearAllData,
    exportData,
    getActivityFeatures,
    getLocationFeatures,
    getSleepFeatures,
    getPhoneUsageFeatures,
    getSocialFeatures,
  } = useMLFeatures();

  const [isCollecting, setIsCollecting] = useState(false);

  /**
   * Collect today's features
   */
  const handleCollectToday = async () => {
    try {
      setIsCollecting(true);

      // Step 1: Collect raw sensor data
      console.log('📊 Collecting raw data from sensors...');
      const rawData = await IHOPEDataCollector.collectTodayRawData();

      // Step 2: Update context with raw data
      console.log('💾 Updating raw data in context...');
      await updateRawData(rawData);

      // Step 3: Compute final 35 features
      console.log('🧮 Computing 35 I-HOPE features...');
      const computedFeatures = await computeFeatures();

      Alert.alert(
        'Success',
        `Collected all 35 features!\nData Quality: ${(status.dataQuality * 100).toFixed(1)}%`,
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Error collecting features:', error);
      Alert.alert('Error', 'Failed to collect features. Check permissions.');
    } finally {
      setIsCollecting(false);
    }
  };

  /**
   * View historical data
   */
  const handleViewHistory = async () => {
    try {
      const today = new Date();
      const sevenDaysAgo = new Date(today);
      sevenDaysAgo.setDate(today.getDate() - 7);

      const formatDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}${month}${day}`;
      };

      const history = await getHistoricalFeatures(
        formatDate(sevenDaysAgo),
        formatDate(today)
      );

      Alert.alert(
        'Historical Data',
        `Found ${history.length} days of collected features`,
        [{ text: 'OK' }]
      );

      console.log('Historical features:', history);
    } catch (error) {
      console.error('Error viewing history:', error);
    }
  };

  /**
   * Export data as JSON (for local analysis)
   */
  const handleExportData = async () => {
    try {
      const jsonData = await exportData();

      // In a real app, you would save this to a file or share it
      console.log('Exported data:', jsonData);

      Alert.alert(
        'Data Exported',
        'Data exported to console. In production, this would save to a file.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Error exporting data:', error);
    }
  };

  /**
   * Clear all data (HIPAA - user data deletion right)
   */
  const handleClearData = () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all collected features. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await clearAllData();
            Alert.alert('Success', 'All data has been deleted');
          },
        },
      ]
    );
  };

  /**
   * Display feature categories
   */
  const renderFeatureCategories = () => {
    if (!features) {
      return <Text style={styles.noDataText}>No features collected yet</Text>;
    }

    const activity = getActivityFeatures();
    const location = getLocationFeatures();
    const sleep = getSleepFeatures();
    const phone = getPhoneUsageFeatures();
    const social = getSocialFeatures();

    return (
      <View style={styles.categoriesContainer}>
        <FeatureCategory title="Activity Features (1-5)" data={activity} />
        <FeatureCategory title="Location Features (20-26)" data={location} />
        <FeatureCategory title="Sleep Features (32-33, 35)" data={sleep} />
        <FeatureCategory title="Phone Usage (27-31, 34)" data={phone} />
        <FeatureCategory title="Social Features (6-19)" data={social} />
      </View>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>I-HOPE Feature Collection</Text>
      <Text style={styles.subtitle}>35 Features - HIPAA Compliant (Local Only)</Text>

      {/* Collection Status */}
      <View style={styles.statusContainer}>
        <Text style={styles.statusLabel}>Status:</Text>
        <Text style={styles.statusValue}>
          {status.isCollecting ? 'Collecting...' : 'Ready'}
        </Text>

        {status.lastCollectionDate && (
          <>
            <Text style={styles.statusLabel}>Last Collection:</Text>
            <Text style={styles.statusValue}>{status.lastCollectionDate}</Text>

            <Text style={styles.statusLabel}>Data Quality:</Text>
            <Text style={styles.statusValue}>
              {(status.dataQuality * 100).toFixed(1)}%
            </Text>

            {status.missingFeatures.length > 0 && (
              <>
                <Text style={styles.statusLabel}>Missing Features:</Text>
                <Text style={styles.warningText}>
                  {status.missingFeatures.length} features missing
                </Text>
              </>
            )}
          </>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <Button
          title="Collect Today's Features"
          onPress={handleCollectToday}
          disabled={isCollecting}
        />
        <View style={styles.buttonSpacer} />

        <Button title="View 7-Day History" onPress={handleViewHistory} />
        <View style={styles.buttonSpacer} />

        <Button title="Export Data (JSON)" onPress={handleExportData} />
        <View style={styles.buttonSpacer} />

        <Button
          title="Clear All Data"
          onPress={handleClearData}
          color="#ff3b30"
        />
      </View>

      {/* Feature Display */}
      {renderFeatureCategories()}

      {/* Current Features JSON */}
      {features && (
        <View style={styles.jsonContainer}>
          <Text style={styles.jsonTitle}>Current Features (JSON):</Text>
          <Text style={styles.jsonText}>{JSON.stringify(features, null, 2)}</Text>
        </View>
      )}
    </ScrollView>
  );
};

/**
 * Component to display a category of features
 */
const FeatureCategory = ({ title, data }: { title: string; data: any }) => {
  const count = Object.keys(data).length;

  return (
    <View style={styles.categoryCard}>
      <Text style={styles.categoryTitle}>{title}</Text>
      <Text style={styles.categoryCount}>{count} features</Text>

      {Object.entries(data).map(([key, value]) => (
        <View key={key} style={styles.featureRow}>
          <Text style={styles.featureKey}>{key}:</Text>
          <Text style={styles.featureValue}>
            {typeof value === 'number' ? value.toFixed(2) : String(value)}
          </Text>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
    textAlign: 'center',
  },
  statusContainer: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    color: '#333',
  },
  statusValue: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 14,
    color: '#ff9500',
    marginBottom: 4,
  },
  noDataText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginVertical: 32,
  },
  buttonContainer: {
    marginBottom: 24,
  },
  buttonSpacer: {
    height: 12,
  },
  categoriesContainer: {
    marginBottom: 24,
  },
  categoryCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
    color: '#007AFF',
  },
  categoryCount: {
    fontSize: 12,
    color: '#666',
    marginBottom: 12,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  featureKey: {
    fontSize: 12,
    color: '#333',
    flex: 1,
  },
  featureValue: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  jsonContainer: {
    backgroundColor: '#1e1e1e',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  jsonTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  jsonText: {
    fontSize: 10,
    color: '#d4d4d4',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});

export default IHOPEFeatureExample;
