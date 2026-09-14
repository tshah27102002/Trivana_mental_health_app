/**
 * Mental Health Data Collection Dashboard
 * Real-time visualization of collected data and ML pipeline status
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  RefreshControl
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import MobileMLPipeline, { PipelineStatus } from '../services/mobileMLPipeline';
import MentalHealthDataCollector from '../services/mentalHealthDataCollector';
import PHQ4CategoryPredictor, { PHQ4Prediction } from '../services/phq4CategoryPredictor';

interface Props {
  userId: string;
}

const MentalHealthDashboard: React.FC<Props> = ({ userId }) => {
  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus>({
    dataCollectionActive: false,
    totalDataPoints: 0,
    modelAccuracy: 0,
    dataQuality: 'poor',
    readinessScore: 0
  });

  const [isCollecting, setIsCollecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastPrediction, setLastPrediction] = useState<PHQ4Prediction | null>(null);

  const mlPipeline = MobileMLPipeline;
  const dataCollector = MentalHealthDataCollector;
  const predictor = PHQ4CategoryPredictor;

  useEffect(() => {
    initializePipeline();
    loadStatus();
  }, []);

  const initializePipeline = async () => {
    try {
      await mlPipeline.initialize(userId, {
        dataCollectionEnabled: true,
        predictionEnabled: true,
        modelTrainingEnabled: true,
        minimumDataDays: 3,
        retrainThreshold: 5,
        confidenceThreshold: 0.6
      });
    } catch (error) {
      console.error('Failed to initialize pipeline:', error);
    }
  };

  const loadStatus = async () => {
    try {
      const status = await mlPipeline.getPipelineStatus();
      setPipelineStatus(status);
      setLastPrediction(status.lastPrediction || null);
      setIsCollecting(status.dataCollectionActive);
    } catch (error) {
      console.error('Failed to load pipeline status:', error);
    }
  };

  const handleToggleCollection = async () => {
    try {
      if (isCollecting) {
        await mlPipeline.stopPipeline();
        setIsCollecting(false);
        Alert.alert('Data Collection Stopped', 'Mental health data collection has been stopped.');
      } else {
        await mlPipeline.startPipeline();
        setIsCollecting(true);
        Alert.alert('Data Collection Started', 'Mental health data collection has been started.');
      }
      await loadStatus();
    } catch (error) {
      Alert.alert('Error', 'Failed to toggle data collection: ' + error.message);
    }
  };

  const handleGeneratePrediction = async () => {
    try {
      Alert.alert(
        'Generate Prediction',
        'This will analyze your recent activity data to predict mental health indicators.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Generate',
            onPress: async () => {
              try {
                const prediction = await mlPipeline.generatePrediction();
                setLastPrediction(prediction);
                await loadStatus();

                Alert.alert(
                  'Mental Health Prediction',
                  `Category: ${getCategoryName(prediction.category)}\n` +
                  `Risk Score: ${prediction.risk_score.toFixed(1)}/12\n` +
                  `Confidence: ${(prediction.confidence * 100).toFixed(1)}%`,
                  [{ text: 'OK' }]
                );
              } catch (error) {
                Alert.alert('Error', 'Failed to generate prediction: ' + error.message);
              }
            }
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleAddPHQ4Score = () => {
    Alert.prompt(
      'Add PHQ-4 Score',
      'Enter your PHQ-4 assessment score (0-12) to help train the model:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: async (value) => {
            const score = parseInt(value || '0');
            if (score >= 0 && score <= 12) {
              try {
                await mlPipeline.addPHQ4Label(score);
                Alert.alert('Score Added', 'PHQ-4 score added successfully for model training.');
                await loadStatus();
              } catch (error) {
                Alert.alert('Error', 'Failed to add PHQ-4 score: ' + error.message);
              }
            } else {
              Alert.alert('Invalid Score', 'Please enter a score between 0 and 12.');
            }
          }
        }
      ],
      'plain-text',
      '',
      'numeric'
    );
  };

  const handleExportData = async () => {
    try {
      const exportData = await mlPipeline.exportPipelineData();

      Alert.alert(
        'Export Data',
        'Data exported successfully. In a real app, this would be saved to files or shared.',
        [{ text: 'OK' }]
      );

      console.log('Exported data:', exportData.substring(0, 500) + '...');
    } catch (error) {
      Alert.alert('Error', 'Failed to export data: ' + error.message);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStatus();
    setRefreshing(false);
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
      case 0: return '#10B981'; // Green
      case 1: return '#F59E0B'; // Yellow
      case 2: return '#F97316'; // Orange
      case 3: return '#EF4444'; // Red
      default: return '#6B7280'; // Gray
    }
  };

  const getQualityColor = (quality: string): string => {
    switch (quality) {
      case 'excellent': return '#10B981';
      case 'good': return '#84CC16';
      case 'fair': return '#F59E0B';
      case 'poor': return '#EF4444';
      default: return '#6B7280';
    }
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
        <Text style={styles.headerTitle}>Mental Health Analytics</Text>
        <Text style={styles.headerSubtitle}>Data Collection & ML Pipeline</Text>
      </LinearGradient>

      {/* Pipeline Status Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="analytics" size={24} color="#6366F1" />
          <Text style={styles.cardTitle}>Pipeline Status</Text>
        </View>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Data Collection</Text>
          <Switch
            value={isCollecting}
            onValueChange={handleToggleCollection}
            trackColor={{ false: '#E5E7EB', true: '#6366F1' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Data Points Collected</Text>
          <Text style={styles.statusValue}>{pipelineStatus.totalDataPoints} days</Text>
        </View>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Data Quality</Text>
          <View style={styles.qualityContainer}>
            <View
              style={[styles.qualityDot, { backgroundColor: getQualityColor(pipelineStatus.dataQuality) }]}
            />
            <Text style={[styles.statusValue, { color: getQualityColor(pipelineStatus.dataQuality) }]}>
              {pipelineStatus.dataQuality.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Model Accuracy</Text>
          <Text style={styles.statusValue}>{(pipelineStatus.modelAccuracy * 100).toFixed(1)}%</Text>
        </View>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Readiness Score</Text>
          <Text style={styles.statusValue}>{(pipelineStatus.readinessScore * 100).toFixed(0)}%</Text>
        </View>
      </View>

      {/* Last Prediction Card */}
      {lastPrediction && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Icon name="sparkles" size={24} color="#EC4899" />
            <Text style={styles.cardTitle}>Latest Prediction</Text>
          </View>

          <View style={styles.predictionContainer}>
            <View style={styles.predictionHeader}>
              <View
                style={[styles.categoryIndicator, { backgroundColor: getCategoryColor(lastPrediction.category) }]}
              >
                <Text style={styles.categoryText}>{getCategoryName(lastPrediction.category)}</Text>
              </View>
              <Text style={styles.riskScore}>
                Risk: {lastPrediction.risk_score.toFixed(1)}/12
              </Text>
            </View>

            <View style={styles.confidenceContainer}>
              <Text style={styles.confidenceLabel}>Confidence</Text>
              <View style={styles.confidenceBar}>
                <View
                  style={[styles.confidenceFill, { width: `${lastPrediction.confidence * 100}%` }]}
                />
              </View>
              <Text style={styles.confidenceText}>{(lastPrediction.confidence * 100).toFixed(1)}%</Text>
            </View>

            {lastPrediction.contributing_factors.length > 0 && (
              <View style={styles.factorsContainer}>
                <Text style={styles.factorsTitle}>Key Contributing Factors:</Text>
                {lastPrediction.contributing_factors.slice(0, 3).map((factor, index) => (
                  <View key={index} style={styles.factorRow}>
                    <Text style={styles.factorName}>{factor.factor}</Text>
                    <Text
                      style={[
                        styles.factorImpact,
                        { color: factor.impact > 0 ? '#EF4444' : '#10B981' }
                      ]}
                    >
                      {factor.impact > 0 ? '+' : ''}{(factor.impact * 100).toFixed(0)}%
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {lastPrediction.recommendations.length > 0 && (
              <View style={styles.recommendationsContainer}>
                <Text style={styles.recommendationsTitle}>Recommendations:</Text>
                {lastPrediction.recommendations.slice(0, 2).map((rec, index) => (
                  <Text key={index} style={styles.recommendation}>
                    • {rec}
                  </Text>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.primaryButton]}
          onPress={handleGeneratePrediction}
          disabled={pipelineStatus.readinessScore < 0.3}
        >
          <Icon name="analytics-outline" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Generate Prediction</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.secondaryButton]}
          onPress={handleAddPHQ4Score}
        >
          <Icon name="add-circle-outline" size={20} color="#6366F1" />
          <Text style={styles.secondaryActionButtonText}>Add PHQ-4 Score</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.secondaryButton]}
          onPress={handleExportData}
        >
          <Icon name="download-outline" size={20} color="#6366F1" />
          <Text style={styles.secondaryActionButtonText}>Export Data</Text>
        </TouchableOpacity>
      </View>

      {/* Info Card */}
      <View style={styles.infoCard}>
        <Icon name="information-circle" size={24} color="#6366F1" />
        <Text style={styles.infoTitle}>About Mental Health Analytics</Text>
        <Text style={styles.infoText}>
          This system collects anonymous behavioral data from your device to create personalized
          mental health insights. All data stays on your device and is used only to improve your
          wellness recommendations.
        </Text>
      </View>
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
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusLabel: {
    fontSize: 16,
    color: '#6B7280',
    flex: 1,
  },
  statusValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  qualityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qualityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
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
  categoryIndicator: {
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
    overflow: 'hidden',
    marginBottom: 4,
  },
  confidenceFill: {
    height: '100%',
    backgroundColor: '#6366F1',
  },
  confidenceText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'right',
  },
  factorsContainer: {
    marginBottom: 16,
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
    marginBottom: 4,
  },
  factorName: {
    fontSize: 14,
    color: '#6B7280',
    flex: 1,
  },
  factorImpact: {
    fontSize: 14,
    fontWeight: '600',
  },
  recommendationsContainer: {
    marginTop: 8,
  },
  recommendationsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  recommendation: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
    paddingLeft: 8,
  },
  actionsContainer: {
    margin: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: '#6366F1',
  },
  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
    marginLeft: 8,
  },
  secondaryActionButtonText: {
    color: '#6366F1',
    fontWeight: '600',
    fontSize: 16,
    marginLeft: 8,
  },
  infoCard: {
    backgroundColor: '#EEF2FF',
    margin: 16,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6366F1',
    marginTop: 8,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default MentalHealthDashboard;