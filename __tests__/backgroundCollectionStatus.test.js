jest.mock('@react-native-async-storage/async-storage', () => {
  let store = new Map();
  return {
    __reset: () => { store = new Map(); },
    setItem: jest.fn(async (k, v) => { store.set(k, String(v)); }),
    getItem: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    removeItem: jest.fn(async (k) => { store.delete(k); }),
  };
});

const AsyncStorage = require('@react-native-async-storage/async-storage');
const BackgroundCollectionStatus = require('../src/services/BackgroundCollectionStatus').default;

function makeEntry(ts, overrides = {}) {
  return {
    timestamp: ts,
    durationMs: 123,
    trigger: 'manual',
    sources: { activity: 'ok', phone_usage: 'ok', location: 'ok' },
    successCount: 3,
    totalSources: 3,
    ...overrides,
  };
}

describe('BackgroundCollectionStatus', () => {
  beforeEach(async () => {
    AsyncStorage.__reset();
    jest.clearAllMocks();
  });

  test('appendRun caps at 50 entries and keeps newest first', async () => {
    for (let i = 0; i < 60; i++) {
      // increasing timestamps, appended in order
      await BackgroundCollectionStatus.appendRun(makeEntry(1000 + i));
    }

    const log = await BackgroundCollectionStatus.getRunLog();
    expect(log).toHaveLength(50);
    expect(log[0].timestamp).toBe(1059);
    expect(log[49].timestamp).toBe(1010);
  });

  test('getHealth returns unknown with no runs', async () => {
    const health = await BackgroundCollectionStatus.getHealth();
    expect(health.state).toBe('unknown');
    expect(health.minutesSinceLastRun).toBeNull();
    expect(health.consecutiveFailures).toBe(0);
  });

  test('getHealth returns degraded when last run has 0 successes', async () => {
    await BackgroundCollectionStatus.appendRun(
      makeEntry(Date.now(), { successCount: 0, sources: { activity: 'error', phone_usage: 'error', location: 'error' } })
    );
    const health = await BackgroundCollectionStatus.getHealth();
    expect(health.state).toBe('degraded');
    expect(health.minutesSinceLastRun).toBeGreaterThanOrEqual(0);
    expect(health.consecutiveFailures).toBe(1);
  });
});

