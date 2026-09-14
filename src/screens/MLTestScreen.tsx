/**
 * ML Test Screen
 * Comprehensive testing and visualization of mental health data collection and ML pipeline
 * Shows real-time data, model predictions, and system diagnostics
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  RefreshControl,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import UnifiedMLDataCollector, { MLRawFeatureData } from '../services/UnifiedMLDataCollector';
import MobileMLPipeline, { PipelineStatus } from '../services/mobileMLPipeline';
import PHQ4CategoryPredictor, { PHQ4Prediction } from '../services/phq4CategoryPredictor';

// Type aliases for compatibility with old ML test screen
type ResearchDataPoint = MLRawFeatureData;
type DataQualityReport = any;

interface Props {
  userId: string;
}

const MLTestScreen: React.FC<Props> = ({ userId }) => {
  // Data collection state
  const [isCollecting, setIsCollecting] = useState(false);
  const [collectedData, setCollectedData] = useState<ResearchDataPoint[]>([]);
  const [currentDayData, setCurrentDayData] = useState<ResearchDataPoint | null>(null);
  const [dataQuality, setDataQuality] = useState<DataQualityReport | null>(null);

  // ML Pipeline state
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus | null>(null);
  const [lastPrediction, setLastPrediction] = useState<PHQ4Prediction | null>(null);
  const [isGeneratingPrediction, setIsGeneratingPrediction] = useState(false);

  // System status
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Test controls
  const [showRawData, setShowRawData] = useState(false);
  const [showCSVModal, setShowCSVModal] = useState(false);
  const [integrationTestResults, setIntegrationTestResults] = useState<any>(null);
  const [isRunningIntegrationTest, setIsRunningIntegrationTest] = useState(false);
  const [csvData, setCsvData] = useState('');
  const [phq4ScoreInput, setPHQ4ScoreInput] = useState('');

  // Services
  const dataCollector = UnifiedMLDataCollector;
  const mlPipeline = MobileMLPipeline;
  const predictor = PHQ4CategoryPredictor;

  // Auto-refresh timer
  const refreshTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    initializeSystem();
    return () => {
      if (refreshTimer.current) {
        clearInterval(refreshTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (autoRefresh) {
      refreshTimer.current = setInterval(() => {
        loadAllData();
      }, 30000); // Refresh every 30 seconds
    } else if (refreshTimer.current) {
      clearInterval(refreshTimer.current);
    }

    return () => {
      if (refreshTimer.current) {
        clearInterval(refreshTimer.current);
      }
    };
  }, [autoRefresh]);

  const initializeSystem = async () => {
    try {
      console.log('🚀 Initializing ML Test System...');

      // Initialize data collector
      await dataCollector.initialize(userId);

      // Initialize ML pipeline
      await mlPipeline.initialize(userId, {
        dataCollectionEnabled: true,
        predictionEnabled: true,
        modelTrainingEnabled: true,
        minimumDataDays: 1, // Lower threshold for testing
        retrainThreshold: 3,
        confidenceThreshold: 0.5
      });

      await loadAllData();
      console.log('✅ ML Test System initialized');

    } catch (error) {
      console.error('❌ Failed to initialize ML Test System:', error);
      Alert.alert('Initialization Error', error.message);
    }
  };

  const loadAllData = async () => {
    try {
      // Load collector status
      const status = dataCollector.getStatus();
      setSystemStatus(status);
      setIsCollecting(status.collecting);

      // Load collected data (last 7 days)
      const data = await dataCollector.getCollectedData(7);
      setCollectedData(data);

      if (data.length > 0) {
        setCurrentDayData(data[data.length - 1]); // Most recent day
      }

      // Load data quality
      const quality = dataCollector.getDataQualityReport();
      setDataQuality(quality);

      // Load ML pipeline status
      const pipelineStatus = await mlPipeline.getPipelineStatus();
      setPipelineStatus(pipelineStatus);
      setLastPrediction(pipelineStatus.lastPrediction || null);

    } catch (error) {
      console.error('❌ Error loading data:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  };

  const handleToggleCollection = async () => {
    try {
      if (isCollecting) {
        await dataCollector.stopCollection();
        await mlPipeline.stopPipeline();
        setIsCollecting(false);
        Alert.alert('Collection Stopped', 'Data collection has been stopped.');
      } else {
        await dataCollector.startCollection();
        await mlPipeline.startPipeline();
        setIsCollecting(true);
        Alert.alert('Collection Started', 'Data collection has been started.');
      }
      await loadAllData();
    } catch (error) {
      Alert.alert('Error', 'Failed to toggle data collection: ' + error.message);
    }
  };

  const handleGeneratePrediction = async () => {
    try {
      setIsGeneratingPrediction(true);

      const prediction = await mlPipeline.generatePrediction();
      setLastPrediction(prediction);

      Alert.alert(
        'Mental Health Prediction',
        `Category: ${getCategoryName(prediction.category)}\n` +
        `Risk Score: ${prediction.risk_score.toFixed(1)}/12\n` +
        `Confidence: ${(prediction.confidence * 100).toFixed(1)}%\n\n` +
        `Top Contributing Factors:\n${prediction.contributing_factors.slice(0, 3).map(f =>
          `• ${f.factor}: ${f.impact > 0 ? '+' : ''}${(f.impact * 100).toFixed(0)}%`).join('\n')}`,
        [{ text: 'OK' }]
      );

    } catch (error) {
      Alert.alert('Prediction Error', error.message);
    } finally {
      setIsGeneratingPrediction(false);
    }
  };

  const handleAddPHQ4Score = async () => {
    const score = parseInt(phq4ScoreInput);
    if (isNaN(score) || score < 0 || score > 12) {
      Alert.alert('Invalid Score', 'Please enter a score between 0 and 12.');
      return;
    }

    try {
      await mlPipeline.addPHQ4Label(score);
      setPHQ4ScoreInput('');
      Alert.alert('Score Added', `PHQ-4 score ${score} added for model training.`);
      await loadAllData();
    } catch (error) {
      Alert.alert('Error', 'Failed to add PHQ-4 score: ' + error.message);
    }
  };

  const handleExportCSV = async () => {
    try {
      const csv = await dataCollector.exportToCSV(30);
      setCsvData(csv);
      setShowCSVModal(true);
    } catch (error) {
      Alert.alert('Export Error', 'Failed to export data: ' + error.message);
    }
  };

  const handleClearData = () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all collected data. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await dataCollector.clearAllData();
              await loadAllData();
              Alert.alert('Data Cleared', 'All collected data has been cleared.');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear data: ' + error.message);
            }
          }
        }
      ]
    );
  };

  const handleTestFeature = (featureName: string) => {
    Alert.alert(
      'Test Feature',
      `Testing ${featureName} data collection...`,
      [
        {
          text: 'Simulate Data',
          onPress: () => {
            // Would trigger specific feature testing
            Alert.alert('Simulation', `${featureName} data simulation triggered.`);
          }
        },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const handleRunIntegrationTest = async () => {
    setIsRunningIntegrationTest(true);
    try {
      console.log('🧪 Running device integration test...');
      const results = await dataCollector.testDeviceIntegration();
      setIntegrationTestResults(results);

      const successMessage = results.success
        ? `✅ Integration test passed!\n\nLibraries: ${Object.values(results.results.libraries).filter(Boolean).length}/7 available\nSensors: ${Object.values(results.results.sensors).filter((s: any) => s.available).length} working\nErrors: ${results.errors.length}`
        : `❌ Integration test failed with ${results.errors.length} errors:\n\n${results.errors.slice(0, 3).join('\n')}`;

      Alert.alert(
        results.success ? 'Integration Test Passed' : 'Integration Test Issues',
        successMessage,
        [{ text: 'OK' }]
      );

    } catch (error) {
      console.error('❌ Integration test failed:', error);
      Alert.alert('Integration Test Failed', error.message);
    } finally {
      setIsRunningIntegrationTest(false);
    }
  };

  const getCategoryName = (category: number): string => {
    switch (category) {
      case 0: return 'Normal';
      case 1: return 'Mild';
      case 2: return 'Moderate';
      case 3: return 'Severe';
      default: return 'Unknown';
    }
  };

  const getCategoryColor = (category: number): string => {
    switch (category) {
      case 0: return '#10B981';
      case 1: return '#F59E0B';
      case 2: return '#F97316';
      case 3: return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getQualityColor = (quality: number): string => {
    if (quality >= 0.8) return '#10B981';
    if (quality >= 0.6) return '#84CC16';
    if (quality >= 0.4) return '#F59E0B';
    return '#EF4444';
  };

  const renderFeatureValue = (value: number, unit: string = '') => {
    const displayValue = typeof value === 'number' ? value.toFixed(1) : '0.0';
    return (
      <Text style={styles.featureValue}>
        {displayValue}{unit}
      </Text>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <LinearGradient
        colors={['#6366F1', '#8B5CF6', '#EC4899']}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>ML Test Dashboard</Text>
        <Text style={styles.headerSubtitle}>Mental Health Data Collection & Analysis</Text>
      </LinearGradient>

      {/* System Status Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="settings" size={24} color="#6366F1" />
          <Text style={styles.cardTitle}>System Status</Text>
          <View style={styles.statusIndicator}>
            <View style={[styles.statusDot, { backgroundColor: isCollecting ? '#10B981' : '#EF4444' }]} />
            <Text style={styles.statusText}>{isCollecting ? 'COLLECTING' : 'STOPPED'}</Text>
          </View>
        </View>

        <View style={styles.controlRow}>
          <Text style={styles.controlLabel}>Data Collection</Text>
          <Switch
            value={isCollecting}
            onValueChange={handleToggleCollection}
            trackColor={{ false: '#E5E7EB', true: '#6366F1' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.controlRow}>
          <Text style={styles.controlLabel}>Auto Refresh (30s)</Text>
          <Switch
            value={autoRefresh}
            onValueChange={setAutoRefresh}
            trackColor={{ false: '#E5E7EB', true: '#6366F1' }}
            thumbColor="#FFFFFF"
          />
        </View>

        {systemStatus && (
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Data Points</Text>
              <Text style={styles.statValue}>{collectedData.length} days</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Phone Unlocks</Text>
              <Text style={styles.statValue}>{systemStatus.phoneUnlockCount}</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Screen Time</Text>
              <Text style={styles.statValue}>{systemStatus.totalScreenTime.toFixed(0)}min</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Errors</Text>
              <Text style={[styles.statValue, { color: systemStatus.errorsCount > 0 ? '#EF4444' : '#10B981' }]}>
                {systemStatus.errorsCount}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Data Quality Card */}
      {dataQuality && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="analytics" size={24} color="#EC4899" />
            <Text style={styles.cardTitle}>Data Quality</Text>
            <View style={[styles.qualityBadge, { backgroundColor: getQualityColor(dataQuality.score) }]}>
              <Text style={styles.qualityText}>{(dataQuality.score * 100).toFixed(0)}%</Text>
            </View>
          </View>

          <View style={styles.qualityMetrics}>
            <View style={styles.qualityRow}>
              <Text style={styles.qualityLabel}>Completeness</Text>
              <View style={styles.qualityBar}>
                <View style={[styles.qualityFill, { width: `${dataQuality.completeness * 100}%` }]} />
              </View>
              <Text style={styles.qualityValue}>{(dataQuality.completeness * 100).toFixed(0)}%</Text>
            </View>

            <View style={styles.qualityRow}>
              <Text style={styles.qualityLabel}>Accuracy</Text>
              <View style={styles.qualityBar}>
                <View style={[styles.qualityFill, { width: `${dataQuality.accuracy * 100}%` }]} />
              </View>
              <Text style={styles.qualityValue}>{(dataQuality.accuracy * 100).toFixed(0)}%</Text>
            </View>

            <View style={styles.qualityRow}>
              <Text style={styles.qualityLabel}>Coverage</Text>
              <View style={styles.qualityBar}>
                <View style={[styles.qualityFill, { width: `${dataQuality.coverage * 100}%` }]} />
              </View>
              <Text style={styles.qualityValue}>{(dataQuality.coverage * 100).toFixed(0)}%</Text>
            </View>
          </View>

          {dataQuality.issues.length > 0 && (
            <View style={styles.issuesContainer}>
              <Text style={styles.issuesTitle}>Issues:</Text>
              {dataQuality.issues.map((issue, index) => (
                <Text key={index} style={styles.issueText}>• {issue}</Text>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Current Day Data Card */}
      {currentDayData && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="today" size={24} color="#10B981" />
            <Text style={styles.cardTitle}>Today's Data ({currentDayData.day})</Text>
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setShowRawData(!showRawData)}
            >
              <Text style={styles.toggleButtonText}>{showRawData ? 'Hide' : 'Show'} Raw</Text>
            </TouchableOpacity>
          </View>

          {showRawData ? (
            <ScrollView style={styles.rawDataContainer}>
              <Text style={styles.rawDataText}>{JSON.stringify(currentDayData, null, 2)}</Text>
            </ScrollView>
          ) : (
            <View style={styles.featuresContainer}>
              {/* Activity Features */}
              <View style={styles.featureSection}>
                <Text style={styles.sectionTitle}>🏃 Activity Data (5 features)</Text>
                <View style={styles.featureGrid}>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Biking</Text>
                    {renderFeatureValue(currentDayData.act_on_bike_ep_0, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Walking</Text>
                    {renderFeatureValue(currentDayData.act_walking_ep_0, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Running</Text>
                    {renderFeatureValue(currentDayData.act_running_ep_0, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Still</Text>
                    {renderFeatureValue(currentDayData.act_still_ep_0, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>On Foot</Text>
                    {renderFeatureValue(currentDayData.act_on_foot_ep_0, 'min')}
                  </View>
                </View>
              </View>

              {/* Phone Usage Features */}
              <View style={styles.featureSection}>
                <Text style={styles.sectionTitle}>📱 Phone Usage (2 features)</Text>
                <View style={styles.featureGrid}>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Unlocks</Text>
                    {renderFeatureValue(currentDayData.unlock_num_ep_0)}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Screen Time</Text>
                    {renderFeatureValue(currentDayData.unlock_duration_ep_0, 'min')}
                  </View>
                </View>
              </View>

              {/* Sleep Features */}
              <View style={styles.featureSection}>
                <Text style={styles.sectionTitle}>😴 Sleep Data (3 features)</Text>
                <View style={styles.featureGrid}>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Duration</Text>
                    {renderFeatureValue(currentDayData.sleep_duration / 60, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Start</Text>
                    <Text style={styles.featureValue}>{currentDayData.sleep_start}:00</Text>
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>End</Text>
                    <Text style={styles.featureValue}>{currentDayData.sleep_end}:00</Text>
                  </View>
                </View>
              </View>

              {/* Location Duration Features */}
              <View style={styles.featureSection}>
                <Text style={styles.sectionTitle}>📍 Location Duration (7 features)</Text>
                <View style={styles.featureGrid}>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Home</Text>
                    {renderFeatureValue(currentDayData.loc_home_dur, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Study</Text>
                    {renderFeatureValue(currentDayData.loc_study_dur, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Social</Text>
                    {renderFeatureValue(currentDayData.loc_social_dur, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Leisure</Text>
                    {renderFeatureValue(currentDayData.loc_leisure_dur, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Workout</Text>
                    {renderFeatureValue(currentDayData.loc_workout_dur, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Self Dorm</Text>
                    {renderFeatureValue(currentDayData.loc_self_dorm_dur, 'hrs')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Other Dorm</Text>
                    {renderFeatureValue(currentDayData.loc_other_dorm_dur, 'hrs')}
                  </View>
                </View>
              </View>

              {/* Audio/Conversation Features */}
              <View style={styles.featureSection}>
                <Text style={styles.sectionTitle}>🎤 Conversation Data (7 features)</Text>
                <View style={styles.featureGrid}>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Total Conversation</Text>
                    {renderFeatureValue(currentDayData.audio_convo_duration_ep_0, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Home Conv.</Text>
                    {renderFeatureValue(currentDayData.loc_home_convo_duration, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Study Conv.</Text>
                    {renderFeatureValue(currentDayData.loc_study_convo_duration, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Social Conv.</Text>
                    {renderFeatureValue(currentDayData.loc_social_convo_duration, 'min')}
                  </View>
                </View>
              </View>

              {/* Call Features */}
              <View style={styles.featureSection}>
                <Text style={styles.sectionTitle}>📞 Call Data (4 features)</Text>
                <View style={styles.featureGrid}>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Incoming</Text>
                    {renderFeatureValue(currentDayData.call_in_num_ep_0)}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Outgoing</Text>
                    {renderFeatureValue(currentDayData.call_out_num_ep_0)}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>In Duration</Text>
                    {renderFeatureValue(currentDayData.call_in_duration_ep_0, 'min')}
                  </View>
                  <View style={styles.featureItem}>
                    <Text style={styles.featureName}>Out Duration</Text>
                    {renderFeatureValue(currentDayData.call_out_duration_ep_0, 'min')}
                  </View>
                </View>
              </View>
            </View>
          )}
        </View>
      )}

      {/* ML Prediction Card */}
      {lastPrediction && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="sparkles" size={24} color="#EC4899" />
            <Text style={styles.cardTitle}>Latest ML Prediction</Text>
          </View>

          <View style={styles.predictionContainer}>
            <View style={styles.predictionHeader}>
              <View style={[styles.categoryBadge, { backgroundColor: getCategoryColor(lastPrediction.category) }]}>
                <Text style={styles.categoryText}>{getCategoryName(lastPrediction.category)}</Text>
              </View>
              <Text style={styles.riskScore}>Risk: {lastPrediction.risk_score.toFixed(1)}/12</Text>
            </View>

            <View style={styles.confidenceContainer}>
              <Text style={styles.confidenceLabel}>Confidence: {(lastPrediction.confidence * 100).toFixed(1)}%</Text>
              <View style={styles.confidenceBar}>
                <View style={[styles.confidenceFill, { width: `${lastPrediction.confidence * 100}%` }]} />
              </View>
            </View>

            {lastPrediction.contributing_factors.length > 0 && (
              <View style={styles.factorsContainer}>
                <Text style={styles.factorsTitle}>Top Contributing Factors:</Text>
                {lastPrediction.contributing_factors.slice(0, 5).map((factor, index) => (
                  <View key={index} style={styles.factorRow}>
                    <Text style={styles.factorName}>{factor.factor}</Text>
                    <Text style={[styles.factorImpact, { color: factor.impact > 0 ? '#EF4444' : '#10B981' }]}>
                      {factor.impact > 0 ? '+' : ''}{(factor.impact * 100).toFixed(0)}%
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* Test Controls */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="flask" size={24} color="#F59E0B" />
          <Text style={styles.cardTitle}>Test Controls</Text>
        </View>

        <View style={styles.testControls}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleGeneratePrediction}
            disabled={isGeneratingPrediction || collectedData.length === 0}
          >
            {isGeneratingPrediction ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Icon name="analytics" size={20} color="#FFFFFF" />
            )}
            <Text style={styles.primaryButtonText}>
              {isGeneratingPrediction ? 'Generating...' : 'Generate Prediction'}
            </Text>
          </TouchableOpacity>

          <View style={styles.phq4InputContainer}>
            <TextInput
              style={styles.phq4Input}
              placeholder="PHQ-4 Score (0-12)"
              value={phq4ScoreInput}
              onChangeText={setPHQ4ScoreInput}
              keyboardType="numeric"
              maxLength={2}
            />
            <TouchableOpacity style={styles.addButton} onPress={handleAddPHQ4Score}>
              <Text style={styles.addButtonText}>Add</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.testButtonRow}>
            <TouchableOpacity
              style={[styles.secondaryButton, isRunningIntegrationTest && styles.buttonDisabled]}
              onPress={handleRunIntegrationTest}
              disabled={isRunningIntegrationTest}
            >
              {isRunningIntegrationTest ? (
                <ActivityIndicator size="small" color="#6366F1" />
              ) : (
                <Icon name="hardware-chip" size={16} color="#6366F1" />
              )}
              <Text style={styles.secondaryButtonText}>
                {isRunningIntegrationTest ? 'Testing...' : 'Test Integration'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={handleExportCSV}>
              <Icon name="download" size={16} color="#6366F1" />
              <Text style={styles.secondaryButtonText}>Export CSV</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.testButtonRow}>
            <TouchableOpacity style={styles.secondaryButton} onPress={handleClearData}>
              <Icon name="trash" size={16} color="#EF4444" />
              <Text style={[styles.secondaryButtonText, { color: '#EF4444' }]}>Clear Data</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* CSV Export Modal */}
      <Modal visible={showCSVModal} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Exported CSV Data</Text>
            <TouchableOpacity onPress={() => setShowCSVModal(false)}>
              <Icon name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.csvContainer}>
            <Text style={styles.csvText}>{csvData}</Text>
          </ScrollView>
          <TouchableOpacity
            style={styles.modalButton}
            onPress={() => {
              // In a real app, this would share or save the CSV
              Alert.alert('CSV Ready', 'CSV data ready for export. In production, this would save to files or share.');
              setShowCSVModal(false);
            }}
          >
            <Text style={styles.modalButtonText}>Save/Share CSV</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    padding: 24,
    paddingTop: 48,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginLeft: 8,
    flex: 1,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  controlLabel: {
    fontSize: 16,
    color: '#6B7280',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  qualityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  qualityText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  qualityMetrics: {
    marginTop: 16,
  },
  qualityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  qualityLabel: {
    width: 100,
    fontSize: 14,
    color: '#6B7280',
  },
  qualityBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    marginHorizontal: 12,
  },
  qualityFill: {
    height: '100%',
    backgroundColor: '#6366F1',
    borderRadius: 4,
  },
  qualityValue: {
    width: 40,
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'right',
  },
  issuesContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  issuesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
    marginBottom: 8,
  },
  issueText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
  },
  toggleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 6,
  },
  toggleButtonText: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '600',
  },
  rawDataContainer: {
    maxHeight: 300,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
  },
  rawDataText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#374151',
  },
  featuresContainer: {
    marginTop: 8,
  },
  featureSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
  featureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  featureItem: {
    width: '33.33%',
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  featureName: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  featureValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  predictionContainer: {
    marginTop: 8,
  },
  predictionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  categoryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  categoryText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  riskScore: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  confidenceContainer: {
    marginBottom: 16,
  },
  confidenceLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  confidenceBar: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
  },
  confidenceFill: {
    height: '100%',
    backgroundColor: '#6366F1',
    borderRadius: 4,
  },
  factorsContainer: {
    marginTop: 16,
  },
  factorsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  factorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingVertical: 4,
  },
  factorName: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
  },
  factorImpact: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 50,
    textAlign: 'right',
  },
  testControls: {
    marginTop: 8,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginBottom: 16,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
    marginLeft: 8,
  },
  phq4InputContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  phq4Input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#FFFFFF',
  },
  addButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginLeft: 12,
    justifyContent: 'center',
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  testButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    flex: 0.48,
  },
  secondaryButtonText: {
    color: '#6366F1',
    fontWeight: '600',
    fontSize: 14,
    marginLeft: 6,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  csvContainer: {
    flex: 1,
    padding: 20,
  },
  csvText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#374151',
    lineHeight: 16,
  },
  modalButton: {
    backgroundColor: '#6366F1',
    margin: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});

export default MLTestScreen;