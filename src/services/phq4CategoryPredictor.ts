/**
 * PHQ-4 CATEGORY PREDICTOR (ON-DEVICE)
 *
 * 25-feature compact vector with research-based initial weights.
 * Self-calibrating: after user completes PHQ-4 assessments,
 * runs gradient update on weights using real scores.
 * Requires 3+ assessments before adjusting weights.
 *
 * No server required — runs entirely on device.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPHQ4Severity, PHQ4Severity } from '../config/phq4Questions';

// 25-feature vector (no impossible audio features)
export interface PHQ4FeatureVector {
  // Activity (5)
  walkingMinutes: number;
  runningMinutes: number;
  bikingMinutes: number;
  stillMinutes: number;
  stepCount: number;

  // Sleep (5)
  sleepTotalMinutes: number;
  sleepDeepMinutes: number;
  sleepRemMinutes: number;
  sleepEfficiency: number; // total / inBed
  sleepConsistency: number; // std dev of bedtime over 7d

  // Phone usage (4)
  screenTimeMinutes: number;
  unlockCount: number;
  longestSessionMinutes: number;
  lateNightUsageMinutes: number; // 11PM-5AM

  // Health (3)
  heartRateAvg: number;
  activeCalories: number;
  exerciseMinutes: number;

  // Mood & engagement (4)
  moodAvg7d: number;
  moodVariance7d: number;
  breathingSessionCount7d: number;
  journalEntryCount7d: number;

  // Derived behavioral (4)
  socialLocationMinutes: number;
  homeLocationMinutes: number;
  walkingDistanceMeters: number;
  daysSinceLastAssessment: number;
}

export interface PHQ4Prediction {
  predictedPHQ4: number; // 0-12
  category: PHQ4Severity;
  confidence: number;
  contributingFactors: { factor: string; impact: number }[];
}

// Research-based initial weights
const DEFAULT_WEIGHTS: number[] = [
  // Activity (more activity → lower PHQ4)
  -0.008,  // walkingMinutes
  -0.012,  // runningMinutes
  -0.010,  // bikingMinutes
  0.002,   // stillMinutes (more still → slightly higher)
  -0.0002, // stepCount

  // Sleep (better sleep → lower PHQ4)
  -0.012,  // sleepTotalMinutes
  -0.015,  // sleepDeepMinutes
  -0.010,  // sleepRemMinutes
  -2.0,    // sleepEfficiency (0-1 scale, strong impact)
  0.01,    // sleepConsistency (higher variance → higher PHQ4)

  // Phone usage (more usage → higher PHQ4)
  0.005,   // screenTimeMinutes
  0.01,    // unlockCount
  0.008,   // longestSessionMinutes
  0.015,   // lateNightUsageMinutes

  // Health
  0.0,     // heartRateAvg (neutral initially)
  -0.002,  // activeCalories
  -0.008,  // exerciseMinutes

  // Mood & engagement
  -1.5,    // moodAvg7d (1-5 scale, strong inverse)
  0.5,     // moodVariance7d
  -0.15,   // breathingSessionCount7d
  -0.1,    // journalEntryCount7d

  // Derived behavioral
  -0.003,  // socialLocationMinutes
  0.001,   // homeLocationMinutes (too much → slightly higher)
  -0.0001, // walkingDistanceMeters
  0.02,    // daysSinceLastAssessment
];

const DEFAULT_BIAS = 6.0; // Baseline PHQ4 score

class PHQ4CategoryPredictor {
  private static instance: PHQ4CategoryPredictor;
  private weights: number[] = [...DEFAULT_WEIGHTS];
  private bias: number = DEFAULT_BIAS;
  private trainingCount: number = 0;
  private learningRate: number = 0.01;

  private constructor() {}

  static getInstance(): PHQ4CategoryPredictor {
    if (!PHQ4CategoryPredictor.instance) {
      PHQ4CategoryPredictor.instance = new PHQ4CategoryPredictor();
    }
    return PHQ4CategoryPredictor.instance;
  }

  async initialize(userId: string): Promise<void> {
    try {
      const key = `phq4_model_v2_${userId}`;
      const saved = await AsyncStorage.getItem(key);
      if (saved) {
        const { weights, bias, trainingCount } = JSON.parse(saved);
        this.weights = weights;
        this.bias = bias;
        this.trainingCount = trainingCount;
        console.log(`[PHQ4Predictor] Loaded model (${trainingCount} calibrations)`);
      } else {
        console.log('[PHQ4Predictor] Using default weights');
      }
    } catch (error) {
      console.warn('[PHQ4Predictor] Load error:', error);
    }
  }

  /**
   * Predict PHQ-4 score from feature vector.
   */
  predict(features: PHQ4FeatureVector): PHQ4Prediction {
    const featureArray = this.vectorize(features);

    // Linear prediction: y = w*x + b, clamped to [0, 12]
    let rawScore = this.bias;
    for (let i = 0; i < featureArray.length; i++) {
      rawScore += this.weights[i] * featureArray[i];
    }

    const predictedPHQ4 = Math.round(Math.max(0, Math.min(12, rawScore)));
    const category = getPHQ4Severity(predictedPHQ4);

    // Confidence: higher with more training data, lower when features are sparse
    const featureCompleteness = featureArray.filter(v => v !== 0).length / featureArray.length;
    const trainingConfidence = Math.min(1, this.trainingCount / 10);
    const confidence = 0.3 + 0.4 * featureCompleteness + 0.3 * trainingConfidence;

    // Contributing factors: top 5 features by absolute weighted contribution
    const contributions = this.getContributingFactors(featureArray);

    return {
      predictedPHQ4,
      category,
      confidence: Math.round(confidence * 100) / 100,
      contributingFactors: contributions,
    };
  }

  /**
   * Calibrate model with real PHQ-4 assessment score.
   * Uses simple online gradient descent.
   * Only adjusts weights after 3+ assessments.
   */
  async calibrate(
    userId: string,
    features: PHQ4FeatureVector,
    actualPHQ4Score: number
  ): Promise<void> {
    this.trainingCount++;

    // Don't adjust weights until we have 3 assessments
    if (this.trainingCount < 3) {
      console.log(`[PHQ4Predictor] Calibration ${this.trainingCount}/3 (waiting for more data)`);
      await this.saveModel(userId);
      return;
    }

    const featureArray = this.vectorize(features);

    // Prediction error
    let predicted = this.bias;
    for (let i = 0; i < featureArray.length; i++) {
      predicted += this.weights[i] * featureArray[i];
    }

    const error = actualPHQ4Score - predicted;

    // Gradient descent update
    this.bias += this.learningRate * error;
    for (let i = 0; i < featureArray.length; i++) {
      if (featureArray[i] !== 0) {
        this.weights[i] += this.learningRate * error * featureArray[i];
      }
    }

    // Decrease learning rate over time
    this.learningRate = Math.max(0.001, 0.01 / Math.sqrt(this.trainingCount));

    await this.saveModel(userId);
    console.log(`[PHQ4Predictor] Calibrated (error: ${error.toFixed(2)}, lr: ${this.learningRate.toFixed(4)})`);
  }

  // ==================== PRIVATE ====================

  private vectorize(f: PHQ4FeatureVector): number[] {
    return [
      f.walkingMinutes,
      f.runningMinutes,
      f.bikingMinutes,
      f.stillMinutes,
      f.stepCount,
      f.sleepTotalMinutes,
      f.sleepDeepMinutes,
      f.sleepRemMinutes,
      f.sleepEfficiency,
      f.sleepConsistency,
      f.screenTimeMinutes,
      f.unlockCount,
      f.longestSessionMinutes,
      f.lateNightUsageMinutes,
      f.heartRateAvg,
      f.activeCalories,
      f.exerciseMinutes,
      f.moodAvg7d,
      f.moodVariance7d,
      f.breathingSessionCount7d,
      f.journalEntryCount7d,
      f.socialLocationMinutes,
      f.homeLocationMinutes,
      f.walkingDistanceMeters,
      f.daysSinceLastAssessment,
    ];
  }

  private getContributingFactors(featureArray: number[]): { factor: string; impact: number }[] {
    const names = [
      'Walking', 'Running', 'Biking', 'Sedentary time', 'Steps',
      'Sleep duration', 'Deep sleep', 'REM sleep', 'Sleep efficiency', 'Sleep consistency',
      'Screen time', 'Phone unlocks', 'Longest phone session', 'Late night usage',
      'Heart rate', 'Active calories', 'Exercise',
      'Mood average', 'Mood variability', 'Breathing exercises', 'Journal entries',
      'Social time', 'Home time', 'Walking distance', 'Assessment gap',
    ];

    const contributions = featureArray.map((val, i) => ({
      factor: names[i],
      impact: Math.round(this.weights[i] * val * 100) / 100,
    }));

    // Sort by absolute impact, return top 5
    return contributions
      .filter(c => c.impact !== 0)
      .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
      .slice(0, 5);
  }

  private async saveModel(userId: string): Promise<void> {
    try {
      const key = `phq4_model_v2_${userId}`;
      await AsyncStorage.setItem(key, JSON.stringify({
        weights: this.weights,
        bias: this.bias,
        trainingCount: this.trainingCount,
      }));
    } catch (error) {
      console.error('[PHQ4Predictor] Save error:', error);
    }
  }
}

export default PHQ4CategoryPredictor.getInstance();
export { PHQ4CategoryPredictor };
