import { Platform } from 'react-native';

interface EnvironmentConfig {
  API_BASE_URL: string;
  ML_API_BASE_URL: string;
  APP_NAME: string;
  VERSION: string;
  IS_DEVELOPMENT: boolean;
  getSmartAPIUrl: () => Promise<string>;
}

function normalizeOrigin(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

// Single source of truth — Vercel for production; local Node API is opt-in during dev only
const PRODUCTION_API_URL = 'https://backend-alpha-sand-68.vercel.app/api';

// Android emulator → host machine (only when USE_LOCAL_NODE_API_IN_DEV is true)
const LOCAL_API_URL = 'http://10.0.2.2:5005/api';

/**
 * Set to `true` only when you run the backend locally on port 5005 and want the app to use that DB.
 * When `false` (default), debug/emulator builds use the same Vercel API as release — your real account and server-side data stay in sync.
 */
const USE_LOCAL_NODE_API_IN_DEV = false;

const useLocalNodeApi = (): boolean => __DEV__ && USE_LOCAL_NODE_API_IN_DEV;

/**
 * FastAPI ML service — public https origin (no trailing slash).
 * Vercel serverless cannot fit this stack (~1GB deps vs ~500MB limit). Use Docker on Render/Railway/Fly.io (see api/README.md).
 */
const PRODUCTION_ML_API_URL = normalizeOrigin('https://mentalhealth-app-ml-api.onrender.com');

const getSmartAPIUrl = async (): Promise<string> => {
  if (useLocalNodeApi()) {
    console.log('🔧 Using local Node backend (dev opt-in):', LOCAL_API_URL);
    return LOCAL_API_URL;
  }
  console.log('🌐 Using deployed backend:', PRODUCTION_API_URL);
  return PRODUCTION_API_URL;
};

/** Base URL for FastAPI (local uvicorn in dev, hosted Vercel in release builds). */
export function getMlApiBaseUrl(): string {
  // Use the hosted Render API instead of requiring a local server
  return PRODUCTION_ML_API_URL;
}

export function getMlApiHealthTimeoutMs(): number {
  return __DEV__ ? 8000 : 25000;
}

export function getMlApiRequestTimeoutMs(): number {
  return __DEV__ ? 30000 : 60000;
}

const config: EnvironmentConfig = {
  API_BASE_URL: useLocalNodeApi() ? LOCAL_API_URL : PRODUCTION_API_URL,
  ML_API_BASE_URL: PRODUCTION_ML_API_URL,
  APP_NAME: 'Trivana',
  VERSION: '1.0.0',
  IS_DEVELOPMENT: __DEV__,
  getSmartAPIUrl,
};

if (__DEV__) {
  console.log('📋 Environment config initialized:');
  console.log('  - Platform:', Platform.OS);
  console.log('  - Node API URL:', config.API_BASE_URL);
  console.log('  - ML API URL:', getMlApiBaseUrl());
  console.log('  - App name:', config.APP_NAME);
}

export default config;
