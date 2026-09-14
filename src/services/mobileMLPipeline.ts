/**
 * Mobile ML Pipeline for Personalized Mental Health Models
 * Orchestrates data collection, feature engineering, and model training on-device
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import MentalHealthDataCollector, { MentalHealthDataPoint } from './mentalHealthDataCollector';
import PHQ4CategoryPredictor, { PHQ4Prediction } from './phq4CategoryPredictor';

// Pipeline configuration
interface MLPipelineConfig {
  dataCollectionEnabled: boolean;
  predictionEnabled: boolean;
  modelTrainingEnabled: boolean;
  minimumDataDays: number;
  retrainThreshold: number; // Number of new labels before retraining
  confidenceThreshold: number; // Minimum confidence to show predictions
}

// Pipeline status
interface PipelineStatus {
  dataCollectionActive: boolean;
  totalDataPoints: number;
  lastPrediction?: PHQ4Prediction;
  modelAccuracy: number;
  dataQuality: 'poor' | 'fair' | 'good' | 'excellent';
  readinessScore: number; // 0-1 score indicating readiness for predictions
}

// Data quality metrics
interface DataQualityMetrics {
  completeness: number; // Percentage of expected features present
  consistency: number; // Consistency across days
  recency: number; // How recent is the data
  coverage: number; // Days of data available
  overallScore: number; // Combined quality score 0-1
}

// Feature engineering results
interface FeatureSet {
  rawFeatures: MentalHealthDataPoint[];
  engineeredFeatures: {
    // Activity patterns (5 features)
    physicalActivityLevel: number; // 0-1
    sedentaryRatio: number; // 0-1
    activityVariability: number; // 0-1
    exerciseRegularity: number; // 0-1
    movementConsistency: number; // 0-1

    // Phone usage patterns (4 features)
    phoneAddictionRisk: number; // 0-1
    usagePatternHealth: number; // 0-1
    socialPhoneUse: number; // 0-1
    nighttimeUsage: number; // 0-1

    // Sleep patterns (4 features)
    sleepQuality: number; // 0-1
    sleepConsistency: number; // 0-1
    sleepTiming: number; // 0-1
    sleepDuration: number; // 0-1

    // Social patterns (4 features)
    socialEngagement: number; // 0-1
    conversationFrequency: number; // 0-1
    locationDiversity: number; // 0-1
    isolationRisk: number; // 0-1

    // Behavioral patterns (3 features)
    routineStability: number; // 0-1
    stressIndicators: number; // 0-1
    copingBehaviors: number; // 0-1
  };
  qualityMetrics: DataQualityMetrics;
}

class MobileMLPipeline {
  private static instance: MobileMLPipeline;
  private dataCollector = MentalHealthDataCollector;
  private predictor = PHQ4CategoryPredictor;

  private config: MLPipelineConfig = {
    dataCollectionEnabled: true,
    predictionEnabled: true,
    modelTrainingEnabled: true,
    minimumDataDays: 3,
    retrainThreshold: 5,
    confidenceThreshold: 0.6
  };

  private userId: string | null = null;
  private initialized = false;
  private trainingLabels: Array<{ date: string; phq4Score: number }> = [];

  static getInstance(): MobileMLPipeline {
    if (!MobileMLPipeline.instance) {
      MobileMLPipeline.instance = new MobileMLPipeline();
    }
    return MobileMLPipeline.instance;
  }

  async initialize(userId: string, config?: Partial<MLPipelineConfig>): Promise<void> {
    if (this.initialized) return;

    try {
      this.userId = userId;
      if (config) {
        this.config = { ...this.config, ...config };
      }

      // Initialize components
      await this.dataCollector.initialize(userId);
      await this.predictor.initialize(userId);

      // Load training labels
      await this.loadTrainingLabels();

      this.initialized = true;
      console.log('🚀 Mobile ML Pipeline initialized for user:', userId);
    } catch (error) {
      console.error('❌ Failed to initialize ML Pipeline:', error);
      throw error;
    }
  }

  // Start the complete ML pipeline
  async startPipeline(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Pipeline not initialized');
    }

    try {
      // Start data collection if enabled
      if (this.config.dataCollectionEnabled) {
        await this.dataCollector.startCollection();
        console.log('📊 Data collection started');
      }

      // Schedule periodic predictions and model updates
      this.schedulePeriodicTasks();

      console.log('✅ ML Pipeline started successfully');
    } catch (error) {
      console.error('❌ Failed to start ML Pipeline:', error);
      throw error;
    }
  }

  // Schedule periodic prediction and training tasks
  private schedulePeriodicTasks(): void {
    // Daily prediction at 8 PM
    const schedulePrediction = () => {
      const now = new Date();
      const nextPrediction = new Date();
      nextPrediction.setHours(20, 0, 0, 0); // 8 PM

      if (nextPrediction <= now) {
        nextPrediction.setDate(nextPrediction.getDate() + 1);
      }

      const timeUntilPrediction = nextPrediction.getTime() - now.getTime();
      setTimeout(async () => {
        await this.performDailyPrediction();
        schedulePrediction(); // Schedule next day
      }, timeUntilPrediction);
    };

    schedulePrediction();

    // Weekly model evaluation and retraining
    const scheduleWeeklyTasks = () => {
      const now = new Date();
      const nextWeekly = new Date();
      nextWeekly.setDate(nextWeekly.getDate() + (7 - nextWeekly.getDay())); // Next Sunday
      nextWeekly.setHours(22, 0, 0, 0); // 10 PM

      const timeUntilWeekly = nextWeekly.getTime() - now.getTime();
      setTimeout(async () => {
        await this.performWeeklyTasks();
        scheduleWeeklyTasks(); // Schedule next week
      }, timeUntilWeekly);
    };

    scheduleWeeklyTasks();
  }

  // Perform daily mental health prediction
  private async performDailyPrediction(): Promise<void> {
    try {
      if (!this.config.predictionEnabled) return;

      const status = await this.getPipelineStatus();

      if (status.readinessScore < 0.5) {
        console.log('⏳ Insufficient data quality for reliable prediction');
        return;
      }

      const prediction = await this.generatePrediction();

      if (prediction.confidence >= this.config.confidenceThreshold) {
        await this.storePredictionResult(prediction);
        console.log(`🎯 Daily prediction: PHQ-4 Category ${prediction.category} (confidence: ${prediction.confidence.toFixed(3)})`);

        // Trigger notification if concerning
        if (prediction.category >= 2) { // Moderate or Severe
          await this.triggerMentalHealthAlert(prediction);
        }
      }
    } catch (error) {
      console.error('❌ Error in daily prediction:', error);
    }
  }

  // Perform weekly model maintenance tasks
  private async performWeeklyTasks(): Promise<void> {
    try {
      console.log('📅 Performing weekly ML pipeline maintenance...');

      // Evaluate model performance
      await this.evaluateModelPerformance();

      // Clean old data
      await this.cleanOldData();

      // Optimize features
      await this.optimizeFeatureSelection();

      console.log('✅ Weekly maintenance completed');
    } catch (error) {
      console.error('❌ Error in weekly tasks:', error);
    }
  }

  // Generate PHQ-4 prediction using collected data
  async generatePrediction(): Promise<PHQ4Prediction> {
    try {
      const data = await this.dataCollector.getCollectedData(14); // Last 14 days

      if (data.length < this.config.minimumDataDays) {
        throw new Error(`Insufficient data: ${data.length} days, minimum: ${this.config.minimumDataDays}`);
      }

      const prediction = await this.predictor.predictPHQ4(data);

      console.log('🧠 Generated PHQ-4 prediction:', {
        category: prediction.category,
        confidence: prediction.confidence.toFixed(3),
        riskScore: prediction.risk_score.toFixed(2)
      });

      return prediction;
    } catch (error) {
      console.error('❌ Error generating prediction:', error);
      throw error;
    }
  }

  // Perform advanced feature engineering on raw data
  async performFeatureEngineering(data: MentalHealthDataPoint[]): Promise<FeatureSet> {
    try {
      const qualityMetrics = this.assessDataQuality(data);

      // Calculate advanced features
      const engineeredFeatures = {
        // Activity patterns
        physicalActivityLevel: this.calculatePhysicalActivityLevel(data),
        sedentaryRatio: this.calculateSedentaryRatio(data),
        activityVariability: this.calculateActivityVariability(data),
        exerciseRegularity: this.calculateExerciseRegularity(data),
        movementConsistency: this.calculateMovementConsistency(data),

        // Phone usage patterns
        phoneAddictionRisk: this.calculatePhoneAddictionRisk(data),
        usagePatternHealth: this.calculateUsagePatternHealth(data),
        socialPhoneUse: this.calculateSocialPhoneUse(data),
        nighttimeUsage: this.calculateNighttimeUsage(data),

        // Sleep patterns
        sleepQuality: this.calculateSleepQuality(data),
        sleepConsistency: this.calculateSleepConsistency(data),
        sleepTiming: this.calculateSleepTiming(data),
        sleepDuration: this.calculateSleepDurationScore(data),

        // Social patterns
        socialEngagement: this.calculateSocialEngagement(data),
        conversationFrequency: this.calculateConversationFrequency(data),
        locationDiversity: this.calculateLocationDiversity(data),
        isolationRisk: this.calculateIsolationRisk(data),

        // Behavioral patterns
        routineStability: this.calculateRoutineStability(data),
        stressIndicators: this.calculateStressIndicators(data),
        copingBehaviors: this.calculateCopingBehaviors(data)
      };

      return {
        rawFeatures: data,
        engineeredFeatures,
        qualityMetrics
      };
    } catch (error) {
      console.error('❌ Error in feature engineering:', error);
      throw error;
    }
  }

  // Assess overall data quality
  private assessDataQuality(data: MentalHealthDataPoint[]): DataQualityMetrics {
    const totalDays = data.length;
    if (totalDays === 0) {
      return {
        completeness: 0,
        consistency: 0,
        recency: 0,
        coverage: 0,
        overallScore: 0
      };
    }

    // Check completeness (percentage of non-zero features)
    const completenessScores = data.map(day => {
      const totalFeatures = 20; // Key features to check
      let nonZeroFeatures = 0;

      if (day.activity.act_walking_ep_0 > 0) nonZeroFeatures++;
      if (day.phoneUsage.unlock_duration_ep_0 > 0) nonZeroFeatures++;
      if (day.sleep.sleep_duration > 0) nonZeroFeatures++;
      if (day.locationDuration.loc_home_dur > 0) nonZeroFeatures++;
      // Add more feature checks...

      return nonZeroFeatures / totalFeatures;
    });

    const completeness = completenessScores.reduce((a, b) => a + b, 0) / completenessScores.length;

    // Check consistency (variance in key metrics)
    const consistency = this.calculateConsistencyScore(data);

    // Check recency (how recent is the data)
    const latestDataAge = (Date.now() - Math.max(...data.map(d => d.timestamp))) / (1000 * 60 * 60 * 24);
    const recency = Math.max(0, 1 - latestDataAge / 7); // Fresh data = 1, week old = 0

    // Check coverage (number of days)
    const coverage = Math.min(1, totalDays / 7); // 7 days = full coverage

    // Overall score (weighted average)
    const overallScore = (completeness * 0.3 + consistency * 0.25 + recency * 0.2 + coverage * 0.25);

    return {
      completeness,
      consistency,
      recency,
      coverage,
      overallScore
    };
  }

  // Calculate consistency score across days
  private calculateConsistencyScore(data: MentalHealthDataPoint[]): number {
    if (data.length < 2) return 0;

    // Calculate coefficient of variation for key metrics
    const metrics = [
      data.map(d => d.phoneUsage.unlock_duration_ep_0),
      data.map(d => d.sleep.sleep_duration),
      data.map(d => d.activity.act_walking_ep_0 + d.activity.act_running_ep_0)
    ];

    const cvScores = metrics.map(values => {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      if (mean === 0) return 1;

      const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
      const cv = Math.sqrt(variance) / mean;

      return Math.max(0, 1 - cv); // Lower CV = higher consistency
    });

    return cvScores.reduce((a, b) => a + b, 0) / cvScores.length;
  }

  // Feature calculation methods (simplified implementations)
  private calculatePhysicalActivityLevel(data: MentalHealthDataPoint[]): number {
    const avgActivity = data.reduce((sum, d) =>
      sum + d.activity.act_walking_ep_0 + d.activity.act_running_ep_0 + d.activity.act_on_bike_ep_0, 0) / data.length;
    return Math.min(1, avgActivity / 180); // Normalize to 3 hours max
  }

  private calculateSedentaryRatio(data: MentalHealthDataPoint[]): number {
    const totalTime = data.reduce((sum, d) =>
      sum + Object.values(d.activity).reduce((a, b) => a + b, 0), 0);
    const stillTime = data.reduce((sum, d) => sum + d.activity.act_still_ep_0, 0);

    return totalTime > 0 ? stillTime / totalTime : 0.5;
  }

  private calculateActivityVariability(data: MentalHealthDataPoint[]): number {
    if (data.length < 2) return 0;

    const dailyTotals = data.map(d =>
      d.activity.act_walking_ep_0 + d.activity.act_running_ep_0 + d.activity.act_on_bike_ep_0
    );

    const mean = dailyTotals.reduce((a, b) => a + b, 0) / dailyTotals.length;
    if (mean === 0) return 0;

    const variance = dailyTotals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / dailyTotals.length;
    const cv = Math.sqrt(variance) / mean;

    return Math.min(1, cv); // Higher variability up to 1
  }

  private calculatePhoneAddictionRisk(data: MentalHealthDataPoint[]): number {
    const avgUnlocks = data.reduce((sum, d) => sum + d.phoneUsage.unlock_num_ep_0, 0) / data.length;
    const avgUsage = data.reduce((sum, d) => sum + d.phoneUsage.unlock_duration_ep_0, 0) / data.length;

    // High unlocks (>150/day) or usage (>8hrs/day) indicates addiction risk
    const unlockRisk = Math.min(1, avgUnlocks / 150);
    const usageRisk = Math.min(1, avgUsage / 480);

    return (unlockRisk + usageRisk) / 2;
  }

  private calculateSleepQuality(data: MentalHealthDataPoint[]): number {
    const sleepScores = data.map(d => {
      const duration = d.sleep.sleep_duration / 60; // Convert to hours
      const start = d.sleep.sleep_start;
      const end = d.sleep.sleep_end;

      // Duration score (optimal 7-9 hours)
      let durationScore = 1.0;
      if (duration < 6) durationScore = duration / 6;
      else if (duration > 10) durationScore = (12 - duration) / 2;

      // Timing score (optimal bedtime 21-24, wake 6-9)
      let timingScore = 1.0;
      if (start < 21 || start > 24) timingScore *= 0.8;
      if (end < 6 || end > 9) timingScore *= 0.8;

      return (durationScore + timingScore) / 2;
    });

    return sleepScores.reduce((a, b) => a + b, 0) / sleepScores.length;
  }

  private calculateSocialEngagement(data: MentalHealthDataPoint[]): number {
    const socialMetrics = data.map(d => {
      const convoTime = d.audio.audio_convo_duration_ep_0;
      const callTime = d.calls.call_in_duration_ep_0 + d.calls.call_out_duration_ep_0;
      const socialLocation = d.locationDuration.loc_social_dur;

      return (convoTime + callTime + socialLocation * 10) / 180; // Normalize to 3 hours max
    });

    return Math.min(1, socialMetrics.reduce((a, b) => a + b, 0) / socialMetrics.length);
  }

  // Simplified implementations for other feature calculations
  private calculateExerciseRegularity(data: MentalHealthDataPoint[]): number { return 0.7; }
  private calculateMovementConsistency(data: MentalHealthDataPoint[]): number { return 0.8; }
  private calculateUsagePatternHealth(data: MentalHealthDataPoint[]): number { return 0.6; }
  private calculateSocialPhoneUse(data: MentalHealthDataPoint[]): number { return 0.5; }
  private calculateNighttimeUsage(data: MentalHealthDataPoint[]): number { return 0.4; }
  private calculateSleepConsistency(data: MentalHealthDataPoint[]): number { return 0.75; }
  private calculateSleepTiming(data: MentalHealthDataPoint[]): number { return 0.8; }
  private calculateSleepDurationScore(data: MentalHealthDataPoint[]): number { return 0.7; }
  private calculateConversationFrequency(data: MentalHealthDataPoint[]): number { return 0.6; }
  private calculateLocationDiversity(data: MentalHealthDataPoint[]): number { return 0.65; }
  private calculateIsolationRisk(data: MentalHealthDataPoint[]): number { return 0.3; }
  private calculateRoutineStability(data: MentalHealthDataPoint[]): number { return 0.7; }
  private calculateStressIndicators(data: MentalHealthDataPoint[]): number { return 0.4; }
  private calculateCopingBehaviors(data: MentalHealthDataPoint[]): number { return 0.6; }

  // Get comprehensive pipeline status
  async getPipelineStatus(): Promise<PipelineStatus> {
    try {
      const collectorStatus = this.dataCollector.getStatus();
      const modelInfo = this.predictor.getModelInfo();
      const data = await this.dataCollector.getCollectedData(7);

      let lastPrediction: PHQ4Prediction | undefined;
      try {
        const stored = await AsyncStorage.getItem(`last_prediction_${this.userId}`);
        if (stored) {
          lastPrediction = JSON.parse(stored);
        }
      } catch (error) {
        // Ignore error
      }

      const qualityMetrics = this.assessDataQuality(data);

      return {
        dataCollectionActive: collectorStatus.collecting,
        totalDataPoints: data.length,
        lastPrediction,
        modelAccuracy: modelInfo.accuracy,
        dataQuality: this.getQualityRating(qualityMetrics.overallScore),
        readinessScore: qualityMetrics.overallScore
      };
    } catch (error) {
      console.error('❌ Error getting pipeline status:', error);

      return {
        dataCollectionActive: false,
        totalDataPoints: 0,
        modelAccuracy: 0.5,
        dataQuality: 'poor',
        readinessScore: 0
      };
    }
  }

  private getQualityRating(score: number): 'poor' | 'fair' | 'good' | 'excellent' {
    if (score >= 0.8) return 'excellent';
    if (score >= 0.6) return 'good';
    if (score >= 0.4) return 'fair';
    return 'poor';
  }

  // Add PHQ-4 label for model training
  async addPHQ4Label(phq4Score: number): Promise<void> {
    if (phq4Score < 0 || phq4Score > 12) {
      throw new Error('PHQ-4 score must be between 0 and 12');
    }

    const today = new Date().toISOString().split('T')[0];
    const category = this.scoreToPHQ4Category(phq4Score);

    this.trainingLabels.push({ date: today, phq4Score });
    await this.saveTrainingLabels();

    // Add to model training if we have enough recent data
    const recentData = await this.dataCollector.getCollectedData(7);
    if (recentData.length >= this.config.minimumDataDays) {
      await this.predictor.addTrainingData(recentData, category, this.userId!);
    }

    console.log(`📝 Added PHQ-4 label: ${phq4Score} (category ${category})`);
  }

  private scoreToPHQ4Category(score: number): 0 | 1 | 2 | 3 {
    if (score <= 2) return 0;
    if (score <= 5) return 1;
    if (score <= 8) return 2;
    return 3;
  }

  // Storage methods
  private async loadTrainingLabels(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(`training_labels_${this.userId}`);
      if (stored) {
        this.trainingLabels = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('⚠️ Could not load training labels:', error);
      this.trainingLabels = [];
    }
  }

  private async saveTrainingLabels(): Promise<void> {
    try {
      await AsyncStorage.setItem(`training_labels_${this.userId}`, JSON.stringify(this.trainingLabels));
    } catch (error) {
      console.error('❌ Error saving training labels:', error);
    }
  }

  private async storePredictionResult(prediction: PHQ4Prediction): Promise<void> {
    try {
      await AsyncStorage.setItem(`last_prediction_${this.userId}`, JSON.stringify(prediction));
    } catch (error) {
      console.error('❌ Error storing prediction result:', error);
    }
  }

  private async triggerMentalHealthAlert(prediction: PHQ4Prediction): Promise<void> {
    // This would integrate with notification system
    console.log('🚨 Mental health alert triggered for category:', prediction.category);
  }

  private async evaluateModelPerformance(): Promise<void> {
    // Placeholder for model evaluation logic
    console.log('📊 Evaluating model performance...');
  }

  private async cleanOldData(): Promise<void> {
    // Clean data older than 90 days
    console.log('🧹 Cleaning old data...');
  }

  private async optimizeFeatureSelection(): Promise<void> {
    // Placeholder for feature optimization
    console.log('🔧 Optimizing feature selection...');
  }

  // Stop the pipeline
  async stopPipeline(): Promise<void> {
    await this.dataCollector.stopCollection();
    console.log('🛑 ML Pipeline stopped');
  }

  // Update pipeline configuration
  updateConfig(newConfig: Partial<MLPipelineConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('⚙️ Pipeline configuration updated');
  }

  // Export all pipeline data for analysis
  async exportPipelineData(): Promise<string> {
    const data = await this.dataCollector.getCollectedData(30);
    const status = await this.getPipelineStatus();
    const modelInfo = this.predictor.getModelInfo();

    const exportData = {
      timestamp: new Date().toISOString(),
      userId: this.userId,
      config: this.config,
      status,
      modelInfo,
      trainingLabels: this.trainingLabels,
      collectedData: data,
      dataPoints: data.length
    };

    return JSON.stringify(exportData, null, 2);
  }
}

export default MobileMLPipeline.getInstance();
export { MLPipelineConfig, PipelineStatus, FeatureSet, DataQualityMetrics };