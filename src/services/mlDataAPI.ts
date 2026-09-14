/**
 * ML DATA API ENDPOINTS
 * Submit collected ML feature data to backend
 *
 * Design notes:
 * - We attach the bearer token from Keychain at request time so background sync can work without
 *   threading auth state through every call site.
 * - The backend treats (user, day) as the unique key and upserts, which makes uploads naturally idempotent.
 * - The mobile app historically used multiple endpoint shapes; the backend keeps compatibility routes.
 *
 * Simple mental model:
 * - App collects → stores locally
 * - Sync service calls these endpoints when online
 * - Backend saves "one row per day" per user
 */

import axios from 'axios';
import * as Keychain from 'react-native-keychain';
import config from '../config/environment';
import { MLRawFeatureData } from './UnifiedMLDataCollector';

function normalizeYYYYMMDD(input: unknown): string | null {
  // Accept a few messy inputs (e.g. "2026-05-08") and turn them into "20260508".
  if (input == null) return null;
  const raw = String(input).trim();
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (/^\d{8}$/.test(digitsOnly)) return digitsOnly;
  return null;
}

function withNormalizedDay(feature: MLRawFeatureData): MLRawFeatureData & { day: string; date: string } {
  // We always send a normalized day string so:
  // - the backend can validate quickly
  // - upsert-by-day works reliably
  const normalized = normalizeYYYYMMDD((feature as any)?.day ?? feature.date);
  if (!normalized) {
    const got = (feature as any)?.day ?? feature.date;
    throw new Error(`Invalid ML feature day/date: ${String(got)}`);
  }
  // Backend accepts either day or date; we send both for maximum compatibility across deployments.
  return {
    ...(feature as any),
    day: normalized,
    date: normalized,
  };
}

// Create axios instance
const mlApi = axios.create({
  baseURL: config.API_BASE_URL,
  timeout: 30000, // 30 seconds for data upload
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
mlApi.interceptors.request.use(
  async (requestConfig) => {
    console.log('🌐 ML API Request:',requestConfig.method?.toUpperCase(), requestConfig.url);

    try {
      const credentials = await Keychain.getGenericPassword();
      if (credentials && credentials.password) {
        // Token is stored as the "password" field in Keychain for simplicity across RN platforms.
        requestConfig.headers.Authorization = `Bearer ${credentials.password}`;
        console.log('   🔐 Auth token attached');
      } else {
        // This can happen on app cold start before AuthContext restores token,
        // or if the user is logged out. The request will likely fail with 401.
      }
    } catch (error: any) {
      console.warn('   ⚠️  No auth token:', error?.message);
    }

    return requestConfig;
  },
  (error) => {
    console.error('❌ ML API Request error:', error?.message);
    return Promise.reject(error);
  }
);

// Response interceptor
mlApi.interceptors.response.use(
  (response) => {
    console.log('✅ ML API Response:', response.status, response.config.url);
    return response;
  },
  async (error) => {
    console.error('❌ ML API Error:', error.config?.url, '-', error.message);
    if (error.response?.status) {
      console.error('   Status:', error.response.status, error.response?.data?.message || '');
    }

    if (error.response?.status === 401) {
      /**
       * Intentionally do NOT clear Keychain / session here.
       * Background uploads can race app startup (token not restored yet) or hit transient auth issues.
       * Session invalidation is centralized in AuthContext (interactive flows) to avoid surprise logouts.
       *
       * In other words: a background sync failure should not log the user out.
       */
      console.warn(
        '   🔐 ML data API returned 401 — sync will fail until a valid token is present. Not clearing credentials.'
      );
    }

    return Promise.reject(error);
  }
);

/**
 * ML Data API
 */
export const mlDataAPI = {
  /**
   * Submit daily ML feature data
   */
  submitDailyFeatures: async (featureData: MLRawFeatureData) => {
    const normalizedFeature = withNormalizedDay(featureData);
    console.log('\n📤 ═══════════════════════════════════════════════════════');
    console.log('📤 SUBMITTING ML FEATURES TO BACKEND');
    console.log('📤 ═══════════════════════════════════════════════════════');
    console.log(`   📅 Date: ${normalizedFeature.date}`);
    console.log(`   👤 User: ${normalizedFeature.userId}`);
    console.log(`   📊 Quality: ${(normalizedFeature.collection_quality * 100).toFixed(1)}%`);
    console.log(`   🏃 Activity: ${normalizedFeature.act_walking_ep_0 + normalizedFeature.act_running_ep_0} min`);
    console.log(`   😴 Sleep: ${(normalizedFeature.sleep_duration / 60).toFixed(1)} hours`);
    console.log(`   📱 Phone: ${normalizedFeature.unlock_num_ep_0} unlocks, ${normalizedFeature.unlock_duration_ep_0} min`);

    try {
      // Prefer canonical backend route. Compatibility routes exist, but deployments should keep /submit stable.
      const response = await mlApi.post('/ml-data/submit', normalizedFeature);

      console.log(`✅ ML features submitted successfully!`);
      console.log(`   Server Response: ${response.data.message || 'OK'}`);
      console.log('📤 ═══════════════════════════════════════════════════════\n');

      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to submit ML features!');
      console.error(`   Error: ${error.message}`);
      console.log('📤 ═══════════════════════════════════════════════════════\n');
      throw error;
    }
  },

  /**
   * Submit batch of ML feature data (multiple days)
   */
  submitBatchFeatures: async (featuresArray: MLRawFeatureData[]) => {
    const normalizedBatch = featuresArray.map(withNormalizedDay);
    console.log('\n📤 ═══════════════════════════════════════════════════════');
    console.log('📤 SUBMITTING BATCH ML FEATURES TO BACKEND');
    console.log('📤 ═══════════════════════════════════════════════════════');
    console.log(`   📦 Batch size: ${normalizedBatch.length} days`);
    console.log(`   📅 Date range: ${normalizedBatch[0]?.date} to ${normalizedBatch[normalizedBatch.length - 1]?.date}`);

    try {
      // Prefer canonical backend route. Compatibility routes exist for older clients.
      const response = await mlApi.post('/ml-data/submit-batch', { features: normalizedBatch });

      console.log(`✅ Batch ML features submitted successfully!`);
      console.log(`   Server Response: ${response.data.message || 'OK'}`);
      console.log(`   Processed: ${response.data.processed || featuresArray.length} records`);
      console.log('📤 ═══════════════════════════════════════════════════════\n');

      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to submit batch ML features!');
      console.error(`   Error: ${error.message}`);
      console.log('📤 ═══════════════════════════════════════════════════════\n');
      throw error;
    }
  },

  /**
   * Get ML feature data from backend for a specific date
   */
  getFeatures: async (date: string) => {
    try {
      const response = await mlApi.get(`/ml-data/features/${date}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to get ML features:', error.message);
      throw error;
    }
  },

  /**
   * Get ML feature data for a date range
   */
  getFeaturesRange: async (startDate: string, endDate: string) => {
    try {
      const response = await mlApi.get('/ml-data/features/range', {
        params: { startDate, endDate }
      });
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to get ML features range:', error.message);
      throw error;
    }
  },

  /**
   * Get ML data collection statistics
   */
  getStats: async () => {
    try {
      const response = await mlApi.get('/ml-data/stats');
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to get ML stats:', error.message);
      throw error;
    }
  },

  /**
   * Get ML predictions/insights from backend
   */
  getPredictions: async (date?: string) => {
    try {
      const params = date ? { date } : {};
      const response = await mlApi.get('/ml-data/predictions', { params });
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to get ML predictions:', error.message);
      throw error;
    }
  },

  /**
   * Delete ML feature data for a specific date (for testing/debugging)
   */
  deleteFeatures: async (date: string) => {
    try {
      const response = await mlApi.delete(`/ml-data/features/${date}`);
      return response.data;
    } catch (error: any) {
      console.error('❌ Failed to delete ML features:', error.message);
      throw error;
    }
  },

  /**
   * Health check for ML API
   */
  healthCheck: async () => {
    try {
      const response = await mlApi.get('/ml-data/health');
      return response.data;
    } catch (error: any) {
      console.error('❌ ML API health check failed:', error.message);
      throw error;
    }
  },
};

export default mlDataAPI;
