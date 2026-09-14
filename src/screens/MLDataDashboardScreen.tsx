/**
 * ML DATA DASHBOARD SCREEN — v2 (Fixed + Enhanced UI)
 *
 * FIXES:
 *  - Properly initializes UnifiedMLDataCollector before use
 *  - Properly initializes MLPredictionService before use
 *  - Handles offline API gracefully (collects data without API)
 *  - Clear error messages with actionable instructions
 *
 * FEATURES:
 *  - API Status Banner
 *  - Today's Activity Scores (Stage 1 PKL output)
 *  - Tomorrow's PHQ-4 Forecast (Stage 2 XGBoost) with guidance
 *  - Score Trends Chart (SVG multi-day)
 *  - Prediction History Timeline
 *  - Raw Feature Table + Feature Breakdown
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../contexts';
import { getMlApiBaseUrl } from '../config/environment';
import UnifiedMLDataCollector, { MLRawFeatureData } from '../services/UnifiedMLDataCollector';
import MLPredictionService, { ActivityScores, PredictionResult } from '../services/MLPredictionService';
import ImprovedBackgroundCollectionService from '../services/ImprovedBackgroundCollectionService';
import BackgroundCollectionStatus, { SnapshotRunEntry } from '../services/BackgroundCollectionStatus';
import ImprovedLocationService from '../services/ImprovedLocationService';
import ScoreTrendChart, { ScoreDataPoint } from '../components/ScoreTrendChart';
import CollectionHealthCard from '../components/ml/CollectionHealthCard';
import SetupChecklist from '../components/ml/SetupChecklist';
import SnapshotLogDrawer from '../components/ml/SnapshotLogDrawer';
import DataQualityCard from '../components/ml/DataQualityCard';
import SyncStatusCard from '../components/ml/SyncStatusCard';

// ─── Types ────────────────────────────────────────────────────────────────────

type APIStatus = 'checking' | 'online' | 'offline';

interface SavedPredictionEntry {
  date: string;
  prediction: PredictionResult;
  timestamp: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PHQ4_NAMES = ['Normal', 'Mild', 'Moderate', 'Severe'];
const PHQ4_COLORS = ['#10B981', '#F59E0B', '#F97316', '#EF4444'];
const PHQ4_ICONS = ['checkmark-circle', 'alert-circle', 'warning', 'close-circle'];
const PHQ4_GUIDANCE = [
  'Your mental health indicators look great! Keep up your healthy habits and routines.',
  'Mild stress signs detected. Try scheduling a relaxing activity or some "me time" tomorrow.',
  'Moderate anxiety/depression indicators. Consider journaling, mindfulness, or talking to someone you trust.',
  'High stress indicators. Please consider speaking with a mental health professional or counselor.',
];

const SCORE_CONFIG = [
  { key: 'leisure_score', label: 'Leisure', icon: 'bicycle', color: '#8B5CF6' },
  { key: 'me_score', label: 'Me Time', icon: 'person', color: '#EC4899' },
  { key: 'phone_score', label: 'Phone', icon: 'phone-portrait', color: '#F59E0B' },
  { key: 'sleep_score', label: 'Sleep', icon: 'moon', color: '#3B82F6' },
  { key: 'social_score', label: 'Social', icon: 'people', color: '#10B981' },
] as const;

// ─── Main Screen ──────────────────────────────────────────────────────────────

const MLDataDashboardScreen: React.FC = () => {
  const { user } = useAuth();

  // Initialization tracking
  const isMLInitialized = useRef(false);

  // Raw data
  const [collectedData, setCollectedData] = useState<MLRawFeatureData[]>([]);
  const [currentDayData, setCurrentDayData] = useState<MLRawFeatureData | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showRawData, setShowRawData] = useState(false);

  // ML outputs
  const [todayScores, setTodayScores] = useState<ActivityScores | null>(null);
  const [tomorrowPrediction, setTomorrowPrediction] = useState<PredictionResult | null>(null);
  const [scoreHistory, setScoreHistory] = useState<ScoreDataPoint[]>([]);
  const [predictionHistory, setPredictionHistory] = useState<SavedPredictionEntry[]>([]);

  // API + system
  const [apiStatus, setApiStatus] = useState<APIStatus>('checking');
  const [systemStatus, setSystemStatus] = useState({
    totalDays: 0,
    lastCollectionDate: null as string | null,
    isCollecting: false,
    collectionCount: 0,
  });
  const [collectionHealth, setCollectionHealth] = useState<{
    state: 'ok' | 'stale' | 'degraded' | 'unknown';
    minutesSinceLastRun: number | null;
    consecutiveFailures: number;
  } | null>(null);
  const [lastRun, setLastRun] = useState<SnapshotRunEntry | null>(null);
  const [logDrawerOpen, setLogDrawerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isCollectingNow, setIsCollectingNow] = useState(false);
  const [isPredicting, setIsPredicting] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  // ─── ML Services Initialization ────────────────────────────────────────────

  /**
   * Initialize dashboard-specific ML services.
   *
   * Background collection is started by `DataCollectionContext.initialize()`
   * (single canonical entrypoint). Here we only:
   *  - prepare UnifiedMLDataCollector (keyed by userId for AsyncStorage)
   *  - prepare MLPredictionService (keyed by userId)
   *  - call `ensureReady()` so a fresh dashboard mount nudges the orchestrator
   *    to re-attach if it was killed by the OS.
   */
  const initializeMLServices = useCallback(async (): Promise<boolean> => {
    if (!user?.id) return false;
    if (isMLInitialized.current) return true;

    try {
      console.log('[MLDashboard] Initializing ML services for user:', user.id);

      await UnifiedMLDataCollector.initialize(user.id);

      MLPredictionService.initialize(user.id);

      // Start the background collection orchestrator for this dashboard.
      // This ensures Auto-Collect isn't left "inactive"/"service stopped"
      // when the user lands directly on the ML screen.
      await ImprovedBackgroundCollectionService.start(user.id);

      isMLInitialized.current = true;
      setInitError(null);
      console.log('[MLDashboard] ML services ready');
      return true;
    } catch (error: any) {
      const msg = error?.message || 'Failed to initialize ML services';
      console.error('[MLDashboard] Init error:', msg);
      setInitError(msg);
      return false;
    }
  }, [user]);

  // ─── Data Loading ──────────────────────────────────────────────────────────

  const checkAPIStatus = useCallback(async () => {
    setApiStatus('checking');
    const health = await MLPredictionService.checkAPIHealth({ retryOnTimeout: true });
    setApiStatus(health.available ? 'online' : 'offline');
  }, []);

  const checkHostedAPIAvailability = useCallback(async (retryOnTimeout = false) => {
    setApiStatus('checking');
    const health = retryOnTimeout
      ? await MLPredictionService.checkAPIHealth({ retryOnTimeout: true })
      : await MLPredictionService.checkAPIHealth();
    setApiStatus(health.available ? 'online' : 'offline');
    return health;
  }, []);

  const getHostedAPIAlertMessage = (health: { message: string; retriedAfterTimeout?: boolean }) => {
    const retryNote = health.retriedAfterTimeout
      ? '\n\nThe app already retried once automatically while the hosted service was waking up.'
      : '';
    return `${health.message}${retryNote}\n\nHosted service:\n${getMlApiBaseUrl()}`;
  };

  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  };

  const loadScoreHistory = useCallback(async (data: MLRawFeatureData[]) => {
    const history: ScoreDataPoint[] = [];
    for (const d of data) {
      const scores = await MLPredictionService.getScoresForDate(d.date);
      if (scores) {
        history.push({ date: d.date, ...scores });
      }
    }
    setScoreHistory(history);
  }, []);

  const loadPredictionHistory = useCallback(async () => {
    const all = await MLPredictionService.getAllSavedPredictions();
    setPredictionHistory(all);
  }, []);

  const loadAllData = useCallback(async () => {
    // Initialize if not done yet
    const ready = await initializeMLServices();
    if (!ready) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);

      // --- Seamlessly pad history with Kaggle test data if empty ---
      await MLPredictionService.ensureKaggleHistory();

      // --- Raw collected data ---
      const allData = await UnifiedMLDataCollector.getAllCollectedData();
      setCollectedData(allData);

      // Today's raw snapshot
      const today = formatDate(new Date());
      const todayData = allData.find(d => d.date === today) || null;
      setCurrentDayData(todayData);
      if (todayData && !selectedDate) {
        setSelectedDate(today);
      }

      // --- Today's calculated scores ---
      const scores = await MLPredictionService.getScoresForDate(today);
      setTodayScores(scores);

      // --- Latest prediction ---
      const pred = await MLPredictionService.getLatestPrediction();
      setTomorrowPrediction(pred);

      // --- Historical data ---
      await loadScoreHistory(allData);
      await loadPredictionHistory();

      // --- Background collection status + run log ---
      try {
        const [bgStatus, health, latest] = await Promise.all([
          ImprovedBackgroundCollectionService.getScheduleStatus(),
          BackgroundCollectionStatus.getHealth(),
          BackgroundCollectionStatus.getLatestRun(),
        ]);
        setSystemStatus({
          totalDays: allData.length,
          lastCollectionDate: bgStatus.lastCollectionTimestamp
            ? formatDate(new Date(bgStatus.lastCollectionTimestamp))
            : null,
          isCollecting: bgStatus.isRunning,
          collectionCount: bgStatus.collectionCount || 0,
        });
        setCollectionHealth(health);
        setLastRun(latest);
      } catch {
        setSystemStatus(s => ({ ...s, totalDays: allData.length }));
      }

    } catch (error: any) {
      console.error('[MLDashboard] loadAllData error:', error);
      Alert.alert('Load Error', error?.message || 'Failed to load ML data.');
    } finally {
      setIsLoading(false);
    }
  }, [initializeMLServices, loadScoreHistory, loadPredictionHistory, selectedDate]);

  useEffect(() => {
    if (user?.id) {
      checkAPIStatus();
      loadAllData();
    }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Actions ───────────────────────────────────────────────────────────────

  const handleCollectData = async () => {
    const ready = await initializeMLServices();
    if (!ready) {
      Alert.alert('Error', 'ML services not initialized. Try again.');
      return;
    }

    try {
      setIsLoading(true);
      const today = formatDate(new Date());
      console.log('[MLDashboard] Collecting features for:', today);
      const features = await UnifiedMLDataCollector.collectFeaturesForDate(today);
      console.log('[MLDashboard] Features collected, quality:', features.collection_quality);

      await loadAllData();
      Alert.alert(
        '✅ Data Collected',
        `Today's sensor data collected!\nQuality: ${(features.collection_quality * 100).toFixed(0)}%\n\nNote: If values show 0.0, grant all permissions and use the app for a full day first.`,
      );
    } catch (error: any) {
      console.error('[MLDashboard] Collection error:', error);
      Alert.alert('Collection Error', error?.message || 'Failed to collect data');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Manual snapshot — runs the same code path as the foreground service
   * loop. Useful for the user to verify everything works without waiting
   * 15 minutes for the next scheduled run.
   */
  const handleCollectNow = async () => {
    const ready = await initializeMLServices();
    if (!ready) {
      Alert.alert('Error', 'ML services not initialized. Try again.');
      return;
    }
    try {
      setIsCollectingNow(true);
      await ImprovedBackgroundCollectionService.collectSnapshot('manual');
      const today = formatDate(new Date());
      await UnifiedMLDataCollector.collectFeaturesForDate(today);
      await loadAllData();
    } catch (error: any) {
      console.error('[MLDashboard] Collect now error:', error);
      Alert.alert('Error', error?.message || 'Snapshot failed');
    } finally {
      setIsCollectingNow(false);
    }
  };

  const handleRunPrediction = async () => {
    const ready = await initializeMLServices();
    if (!ready) {
      Alert.alert('Error', 'ML services not initialized.');
      return;
    }

    try {
      setIsPredicting(true);

      // Always check API first
      const health = await checkHostedAPIAvailability(true);

      if (!health.available) {
        const offlineMsg = __DEV__
          ? 'The FastAPI prediction server is not running.\n\nTo start it locally:\n\n  cd api\n  python -m uvicorn app:app --reload\n\nThen try again.'
          : `Could not reach the hosted ML API at:\n${getMlApiBaseUrl()}\n\nCheck your connection and try again.`;
        Alert.alert('❌ ML API Offline', offlineMsg, [{ text: 'OK' }]);
        return;
      }

      // Note: Data is now collected continuously in the background.
      // We will allow prediction to proceed regardless, because MLPredictionService
      // will attempt an on-demand immediate extraction using background logs if necessary.

      console.log('[MLDashboard] Running prediction pipeline...');
      const result = await MLPredictionService.runCompletePipeline();

      if (result.todayScores) setTodayScores(result.todayScores);
      if (result.tomorrowPrediction) setTomorrowPrediction(result.tomorrowPrediction);

      await loadScoreHistory(collectedData);
      await loadPredictionHistory();

      Alert.alert(
        '✅ Prediction Complete',
        `${health.retriedAfterTimeout ? 'The hosted ML service woke up and the app retried automatically.\n\n' : ''}${result.tomorrowPrediction
          ? `Tomorrow's forecast: ${PHQ4_NAMES[result.tomorrowPrediction.predicted_phq4_category]}\n\n${PHQ4_GUIDANCE[result.tomorrowPrediction.predicted_phq4_category]}`
          : 'Scores calculated! Need 4 days of data for full PHQ-4 prediction.'}`,
        [{ text: 'Great!' }]
      );
    } catch (error: any) {
      console.error('[MLDashboard] Prediction error:', error);
      Alert.alert('Prediction Error', error?.message || 'Failed to run prediction.');
    } finally {
      setIsPredicting(false);
    }
  };

  const handleRecalculateScores = async () => {
    const ready = await initializeMLServices();
    if (!ready) return;

    const health = await checkHostedAPIAvailability(true);

    if (!health.available) {
      const msg = __DEV__
        ? 'Start the server:\n  cd api && python -m uvicorn app:app --reload'
        : `Could not reach:\n${getMlApiBaseUrl()}`;
      Alert.alert('❌ ML API Offline', msg);
      return;
    }

    if (!currentDayData) {
      Alert.alert('No Data', 'Collect today\'s data first.');
      return;
    }

    try {
      setIsLoading(true);
      const scores = await MLPredictionService.calculateScores(currentDayData);
      if (scores) {
        setTodayScores(scores);
        await loadScoreHistory(collectedData);
        Alert.alert(
          '✅ Scores Updated',
          `${health.retriedAfterTimeout ? 'The hosted ML service woke up and the app retried automatically.\n\n' : ''}Activity scores recalculated from ML model.`
        );
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCheckAPIStatus = async () => {
    const health = await checkHostedAPIAvailability(true);
    const isOnline = health.available;
    setApiStatus(isOnline ? 'online' : 'offline');
    const offlineDetail = __DEV__
      ? `${health.message}\n\nStart with:\n  cd api\n  python -m uvicorn app:app --reload`
      : `${health.message}\n\nEndpoint: ${getMlApiBaseUrl()}`;
    const title = isOnline ? 'ML API online' : 'ML API offline';
    const message = isOnline
      ? `Server is running and models are loaded.\n\nExpected features: ${health.details?.expected_features ?? '—'}\nHistory size: ${health.details?.expected_history_size ?? '—'}${health.retriedAfterTimeout ? '\n\n(Retried after a slow first response.)' : ''}`
      : offlineDetail;
    Alert.alert(title, message, [{ text: 'OK' }]);
  };

  const handleClearTodayLocation = async () => {
    Alert.alert(
      'Clear Today\'s Location Data?',
      'This will clear and re-collect today\'s location data with corrected midnight classification.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear & Re-collect', style: 'destructive',
          onPress: async () => {
            try {
              const today = new Date();
              const ds = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
              await ImprovedLocationService.clearLocationDataForDate(ds);
              Alert.alert('✅ Cleared', 'Location data cleared.', [{ text: 'OK', onPress: loadAllData }]);
            } catch (error: any) {
              Alert.alert('Error', error?.message);
            }
          },
        },
      ]
    );
  };

  const handleSetHomeLocation = async () => {
    Alert.alert(
      'Set Current Location as Home?',
      'Uses your current GPS position as home for better accuracy.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Set as Home',
          onPress: async () => {
            try {
              await ImprovedLocationService.setCurrentLocationAsHome();
              Alert.alert('✅ Home Set', 'Current location saved as home.', [{ text: 'OK', onPress: loadAllData }]);
            } catch (error: any) {
              Alert.alert('Error', error?.message);
            }
          },
        },
      ]
    );
  };

  // ─── Derived state ─────────────────────────────────────────────────────────

  const selectedData = selectedDate
    ? collectedData.find(d => d.date === selectedDate) || currentDayData
    : currentDayData;

  // ─── Loading splash ────────────────────────────────────────────────────────

  if (isLoading && collectedData.length === 0 && !initError) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Initializing ML system...</Text>
        <Text style={styles.loadingSubText}>Loading models and collected data</Text>
      </View>
    );
  }

  // ─── Init error screen ─────────────────────────────────────────────────────

  if (initError) {
    return (
      <View style={styles.centerContainer}>
        <Icon name="warning-outline" size={56} color="#F59E0B" />
        <Text style={styles.errorTitle}>ML System Error</Text>
        <Text style={styles.errorText}>{initError}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadAllData}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Main Render ───────────────────────────────────────────────────────────

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={async () => { await checkAPIStatus(); await loadAllData(); }}
          tintColor="#6366F1"
        />
      }
    >
      {/* ── Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>ML Data Dashboard</Text>
          <Text style={styles.headerSubtitle}>
            {systemStatus.totalDays} {systemStatus.totalDays === 1 ? 'day' : 'days'} collected
          </Text>
        </View>
        <View style={[styles.headerBadge, apiStatus === 'online' && styles.headerBadgeOnline]}>
          <View style={[styles.headerDot, apiStatus === 'online' ? styles.headerDotOnline : apiStatus === 'checking' ? styles.headerDotChecking : styles.headerDotOffline]} />
          <Text style={styles.headerBadgeText}>
            {apiStatus === 'online' ? 'API Live' : apiStatus === 'checking' ? 'Checking' : 'API Offline'}
          </Text>
        </View>
      </View>

      {/* ── API Status Banner ── */}
      <APIStatusBanner status={apiStatus} onTestPress={handleCheckAPIStatus} />

      {/* ── Background Reliability Setup ── */}
      <SetupChecklist />

      {/* ── Collection Health (live snapshot status) ── */}
      <CollectionHealthCard
        isCollecting={systemStatus.isCollecting}
        health={collectionHealth}
        lastRun={lastRun}
        collectionCount={systemStatus.collectionCount}
        loading={isCollectingNow}
        onCollectNow={handleCollectNow}
        onShowLog={() => setLogDrawerOpen(true)}
      />

      {/* ── Data Quality (today's feature row) ── */}
      <DataQualityCard features={currentDayData} />

      {/* ── Backend Sync Status ── */}
      <SyncStatusCard />

      {/* ── Quick Actions — Redesigned ── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quick Actions</Text>

        {/* Row 1: Primary actions */}
        <View style={styles.actionRow}>
          <ActionButton
            icon="cloud-download"
            label="Collect Data"
            sublabel="Gather sensors"
            color="#6366F1"
            filled
            onPress={handleCollectData}
            loading={isLoading}
          />
          <ActionButton
            icon="analytics"
            label="Run Prediction"
            sublabel={collectedData.length < 4 ? `${collectedData.length}/4 days` : 'Forecast ready'}
            color="#8B5CF6"
            filled
            onPress={handleRunPrediction}
            loading={isPredicting}
            disabled={isPredicting}
          />
        </View>

        {/* Row 2: Secondary actions */}
        <View style={[styles.actionRow, { marginTop: 10 }]}>
          <ActionButton
            icon="wifi"
            label="Test API"
            sublabel="Check ML server"
            color="#10B981"
            onPress={handleCheckAPIStatus}
          />
          <ActionButton
            icon="location"
            label="Fix Location"
            sublabel="Reset today's GPS"
            color="#F59E0B"
            onPress={handleClearTodayLocation}
          />
          <ActionButton
            icon="home"
            label="Set Home"
            sublabel="Use current GPS"
            color="#3B82F6"
            onPress={handleSetHomeLocation}
          />
        </View>
      </View>

      {/* ── System Status ── */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>System Status</Text>
        <View style={styles.statusGrid}>
          <StatusItem label="Days Collected" value={systemStatus.totalDays.toString()} icon="calendar" color="#6366F1" />
          <StatusItem
            label="Last Collection"
            value={systemStatus.lastCollectionDate ? formatDisplayDate(systemStatus.lastCollectionDate) : 'Never'}
            icon="time"
            color="#10B981"
          />
          <StatusItem
            label="Auto-Collect"
            value={systemStatus.isCollecting ? 'Active' : 'Inactive'}
            icon="checkmark-circle"
            color={systemStatus.isCollecting ? '#10B981' : '#9CA3AF'}
          />
        </View>
      </View>

      {/* ── Today's Activity Scores (Stage 1 output) ── */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View>
            <Text style={styles.cardTitle}>Today's Activity Scores</Text>
            <Text style={styles.cardSubtitle}>Stage 1 — PKL weight models output</Text>
          </View>
          <MLTag label="Stage 1" color="#6366F1" />
        </View>

        {todayScores ? (
          <>
            {SCORE_CONFIG.map(sc => (
              <ScoreBarRow
                key={sc.key}
                label={sc.label}
                icon={sc.icon}
                score={todayScores[sc.key as keyof ActivityScores]}
                color={sc.color}
              />
            ))}
            <TouchableOpacity style={styles.recalcButton} onPress={handleRecalculateScores}>
              <Icon name="refresh-circle-outline" size={16} color="#6366F1" />
              <Text style={styles.recalcButtonText}>Recalculate from ML Model</Text>
            </TouchableOpacity>
          </>
        ) : (
          <EmptyMLState
            icon="bar-chart"
            message="No scores computed yet"
            sub={
              apiStatus === 'online'
                ? 'Tap "Run Prediction" to seamlessly fetch continuous background data and calculate today\'s scores.'
                : __DEV__
                  ? 'Start the local ML API server first, then tap "Run Prediction".'
                  : 'Check your connection to the hosted ML API, then tap "Run Prediction".'
            }
            action={apiStatus === 'online' ? 'Calculate Scores Now' : undefined}
            onAction={apiStatus === 'online' ? handleRecalculateScores : undefined}
          />
        )}
      </View>

      {/* ── Tomorrow's PHQ-4 Forecast (Stage 2 output) ── */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View>
            <Text style={styles.cardTitle}>Tomorrow's Forecast</Text>
            <Text style={styles.cardSubtitle}>Stage 2 — XGBoost PHQ-4 prediction</Text>
          </View>
          <MLTag label="Stage 2" color="#10B981" />
        </View>

        {tomorrowPrediction ? (
          <PredictionCard prediction={tomorrowPrediction} />
        ) : (
          <EmptyMLState
            icon="analytics"
            message={collectedData.length < 4 ? `Need ${4 - collectedData.length} more day(s)` : 'No prediction yet'}
            sub={
              collectedData.length < 4
                ? `Background collection will gather your data over the next few days. You can also explicitly tap Run Prediction to forecast based on the seeded test history.`
                : apiStatus === 'online'
                  ? 'Tap "Run Prediction" to forecast tomorrow\'s mental health using continuous background data and test history.'
                  : __DEV__
                    ? 'Start the local ML API server, then run prediction.'
                    : 'Check connection to the hosted ML API, then run prediction.'
            }
            action={apiStatus === 'online' ? 'Run Prediction' : undefined}
            onAction={apiStatus === 'online' ? handleRunPrediction : undefined}
          />
        )}
      </View>

      {/* ── Score Trends ── */}
      {scoreHistory.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={styles.cardTitle}>Score Trends</Text>
              <Text style={styles.cardSubtitle}>Tap legend to toggle lines</Text>
            </View>
            <Text style={styles.cardMeta}>{scoreHistory.length} days</Text>
          </View>
          <ScoreTrendChart data={scoreHistory} />
        </View>
      )}

      {/* ── Prediction History ── */}
      {predictionHistory.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Prediction History</Text>
          <Text style={styles.cardSubtitle}>PHQ-4 forecasts over time</Text>
          {predictionHistory.slice(-10).reverse().map(entry => (
            <PredictionHistoryRow key={entry.date} entry={entry} />
          ))}
        </View>
      )}

      {/* ── Date Selector ── */}
      {collectedData.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Select Date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dateSelector}>
            {collectedData.slice().reverse().map(data => (
              <TouchableOpacity
                key={data.date}
                style={[styles.dateChip, selectedDate === data.date && styles.dateChipSelected]}
                onPress={() => setSelectedDate(data.date === selectedDate ? null : data.date)}
              >
                <Text style={[styles.dateChipText, selectedDate === data.date && styles.dateChipTextSelected]}>
                  {formatDisplayDate(data.date)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* ── Selected Date Feature Table + Breakdown ── */}
      {selectedData && (
        <>
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Data for {formatDisplayDate(selectedData.date)}</Text>
              <TouchableOpacity onPress={() => setShowRawData(!showRawData)} style={styles.toggleButton}>
                <Text style={styles.toggleButtonText}>{showRawData ? 'Table' : 'Raw JSON'}</Text>
              </TouchableOpacity>
            </View>
            {showRawData ? (
              <ScrollView style={styles.rawDataContainer} horizontal>
                <Text style={styles.rawDataText}>{JSON.stringify(selectedData, null, 2)}</Text>
              </ScrollView>
            ) : (
              <DataTable data={selectedData} />
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Feature Breakdown (18 API Features)</Text>

            <FeatureCategory title="Activity (5 features)" icon="walk" color="#8B5CF6" features={[
              { name: 'Biking', value: selectedData.act_on_bike_ep_0, unit: 'min' },
              { name: 'Walking', value: selectedData.act_walking_ep_0, unit: 'min' },
              { name: 'Running', value: selectedData.act_running_ep_0, unit: 'min' },
              { name: 'Still', value: selectedData.act_still_ep_0, unit: 'min' },
              { name: 'On Foot', value: selectedData.act_on_foot_ep_0, unit: 'min' },
            ]} />

            <FeatureCategory title="Location (11 features)" icon="location" color="#3B82F6" features={[
              { name: 'Home Duration', value: selectedData.loc_home_dur, unit: ' min' },
              { name: 'Study Duration', value: selectedData.loc_study_dur, unit: ' min' },
              { name: 'Social Duration', value: selectedData.loc_social_dur, unit: ' min' },
              { name: 'Leisure Duration', value: selectedData.loc_leisure_dur, unit: ' min' },
              { name: 'Workout Duration', value: selectedData.loc_workout_dur, unit: ' min' },
              { name: 'Home Unlocks', value: selectedData.loc_home_unlock_num, unit: '' },
              { name: 'Home Unlock Duration', value: selectedData.loc_home_unlock_duration, unit: ' min' },
              { name: 'Social Unlocks', value: selectedData.loc_social_unlock_num, unit: '' },
              { name: 'Social Unlock Duration', value: selectedData.loc_social_unlock_duration, unit: ' min' },
              { name: 'Study Unlocks', value: selectedData.loc_study_unlock_num, unit: '' },
              { name: 'Study Unlock Duration', value: selectedData.loc_study_unlock_duration, unit: ' min' },
            ]} />

            <FeatureCategory title="Phone Usage (2 features)" icon="phone-portrait" color="#F59E0B" features={[
              { name: 'Unlocks', value: selectedData.unlock_num_ep_0, unit: '' },
              { name: 'Screen Time', value: selectedData.unlock_duration_ep_0, unit: 'min' },
            ]} />

            <FeatureCategory title="Sleep (3 features)" icon="moon" color="#10B981" features={[
              { name: 'Duration', value: selectedData.sleep_duration / 60, unit: 'hrs' },
              { name: 'Start Hour', value: selectedData.sleep_start, unit: ':00' },
              { name: 'End Hour', value: selectedData.sleep_end, unit: ':00' },
              { name: 'Range', value: selectedData.sleep_range, unit: 'hrs' },
              { name: 'HealthKit Sleep', value: selectedData.sleep_heathkit_dur, unit: 'min' },
            ]} />

            <FeatureCategory title="Calls (1 feature)" icon="call" color="#EC4899" features={[
              { name: 'Call Rate Ratio', value: selectedData.call_rate_ratio, unit: '' },
            ]} />
          </View>
        </>
      )}

      {/* ── Empty state ── */}
      {collectedData.length === 0 && !isLoading && (
        <View style={styles.emptyState}>
          <Icon name="analytics-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyStateTitle}>No Data Yet</Text>
          <Text style={styles.emptyStateText}>
            Tap <Text style={{ fontWeight: '700', color: '#6366F1' }}>Collect Data</Text> above to start gathering behavioral data for ML analysis.
          </Text>
        </View>
      )}

      <View style={{ height: 40 }} />

      <SnapshotLogDrawer visible={logDrawerOpen} onClose={() => setLogDrawerOpen(false)} />
    </ScrollView>
  );
};

// ─── Sub-Components ────────────────────────────────────────────────────────────

/** API Status Banner */
const APIStatusBanner: React.FC<{
  status: APIStatus;
  onTestPress: () => void;
}> = ({ status, onTestPress }) => {
  const offlineSub = __DEV__
    ? 'Run: cd api && python -m uvicorn app:app --reload'
    : `Could not reach ${getMlApiBaseUrl()}`;
  const onlineSub = __DEV__
    ? 'Local FastAPI — predictions available'
    : 'Hosted ML API — predictions available';
  const cfg = {
    checking: { bg: '#F8FAFC', border: '#E5E7EB', icon: 'radio-button-on', iconColor: '#9CA3AF', title: 'Checking ML API…', sub: 'Connecting to prediction server' },
    online: { bg: '#ECFDF5', border: '#10B981', icon: 'checkmark-circle', iconColor: '#10B981', title: 'ML API Connected ✓', sub: onlineSub },
    offline: { bg: '#FFF7F7', border: '#EF4444', icon: 'close-circle', iconColor: '#EF4444', title: 'ML API Offline', sub: offlineSub },
  }[status];

  return (
    <View style={[styles.apiBanner, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <View style={styles.apiBannerLeft}>
        {status === 'checking'
          ? <ActivityIndicator size="small" color="#9CA3AF" style={{ marginRight: 10 }} />
          : <Icon name={cfg.icon} size={22} color={cfg.iconColor} style={{ marginRight: 10 }} />
        }
        <View style={{ flex: 1 }}>
          <Text style={[styles.apiBannerTitle, { color: cfg.iconColor }]}>{cfg.title}</Text>
          <Text style={styles.apiBannerSub} numberOfLines={2}>{cfg.sub}</Text>
        </View>
      </View>
      <TouchableOpacity onPress={onTestPress} style={styles.apiBannerBtn}>
        <Icon name="refresh" size={14} color="#6B7280" />
        <Text style={styles.apiBannerBtnText}>Check</Text>
      </TouchableOpacity>
    </View>
  );
};

/** Redesigned Action Button — larger and more readable */
const ActionButton: React.FC<{
  icon: string;
  label: string;
  sublabel: string;
  color: string;
  filled?: boolean;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}> = ({ icon, label, sublabel, color, filled = false, onPress, loading, disabled }) => (
  <TouchableOpacity
    style={[
      styles.actionBtn,
      filled ? { backgroundColor: color } : { backgroundColor: color + '15', borderColor: color, borderWidth: 1.5 },
      disabled && styles.actionBtnDisabled,
    ]}
    onPress={onPress}
    disabled={disabled || loading}
    activeOpacity={0.75}
  >
    {loading
      ? <ActivityIndicator size="small" color={filled ? '#FFF' : color} />
      : <Icon name={icon} size={26} color={filled ? '#FFF' : color} />
    }
    <Text style={[styles.actionBtnLabel, { color: filled ? '#FFF' : color }]}>{label}</Text>
    <Text style={[styles.actionBtnSublabel, { color: filled ? 'rgba(255,255,255,0.8)' : '#9CA3AF' }]}>{sublabel}</Text>
  </TouchableOpacity>
);

/** ML Badge Tag */
const MLTag: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <View style={[styles.mlTag, { backgroundColor: color + '18', borderColor: color + '44' }]}>
    <Text style={[styles.mlTagText, { color }]}>{label}</Text>
  </View>
);

/** Score Bar Row */
const ScoreBarRow: React.FC<{ label: string; icon: string; score: number; color: string }> = ({ label, icon, score, color }) => {
  const pct = Math.max(0, Math.min(1, score ?? 0));
  return (
    <View style={styles.scoreBarRow}>
      <View style={styles.scoreBarMeta}>
        <Icon name={icon} size={13} color={color} />
        <Text style={styles.scoreBarLabel}>{label}</Text>
      </View>
      <View style={styles.scoreBarTrack}>
        <View style={[styles.scoreBarFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
      <Text style={[styles.scoreBarPct, { color }]}>{(pct * 100).toFixed(0)}%</Text>
    </View>
  );
};

/** PHQ-4 Prediction Card */
const PredictionCard: React.FC<{ prediction: PredictionResult }> = ({ prediction }) => {
  const cat = Math.max(0, Math.min(3, prediction.predicted_phq4_category));
  const color = PHQ4_COLORS[cat];
  const name = PHQ4_NAMES[cat];
  const icon = PHQ4_ICONS[cat];
  const guide = PHQ4_GUIDANCE[cat];

  return (
    <View style={styles.predCard}>
      <View style={styles.predTopRow}>
        <View style={[styles.predBadge, { backgroundColor: color }]}>
          <Icon name={icon} size={18} color="#FFF" />
          <Text style={styles.predBadgeText}>{name}</Text>
        </View>
        <View style={styles.predPhqBox}>
          <Text style={styles.predPhqLabel}>PHQ-4</Text>
          <Text style={[styles.predPhqValue, { color }]}>{cat}</Text>
        </View>
      </View>
      <View style={[styles.guidanceBox, { borderLeftColor: color }]}>
        <Text style={styles.guidanceText}>{guide}</Text>
      </View>
      <Text style={styles.predScoresTitle}>Predicted Scores for Tomorrow</Text>
      {SCORE_CONFIG.map(sc => (
        <ScoreBarRow
          key={sc.key}
          label={sc.label}
          icon={sc.icon}
          score={prediction.predicted_scores[sc.key as keyof ActivityScores]}
          color={sc.color}
        />
      ))}
    </View>
  );
};

/** Prediction History Row */
const PredictionHistoryRow: React.FC<{ entry: SavedPredictionEntry }> = ({ entry }) => {
  const cat = Math.max(0, Math.min(3, entry.prediction.predicted_phq4_category));
  const color = PHQ4_COLORS[cat];
  const name = PHQ4_NAMES[cat];
  return (
    <View style={styles.historyRow}>
      <View style={[styles.historyDot, { backgroundColor: color }]} />
      <Text style={styles.historyDate}>{formatDisplayDate(entry.date)}</Text>
      <View style={[styles.historyCatPill, { backgroundColor: color + '22', borderColor: color }]}>
        <Text style={[styles.historyCatText, { color }]}>{name}</Text>
      </View>
      <Text style={styles.historyPhq}>PHQ-4: {cat}</Text>
    </View>
  );
};

/** Empty ML State */
const EmptyMLState: React.FC<{
  icon: string; message: string; sub: string; action?: string; onAction?: () => void;
}> = ({ icon, message, sub, action, onAction }) => (
  <View style={styles.emptyML}>
    <Icon name={`${icon}-outline`} size={38} color="#D1D5DB" />
    <Text style={styles.emptyMLTitle}>{message}</Text>
    <Text style={styles.emptyMLSub}>{sub}</Text>
    {action && onAction && (
      <TouchableOpacity style={styles.emptyMLBtn} onPress={onAction}>
        <Text style={styles.emptyMLBtnText}>{action}</Text>
      </TouchableOpacity>
    )}
  </View>
);

/** Status Item */
const StatusItem: React.FC<{ label: string; value: string; icon: string; color: string }> = ({ label, value, icon, color }) => (
  <View style={styles.statusItem}>
    <Icon name={icon} size={20} color={color} />
    <Text style={styles.statusValue}>{value}</Text>
    <Text style={styles.statusLabel}>{label}</Text>
  </View>
);

/** Feature Category */
const FeatureCategory: React.FC<{
  title: string; icon: string; color: string;
  features: Array<{ name: string; value: number; unit: string }>;
}> = ({ title, icon, color, features }) => (
  <View style={styles.featureCat}>
    <View style={styles.featureCatHeader}>
      <Icon name={icon} size={16} color={color} />
      <Text style={styles.featureCatTitle}>{title}</Text>
    </View>
    {features.map((f, i) => (
      <View key={i} style={[styles.featureRow, i % 2 === 0 && styles.featureRowAlt]}>
        <Text style={styles.featureName}>{f.name}</Text>
        <Text style={styles.featureValue}>
          {typeof f.value === 'number' ? f.value.toFixed(1) : '0.0'}{f.unit}
        </Text>
      </View>
    ))}
  </View>
);

/** Data Table */
const DataTable: React.FC<{ data: MLRawFeatureData }> = ({ data }) => {
  const fmt = (v: number | undefined, d = 1) => (v ?? 0).toFixed(d);
  const rows = [
    { label: 'Date', value: formatDisplayDate(data.date) },
    { label: '1. Biking', value: `${fmt(data.act_on_bike_ep_0)} min` },
    { label: '2. Walking', value: `${fmt(data.act_walking_ep_0)} min` },
    { label: '3. Running', value: `${fmt(data.act_running_ep_0)} min` },
    { label: '4. Still Time', value: `${fmt(data.act_still_ep_0)} min` },
    { label: '5. On Foot', value: `${fmt(data.act_on_foot_ep_0)} min` },
    { label: '6. Call Ratio', value: fmt(data.call_rate_ratio, 3) },
    { label: '7. Home Dur', value: `${fmt(data.loc_home_dur)} min` },
    { label: '8. Leisure Dur', value: `${fmt(data.loc_leisure_dur)} min` },
    { label: '9. Social Dur', value: `${fmt(data.loc_social_dur)} min` },
    { label: '10. Study Dur', value: `${fmt(data.loc_study_dur)} min` },
    { label: '11. Workout Dur', value: `${fmt(data.loc_workout_dur)} min` },
    { label: '12. Home Unlock ↗', value: fmt((data.loc_home_unlock_num || 0) / Math.max(1, data.loc_home_dur || 1), 3) },
    { label: '13. Social Unlock ↗', value: fmt((data.loc_social_unlock_num || 0) / Math.max(1, data.loc_social_dur || 1), 3) },
    { label: '14. Study Unlock ↗', value: fmt((data.loc_study_unlock_num || 0) / Math.max(1, data.loc_study_dur || 1), 3) },
    { label: '15. Sleep Dur', value: `${fmt((data.sleep_duration || 0) / 60)} hrs` },
    { label: '16. Sleep Range', value: `${fmt(data.sleep_range)} hrs` },
    { label: '17. Unlock Ratio', value: fmt((data.unlock_num_ep_0 || 0) / Math.max(1, data.unlock_duration_ep_0 || 1), 3) },
    { label: '18. HealthKit Sleep', value: `${fmt(data.sleep_heathkit_dur)} min` },
  ];
  return (
    <View style={styles.table}>
      {rows.map((row, i) => (
        <View key={i} style={[styles.tableRow, i % 2 === 0 && styles.tableRowAlt]}>
          <Text style={styles.tableLabel}>{row.label}</Text>
          <Text style={styles.tableValue}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDisplayDate = (s: string) => {
  if (!s || s.length < 8) return s;
  return `${s.substring(4, 6)}/${s.substring(6, 8)}/${s.substring(2, 4)}`;
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9', padding: 24 },
  loadingText: { marginTop: 16, fontSize: 17, color: '#374151', fontWeight: '600' },
  loadingSubText: { marginTop: 6, fontSize: 13, color: '#9CA3AF' },
  errorTitle: { marginTop: 14, fontSize: 18, fontWeight: '700', color: '#374151' },
  errorText: { marginTop: 8, fontSize: 13, color: '#6B7280', textAlign: 'center' },
  retryButton: { marginTop: 20, paddingHorizontal: 28, paddingVertical: 12, backgroundColor: '#6366F1', borderRadius: 12 },
  retryButtonText: { color: '#FFF', fontWeight: '700', fontSize: 15 },

  // Header
  header: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 20, backgroundColor: '#6366F1', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#FFF' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  headerBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  headerBadgeOnline: { backgroundColor: 'rgba(16,185,129,0.3)' },
  headerBadgeText: { fontSize: 11, color: '#FFF', fontWeight: '700' },
  headerDot: { width: 7, height: 7, borderRadius: 4 },
  headerDotOnline: { backgroundColor: '#10B981' },
  headerDotChecking: { backgroundColor: '#F59E0B' },
  headerDotOffline: { backgroundColor: '#EF4444' },

  // API Banner
  apiBanner: { marginHorizontal: 16, marginTop: 12, borderRadius: 14, padding: 14, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center' },
  apiBannerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  apiBannerTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  apiBannerSub: { fontSize: 11, color: '#6B7280' },
  apiBannerBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#F3F4F6', borderRadius: 8 },
  apiBannerBtnText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },

  // Card
  card: { backgroundColor: '#FFF', margin: 16, marginBottom: 0, borderRadius: 18, padding: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 2 },
  cardSubtitle: { fontSize: 12, color: '#9CA3AF', marginBottom: 12 },
  cardMeta: { fontSize: 12, color: '#9CA3AF', marginTop: 4 },

  // ML Tag
  mlTag: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 3 },
  mlTagText: { fontSize: 11, fontWeight: '800' },

  // Action Buttons — REDESIGNED
  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 16,
    gap: 5,
    minHeight: 90,
  },
  actionBtnDisabled: { opacity: 0.5 },
  actionBtnLabel: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  actionBtnSublabel: { fontSize: 10, textAlign: 'center', fontWeight: '500' },

  // Recalc
  recalcButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: '#6366F1', gap: 6 },
  recalcButtonText: { fontSize: 13, color: '#6366F1', fontWeight: '700' },

  // Status Grid
  statusGrid: { flexDirection: 'row', gap: 10 },
  statusItem: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8, backgroundColor: '#F8FAFC', borderRadius: 14 },
  statusLabel: { fontSize: 10, color: '#9CA3AF', marginTop: 4, textAlign: 'center' },
  statusValue: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4, textAlign: 'center' },

  // Score Bars
  scoreBarRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 5, gap: 8 },
  scoreBarMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, width: 74 },
  scoreBarLabel: { fontSize: 12, color: '#374151', fontWeight: '500' },
  scoreBarTrack: { flex: 1, height: 9, backgroundColor: '#F1F5F9', borderRadius: 5, overflow: 'hidden' },
  scoreBarFill: { height: '100%', borderRadius: 5 },
  scoreBarPct: { fontSize: 12, fontWeight: '700', width: 36, textAlign: 'right' },

  // Prediction Card
  predCard: { gap: 12 },
  predTopRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  predBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 28 },
  predBadgeText: { fontSize: 16, fontWeight: '800', color: '#FFF' },
  predPhqBox: { alignItems: 'center' },
  predPhqLabel: { fontSize: 10, color: '#9CA3AF', fontWeight: '700', textTransform: 'uppercase' },
  predPhqValue: { fontSize: 32, fontWeight: '900' },
  guidanceBox: { backgroundColor: '#F8FAFC', borderLeftWidth: 4, borderRadius: 10, padding: 13 },
  guidanceText: { fontSize: 13, color: '#374151', lineHeight: 20 },
  predScoresTitle: { fontSize: 13, fontWeight: '600', color: '#6B7280', marginTop: 4 },

  // Prediction History
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  historyDot: { width: 10, height: 10, borderRadius: 5 },
  historyDate: { fontSize: 13, color: '#374151', fontWeight: '600', width: 52 },
  historyCatPill: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 },
  historyCatText: { fontSize: 11, fontWeight: '700' },
  historyPhq: { fontSize: 11, color: '#9CA3AF' },

  // Empty ML state
  emptyML: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 16 },
  emptyMLTitle: { fontSize: 14, fontWeight: '700', color: '#9CA3AF', marginTop: 10, marginBottom: 4 },
  emptyMLSub: { fontSize: 12, color: '#D1D5DB', textAlign: 'center', lineHeight: 18 },
  emptyMLBtn: { marginTop: 14, paddingHorizontal: 22, paddingVertical: 10, backgroundColor: '#6366F1', borderRadius: 12 },
  emptyMLBtnText: { fontSize: 13, color: '#FFF', fontWeight: '700' },

  // Date Selector
  dateSelector: { marginTop: 8 },
  dateChip: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 22, marginRight: 8, backgroundColor: '#F1F5F9', borderWidth: 1.5, borderColor: '#E5E7EB' },
  dateChipSelected: { backgroundColor: '#6366F1', borderColor: '#6366F1' },
  dateChipText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  dateChipTextSelected: { color: '#FFF' },

  // Toggle
  toggleButton: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E5E7EB' },
  toggleButtonText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },

  // Raw data
  rawDataContainer: { maxHeight: 200 },
  rawDataText: { fontFamily: 'monospace', fontSize: 10, color: '#374151' },

  // Table
  table: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#F1F5F9' },
  tableRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 11 },
  tableRowAlt: { backgroundColor: '#F8FAFC' },
  tableLabel: { fontSize: 13, color: '#6B7280' },
  tableValue: { fontSize: 13, fontWeight: '700', color: '#111827' },

  // Feature breakdown
  featureCat: { marginBottom: 16 },
  featureCatHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  featureCatTitle: { fontSize: 14, fontWeight: '700', color: '#374151' },
  featureRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, paddingHorizontal: 8 },
  featureRowAlt: { backgroundColor: '#F8FAFC', borderRadius: 6 },
  featureName: { fontSize: 13, color: '#6B7280' },
  featureValue: { fontSize: 13, fontWeight: '700', color: '#111827' },

  // Empty full screen
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyStateTitle: { fontSize: 20, fontWeight: '700', color: '#9CA3AF', marginTop: 16, marginBottom: 8 },
  emptyStateText: { fontSize: 14, color: '#D1D5DB', textAlign: 'center', lineHeight: 22 },
});

export default MLDataDashboardScreen;
