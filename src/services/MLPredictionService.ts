/**
 * ML PREDICTION SERVICE
 * Integrates with FastAPI backend for mental health predictions
 *
 * API Documentation:
 * - POST /calculate_scores: Compute activity scores from 18 raw features
 * - POST /predict_next_day: Predict next-day scores and PHQ-4 category
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  getMlApiBaseUrl,
  getMlApiHealthTimeoutMs,
  getMlApiRequestTimeoutMs,
} from '../config/environment';
import UnifiedMLDataCollector, { MLRawFeatureData } from './UnifiedMLDataCollector';
import UnifiedDatabaseService from './UnifiedDatabaseService';

const ML_API_BASE_URL = getMlApiBaseUrl();
const ML_HEALTH_TIMEOUT_MS = getMlApiHealthTimeoutMs();
const ML_REQUEST_TIMEOUT_MS = getMlApiRequestTimeoutMs();

/**
 * Activity scores computed from raw features (Stage 1)
 */
export interface ActivityScores {
  leisure_score: number;   // 0.0-1.0
  me_score: number;        // 0.0-1.0
  phone_score: number;     // 0.0-1.0
  sleep_score: number;     // 0.0-1.0
  social_score: number;    // 0.0-1.0
}

/**
 * Prediction result (Stage 2)
 */
export interface PredictionResult {
  predicted_scores: ActivityScores;
  predicted_phq4_category: number; // 0-4
  confidence?: number;
}

/**
 * Historical data format for prediction API
 */
interface HistoricalDataPoint {
  date: string;
  leisure: number;
  me: number;
  phone: number;
  sleep: number;
  social: number;
  phq4: number;
}

interface MLAPIHealthResult {
  available: boolean;
  status: string;
  message: string;
  details?: any;
  retriedAfterTimeout?: boolean;
}

interface MLAPIHealthCheckOptions {
  retryOnTimeout?: boolean;
  retryDelayMs?: number;
}

class MLPredictionService {
  private static instance: MLPredictionService;
  private userId: string | null = null;

  private constructor() { }

  static getInstance(): MLPredictionService {
    if (!MLPredictionService.instance) {
      MLPredictionService.instance = new MLPredictionService();
    }
    return MLPredictionService.instance;
  }

  private getHealthTimeoutMessage(): string {
    return 'Hosted ML API took too long to respond. On the Render free tier it may be waking up from sleep. Please wait a moment and try again.';
  }

  private getNetworkUnavailableMessage(): string {
    return `Hosted ML API is not reachable at ${ML_API_BASE_URL}. Check your internet connection and try again.`;
  }

  private async delay(ms: number): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, ms));
  }

  /** RN fetch on Android often surfaces abort as message "Aborted" instead of name AbortError. */
  private isAbortOrTimeoutError(error: any): boolean {
    if (!error) return false;
    if (error.name === 'AbortError') return true;
    const msg = String(error.message ?? error ?? '').toLowerCase();
    return (
      msg.includes('aborted') ||
      msg.includes('abort') ||
      msg.includes('signal is aborted') ||
      msg.includes('request was cancelled')
    );
  }

  /**
   * Initialize with user ID.
   * Also initializes UnifiedMLDataCollector so that runCompletePipeline()
   * and getLast4DaysData() work without the screen having to init it separately.
   */
  initialize(userId: string): void {
    this.userId = userId;
    console.log(`🤖 ML Prediction Service initialized for user: ${userId}`);
    // Ensure the data collector is also initialized for this userId.
    // initialize() is idempotent so it's safe to call multiple times.
    UnifiedMLDataCollector.initialize(userId).catch((err: Error) =>
      console.warn('[MLPredictionService] UnifiedMLDataCollector init warning:', err?.message || err)
    );
  }

  /**
   * Check if ML API is available and healthy
   * Returns detailed status information (includes elapsedMs in details when useful).
   * With `retryOnTimeout`, performs one follow-up attempt after Render cold-start delays.
   */
  async checkAPIHealth(options?: MLAPIHealthCheckOptions): Promise<{
    available: boolean;
    status: string;
    message: string;
    details?: any;
    retriedAfterTimeout?: boolean;
  }> {
    const retryDelayMs = options?.retryDelayMs ?? 2000;

    const doFetch = async (): Promise<{
      available: boolean;
      status: string;
      message: string;
      details?: any;
    }> => {
      const started = Date.now();
      try {
        console.log('\n🏥 Checking ML API health...');
        console.log(`   URL: ${ML_API_BASE_URL}/health (timeout ${ML_HEALTH_TIMEOUT_MS}ms)`);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), ML_HEALTH_TIMEOUT_MS);

        const response = await fetch(`${ML_API_BASE_URL}/health`, {
          method: 'GET',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        const elapsedMs = Date.now() - started;

        if (response.ok) {
          const data = await response.json();
          console.log('✅ ML API is healthy');
          console.log(`   Models loaded: ${data.models_loaded}`);
          console.log(`   Expected features: ${data.expected_features}`);
          console.log(`   Expected history size: ${data.expected_history_size}`);
          console.log(`   Elapsed: ${elapsedMs}ms`);

          return {
            available: true,
            status: data.status ?? 'ok',
            message: 'ML API is running and models are loaded',
            details: { ...data, elapsedMs },
          };
        }

        return {
          available: false,
          status: 'error',
          message: `ML API returned status ${response.status}`,
          details: { elapsedMs, httpStatus: response.status },
        };
      } catch (error: any) {
        const elapsedMs = Date.now() - started;
        console.error('❌ ML API health check failed:', error?.message || error, `(${elapsedMs}ms)`);

        if (this.isAbortOrTimeoutError(error)) {
          return {
            available: false,
            status: 'timeout',
            message: `ML API health check timed out or was aborted after ${elapsedMs}ms (limit ${Math.round(ML_HEALTH_TIMEOUT_MS / 1000)}s). ${this.getHealthTimeoutMessage()}`,
            details: { elapsedMs, errorName: error?.name, rawMessage: error?.message },
          };
        }

        if (error.message?.includes('Network request failed')) {
          return {
            available: false,
            status: 'offline',
            message: this.getNetworkUnavailableMessage(),
            details: { elapsedMs },
          };
        }

        return {
          available: false,
          status: 'error',
          message: error?.message || 'Unknown error checking ML API health',
          details: { elapsedMs },
        };
      }
    };

    let result = await doFetch();

    if (
      options?.retryOnTimeout &&
      !result.available &&
      result.status === 'timeout'
    ) {
      console.log(`[MLPredictionService] Health check timeout — retrying once after ${retryDelayMs}ms`);
      await this.delay(retryDelayMs);
      const second = await doFetch();
      if (second.available) {
        return { ...second, retriedAfterTimeout: true };
      }
      return {
        ...second,
        message: `${second.message}\n\nSecond attempt also failed.`,
      };
    }

    return result;
  }

  /**
   * Fetch a random Kaggle ArXiv sample with synthetic features
   */
  async fetchKaggleSample(): Promise<any> {
    try {
      console.log('\n📚 Fetching Kaggle sample from API...');
      const response = await fetch(`${ML_API_BASE_URL}/kaggle_sample`, { method: 'GET' });
      if (response.ok) {
        return await response.json();
      } else {
        console.error('❌ API returned error for Kaggle sample', response.status);
        return null;
      }
    } catch (error: any) {
      console.error('❌ Error fetching Kaggle sample:', error?.message);
      return null;
    }
  }

  /**
   * Automatically pad past 4 days with Kaggle data if empty
   */
  async ensureKaggleHistory(): Promise<void> {
    try {
      if (!this.userId) return;
      console.log('🌱 Checking if Kaggle test data needs to be seeded for history...');
      // Pad to 4 days history so XGBoost prediction has data
      for (let i = 1; i <= 4; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = this.formatDate(date);
        
        const existing = await UnifiedMLDataCollector.getFeatures(dateStr);
        if (!existing) {
          const result = await this.fetchKaggleSample();
          if (result && result.status === 'success') {
            const fakeData: MLRawFeatureData = {
              userId: this.userId,
              date: dateStr,
              timestamp: date.getTime(),
              platform: Platform.OS as 'ios' | 'android',
              collection_quality: 1.0,
              missing_data: [],
              // Add default 0 for features not in mapping
              audio_convo_duration_ep_0: 0,
              loc_food_audio_voice: 0,
              loc_home_audio_voice: 0,
              loc_social_audio_voice: 0,
              loc_other_dorm_audio_voice: 0,
              loc_self_dorm_audio_voice: 0,
              loc_study_audio_voice: 0,
              loc_food_convo_duration: 0,
              loc_home_convo_duration: 0,
              loc_other_dorm_convo_duration: 0,
              loc_social_convo_duration: 0,
              loc_study_convo_duration: 0,
              loc_self_dorm_convo_duration: 0,
              loc_other_dorm_dur: 0,
              loc_self_dorm_dur: result.feature_dict.loc_home_dur || 0,
              loc_other_dorm_unlock_num: 0,
              loc_other_dorm_unlock_duration: 0,
              loc_self_dorm_unlock_num: result.feature_dict.loc_home_unlock_num || 0,
              loc_self_dorm_unlock_duration: result.feature_dict.loc_home_unlock_duration || 0,
              ...result.feature_dict
            };
            await AsyncStorage.setItem(`ml_features_${this.userId}_${dateStr}`, JSON.stringify(fakeData));
            console.log(`✅ Seeded Kaggle data for ${dateStr}`);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error seeding Kaggle history:', error);
    }
  }

  /**
   * STAGE 1: Calculate activity scores from raw features
   * Takes 18 raw sensor features, returns 5 normalized scores
   */
  async calculateScores(rawFeatures: MLRawFeatureData): Promise<ActivityScores | null> {
    try {
      console.log('\n🤖 ═══════════════════════════════════════════════════════');
      console.log('🤖 STAGE 1: CALCULATING ACTIVITY SCORES');
      console.log('🤖 ═══════════════════════════════════════════════════════\n');

      // Extract exactly 18 features in the correct order
      const features18 = this.extractRawFeatures(rawFeatures);

      console.log('📤 Sending to /calculate_scores endpoint...');
      console.log(`   Features: ${features18.length} values`);
      console.log('\n========== STAGE 1 PAYLOAD (JSON) ==========');
      console.log(JSON.stringify({ raw_features: features18 }, null, 2));
      console.log('============================================\n');

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), ML_REQUEST_TIMEOUT_MS);

      let response: Response;
      try {
        response = await fetch(`${ML_API_BASE_URL}/calculate_scores`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            raw_features: features18,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (error: any) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
          throw new Error(
            `Request timeout - ML API took too long to respond (>${Math.round(ML_REQUEST_TIMEOUT_MS / 1000)}s)`
          );
        } else if (error.message?.includes('Network request failed')) {
          const hint = __DEV__
            ? 'Make sure FastAPI is running (Android emulator: http://10.0.2.2:8000, iOS: http://127.0.0.1:8000).'
            : `Check your connection. ML API: ${ML_API_BASE_URL}`;
          throw new Error(`Network connection error — ${hint}`);
        }
        throw error;
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText);
        throw new Error(`API error ${response.status}: ${errorText}`);
      }

      const result = await response.json();

      if (result.status === 'success') {
        const scores: ActivityScores = result.calculated_scores;

        console.log('✅ Activity scores calculated:');
        console.log(`   Leisure: ${scores.leisure_score.toFixed(2)}`);
        console.log(`   Me: ${scores.me_score.toFixed(2)}`);
        console.log(`   Phone: ${scores.phone_score.toFixed(2)}`);
        console.log(`   Sleep: ${scores.sleep_score.toFixed(2)}`);
        console.log(`   Social: ${scores.social_score.toFixed(2)}`);

        // Save scores for later use
        await this.saveActivityScores(rawFeatures.date, scores);

        return scores;
      } else {
        console.error('❌ API returned error:', result);
        return null;
      }
    } catch (error) {
      console.error('❌ Error calculating scores:', error);
      return null;
    }
  }

  /**
   * STAGE 2: Predict next-day scores and PHQ-4 category
   * Requires 4 days of historical data
   */
  async predictNextDay(): Promise<PredictionResult | null> {
    try {
      console.log('\n🤖 ═══════════════════════════════════════════════════════');
      console.log('🤖 STAGE 2: PREDICTING NEXT-DAY MENTAL HEALTH');
      console.log('🤖 ═══════════════════════════════════════════════════════\n');

      // Get last 4 days of data
      const historicalData = await this.getLast4DaysData();

      if (!historicalData || historicalData.length < 4) {
        console.warn('⚠️  Insufficient data: Need 4 days of history, have', historicalData?.length || 0);
        return null;
      }

      // Format data for API
      const formattedData = this.formatHistoricalData(historicalData);

      console.log('📤 Sending to /predict_next_day endpoint...');
      console.log(`   Historical days: ${historicalData.length}`);
      console.log('\n========== STAGE 2 PAYLOAD (JSON) ==========');
      console.log(JSON.stringify({ historical_data: formattedData }, null, 2));
      console.log('============================================\n');

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), ML_REQUEST_TIMEOUT_MS);

      let response: Response;
      try {
        response = await fetch(`${ML_API_BASE_URL}/predict_next_day`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            historical_data: formattedData,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (error: any) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
          throw new Error(
            `Request timeout - ML API took too long to respond (>${Math.round(ML_REQUEST_TIMEOUT_MS / 1000)}s)`
          );
        } else if (error.message?.includes('Network request failed')) {
          const hint = __DEV__
            ? 'Make sure FastAPI is running (Android emulator: http://10.0.2.2:8000, iOS: http://127.0.0.1:8000).'
            : `Check your connection. ML API: ${ML_API_BASE_URL}`;
          throw new Error(`Network connection error — ${hint}`);
        }
        throw error;
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText);
        throw new Error(`API error ${response.status}: ${errorText}`);
      }

      const result = await response.json();

      if (result.status === 'success') {
        const prediction: PredictionResult = {
          predicted_scores: result.predicted_scores,
          predicted_phq4_category: result.predicted_phq4_category,
        };

        console.log('✅ Prediction complete:');
        console.log(`   Leisure: ${prediction.predicted_scores.leisure_score.toFixed(2)}`);
        console.log(`   Me: ${prediction.predicted_scores.me_score.toFixed(2)}`);
        console.log(`   Phone: ${prediction.predicted_scores.phone_score.toFixed(2)}`);
        console.log(`   Sleep: ${prediction.predicted_scores.sleep_score.toFixed(2)}`);
        console.log(`   Social: ${prediction.predicted_scores.social_score.toFixed(2)}`);
        console.log(`   PHQ-4 Category: ${prediction.predicted_phq4_category}`);

        // Save prediction
        await this.savePrediction(prediction);

        return prediction;
      } else {
        console.error('❌ API returned error:', result);
        return null;
      }
    } catch (error) {
      console.error('❌ Error predicting next day:', error);
      return null;
    }
  }

  /**
   * Get current PHQ-4 assessment from user
   */
  async getCurrentPHQ4(): Promise<number> {
    try {
      // Try to get from latest stress assessment
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user.stressAssessment?.score) {
          // Convert stress score to PHQ-4 category (0-4)
          const score = user.stressAssessment.score;
          if (score <= 2) return 0;
          if (score <= 5) return 1;
          if (score <= 8) return 2;
          if (score <= 11) return 3;
          return 4;
        }
      }

      // Default to category 2 (moderate)
      return 2;
    } catch (error) {
      console.error('Error getting PHQ-4:', error);
      return 2;
    }
  }

  /**
   * Run complete prediction pipeline
   * 1. Collect today's data
   * 2. Calculate scores (Stage 1)
   * 3. Predict tomorrow (Stage 2)
   */
  async runCompletePipeline(): Promise<{
    todayScores: ActivityScores | null;
    tomorrowPrediction: PredictionResult | null;
  }> {
    console.log('\n🚀 ═══════════════════════════════════════════════════════');
    console.log('🚀 RUNNING COMPLETE ML PREDICTION PIPELINE');
    console.log('🚀 ═══════════════════════════════════════════════════════\n');

    try {
      // 1. Collect today's features
      console.log('📊 Step 1: Collecting today\'s data...');
      const today = this.formatDate(new Date());
      const rawFeatures = await UnifiedMLDataCollector.collectFeaturesForDate(today);

      // 2. Calculate scores (Stage 1)
      console.log('\n📊 Step 2: Calculating activity scores...');
      const todayScores = await this.calculateScores(rawFeatures);

      // 3. Predict tomorrow (Stage 2)
      console.log('\n📊 Step 3: Predicting tomorrow\'s mental health...');
      const tomorrowPrediction = await this.predictNextDay();

      console.log('\n✅ Pipeline complete!\n');

      return {
        todayScores,
        tomorrowPrediction,
      };
    } catch (error) {
      console.error('❌ Pipeline failed:', error);
      return {
        todayScores: null,
        tomorrowPrediction: null,
      };
    }
  }

  // ==================== PRIVATE METHODS ====================

  /**
   * Extract exactly 18 raw features in the correct order for Stage 1 API
   *
   * CRITICAL: Location unlock ratios measure phone usage intensity at each location
   * Formula: unlocks_at_location / total_time_at_location
   * This gives unlocks per minute at that location type
   */
  private extractRawFeatures(raw: MLRawFeatureData): number[] {
    return [
      raw.act_on_bike_ep_0,
      raw.act_on_foot_ep_0,
      raw.act_running_ep_0,
      raw.act_still_ep_0,
      raw.act_walking_ep_0,
      raw.call_rate_ratio,
      raw.loc_home_dur,
      raw.loc_leisure_dur,
      raw.loc_social_dur,
      raw.loc_study_dur,
      raw.loc_workout_dur,
      // Location unlock ratios: unlocks / location duration (not screen time duration)
      // Measures phone usage intensity at each location type
      this.computeRatio(raw.loc_home_unlock_num, raw.loc_home_dur),
      this.computeRatio(raw.loc_social_unlock_num, raw.loc_social_dur),
      this.computeRatio(raw.loc_study_unlock_num, raw.loc_study_dur),
      raw.sleep_duration,
      raw.sleep_range,
      // Global unlock ratio: unlocks / total screen time
      this.computeRatio(raw.unlock_num_ep_0, raw.unlock_duration_ep_0),
      raw.sleep_heathkit_dur,
    ];
  }

  /**
   * Get last 4 days of data with scores
   */
  private async getLast4DaysData(): Promise<HistoricalDataPoint[] | null> {
    try {
      const dataPoints: HistoricalDataPoint[] = [];

      // Get last 4 days
      for (let i = 1; i <= 4; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = this.formatDate(date);

        // Get raw features
        const rawFeatures = await UnifiedMLDataCollector.getFeatures(dateStr);
        if (!rawFeatures) {
          console.warn(`⚠️  Missing data for ${dateStr}`);
          return null;
        }

        // Get or calculate scores
        let scores = await this.getActivityScores(dateStr);
        if (!scores) {
          console.log(`   Calculating scores for ${dateStr}...`);
          scores = await this.calculateScores(rawFeatures);
          if (!scores) {
            console.warn(`⚠️  Could not calculate scores for ${dateStr}`);
            return null;
          }
        }

        // Get PHQ-4 (from user assessment or default)
        const phq4 = await this.getCurrentPHQ4();

        dataPoints.push({
          date: dateStr,
          leisure: scores.leisure_score,
          me: scores.me_score,
          phone: scores.phone_score,
          sleep: scores.sleep_score,
          social: scores.social_score,
          phq4,
        });
      }

      // Reverse to get chronological order (oldest to newest)
      return dataPoints.reverse();
    } catch (error) {
      console.error('Error getting historical data:', error);
      return null;
    }
  }

  /**
   * Format historical data for Stage 2 API
   * Format: [leisure, me, phone, sleep, social, phq4] repeated for 4 days
   */
  private formatHistoricalData(dataPoints: HistoricalDataPoint[]): number[] {
    const formatted: number[] = [];

    for (const point of dataPoints) {
      formatted.push(
        point.leisure,
        point.me,
        point.phone,
        point.sleep,
        point.social,
        point.phq4
      );
    }

    return formatted;
  }

  /**
   * Save activity scores to storage
   */
  private async saveActivityScores(date: string, scores: ActivityScores): Promise<void> {
    try {
      const key = `activity_scores_${this.userId}_${date}`;
      await AsyncStorage.setItem(key, JSON.stringify(scores));
    } catch (error) {
      console.error('Error saving activity scores:', error);
    }
  }

  /**
   * Get activity scores from storage
   */
  private async getActivityScores(date: string): Promise<ActivityScores | null> {
    try {
      const key = `activity_scores_${this.userId}_${date}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting activity scores:', error);
      return null;
    }
  }

  /**
   * Save prediction to storage
   */
  private async savePrediction(prediction: PredictionResult): Promise<void> {
    try {
      const today = this.formatDate(new Date());
      const key = `ml_prediction_${this.userId}_${today}`;
      await AsyncStorage.setItem(key, JSON.stringify({
        ...prediction,
        timestamp: Date.now(),
        predictionDate: today,
      }));

      // Also write to SQLite so DataContextBuilder can read it
      if (this.userId) {
        const categoryLabels = ['minimal', 'mild', 'moderate', 'severe'];
        const categoryLabel = categoryLabels[prediction.predicted_phq4_category] ?? 'unknown';
        const featureVector = Object.values(prediction.predicted_scores);
        await UnifiedDatabaseService.savePrediction(
          this.userId,
          today,
          prediction.predicted_phq4_category,
          categoryLabel,
          prediction.confidence ?? 0,
          featureVector,
          prediction.predicted_scores
        );
      }

      console.log('💾 Prediction saved to storage and SQLite');
    } catch (error) {
      console.error('Error saving prediction:', error);
    }
  }

  /**
   * Get latest prediction
   */
  async getLatestPrediction(): Promise<PredictionResult | null> {
    try {
      const today = this.formatDate(new Date());
      const key = `ml_prediction_${this.userId}_${today}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting prediction:', error);
      return null;
    }
  }

  /**
   * Get saved activity scores for a specific date
   * Used by dashboard to load score history across multiple days
   */
  async getScoresForDate(date: string): Promise<ActivityScores | null> {
    try {
      const key = `activity_scores_${this.userId}_${date}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting scores for date:', error);
      return null;
    }
  }

  /**
   * Get all saved predictions (scans last 30 days)
   * Used by dashboard to display prediction history timeline
   */
  async getAllSavedPredictions(): Promise<Array<{
    date: string;
    prediction: PredictionResult;
    timestamp: number;
  }>> {
    try {
      const results: Array<{ date: string; prediction: PredictionResult; timestamp: number }> = [];
      // Scan back 30 days for any saved predictions
      for (let i = 0; i < 30; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = this.formatDate(d);
        const key = `ml_prediction_${this.userId}_${dateStr}`;
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          results.push({
            date: dateStr,
            prediction: {
              predicted_scores: parsed.predicted_scores,
              predicted_phq4_category: parsed.predicted_phq4_category,
              confidence: parsed.confidence,
            },
            timestamp: parsed.timestamp || 0,
          });
        }
      }
      return results.reverse(); // Chronological order (oldest first)
    } catch (error) {
      console.error('Error getting all predictions:', error);
      return [];
    }
  }

  /**
   * Get userId (for external access)
   */
  getUserId(): string | null {
    return this.userId;
  }

  /**
   * Compute ratio safely
   */
  private computeRatio(numerator: number, denominator: number): number {
    if (denominator === 0 || !isFinite(denominator)) return 0;
    const ratio = numerator / denominator;
    return isFinite(ratio) ? Math.round(ratio * 1000) / 1000 : 0;
  }

  /**
   * Format date to YYYYMMDD
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  /**
   * Runtime overrides are not supported. Update the shared environment config instead.
   */
  setAPIUrl(url: string): void {
    console.log(`🔧 Ignoring runtime ML API URL override: ${url}`);
    console.log(`   The app uses the shared hosted ML API: ${ML_API_BASE_URL}`);
  }
}

export default MLPredictionService.getInstance();
export { MLPredictionService };
