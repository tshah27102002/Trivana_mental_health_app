jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 34 },
  AppState: { currentState: 'active', addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
  PermissionsAndroid: {
    PERMISSIONS: { POST_NOTIFICATIONS: 'android.permission.POST_NOTIFICATIONS' },
    RESULTS: { GRANTED: 'granted' },
    request: jest.fn(async () => 'granted'),
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => {
  let store = new Map();
  return {
    __reset: () => { store = new Map(); },
    setItem: jest.fn(async (k, v) => { store.set(k, String(v)); }),
    getItem: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    removeItem: jest.fn(async (k) => { store.delete(k); }),
  };
});

jest.mock('react-native-background-fetch', () => ({
  configure: jest.fn(async () => 2),
  finish: jest.fn(),
  stop: jest.fn(),
  registerHeadlessTask: jest.fn(),
  NETWORK_TYPE_NONE: 0,
}));

jest.mock('react-native-background-actions', () => ({
  start: jest.fn(async () => undefined),
  stop: jest.fn(async () => undefined),
  isRunning: jest.fn(() => false),
  updateNotification: jest.fn(async () => undefined),
}));

jest.mock('react-native-call-log', () => ({}));

jest.mock('../src/services/UnifiedDatabaseService', () => ({
  __esModule: true,
  default: {
    initialize: jest.fn(async () => undefined),
    saveActivityEntry: jest.fn(async () => undefined),
    savePhoneUsage: jest.fn(async () => undefined),
    saveHealthData: jest.fn(async () => undefined),
  },
}));

jest.mock('../src/services/ImprovedLocationService', () => ({
  __esModule: true,
  default: {
    initialize: jest.fn(async () => undefined),
    captureNow: jest.fn(() => undefined),
  },
}));

jest.mock('../src/services/ImprovedActivityService', () => ({
  __esModule: true,
  default: {
    getCurrentActivity: jest.fn(async () => ({ activity: 'walking', confidence: 0.8 })),
  },
}));

jest.mock('../src/services/ImprovedUnlockTracker', () => ({
  __esModule: true,
  default: {
    initialize: jest.fn(async () => undefined),
    getUnlockData: jest.fn(async () => ({ date: '20260101', unlockCount: 1, totalScreenTimeMs: 60000 })),
  },
}));

jest.mock('../src/services/ContinuousTrackingService', () => ({
  __esModule: true,
  default: {
    start: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
  },
}));

jest.mock('../src/services/HealthDataAggregator', () => ({
  __esModule: true,
  default: {
    initialize: jest.fn(async () => undefined),
    collectForDate: jest.fn(async () => ({ date: '20260101', steps: 1000, source: 'mock' })),
  },
}));

jest.mock('../src/services/AndroidHealthConnectService', () => ({
  __esModule: true,
  default: { initialize: jest.fn(async () => undefined) },
}));

jest.mock('../src/services/MLDataSyncService', () => ({
  __esModule: true,
  default: { initialize: jest.fn(async () => undefined) },
}));

jest.mock('../src/services/BackgroundCollectionStatus', () => ({
  __esModule: true,
  default: { appendRun: jest.fn(async () => undefined) },
}));

const AsyncStorage = require('@react-native-async-storage/async-storage');
const BackgroundCollectionStatus = require('../src/services/BackgroundCollectionStatus').default;
const Orchestrator = require('../src/services/ImprovedBackgroundCollectionService').default;

describe('ImprovedBackgroundCollectionService (orchestrator)', () => {
  beforeEach(() => {
    AsyncStorage.__reset();
    jest.clearAllMocks();
  });

  test('ensureReady restores userId from schedule key when missing', async () => {
    await AsyncStorage.setItem(
      'bg_collection_schedule_v2',
      JSON.stringify({ isRunning: true, userId: 'u1', lastCollectionTimestamp: null, lastCatchUpTimestamp: null, collectionCount: 0 })
    );

    Orchestrator.userId = null;
    await Orchestrator.ensureReady('headless_task');

    expect(Orchestrator.userId).toBe('u1');
  });

  test('collectSnapshot appends a run entry to status log', async () => {
    Orchestrator.userId = 'u1';
    await Orchestrator.collectSnapshot('manual');

    expect(BackgroundCollectionStatus.appendRun).toHaveBeenCalledTimes(1);
    const entry = BackgroundCollectionStatus.appendRun.mock.calls[0][0];
    expect(entry.trigger).toBe('manual');
    expect(entry.sources).toEqual(
      expect.objectContaining({
        activity: expect.any(String),
        phone_usage: expect.any(String),
        location: expect.any(String),
      })
    );
  });
});

