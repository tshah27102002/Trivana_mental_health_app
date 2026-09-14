/**
 * UNIFIED DATABASE SERVICE
 * Central SQLite database for all Trivana health data.
 * Uses INSERT OR REPLACE (UPSERT) to prevent duplicates.
 * Database: trivana_data.db
 *
 * Tables: daily_features, health_data, phone_usage, activity_log,
 * phq4_assessments, mood_entries, mindfulness_sessions, breathing_sessions,
 * journal_index, predictions, derived_features, rag_index_meta
 */

import SQLite from 'react-native-sqlite-storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HealthSnapshot, SleepDetails } from './ImprovedHealthKitService';
import { getUserId } from '../utils/getUserId';
import { PhoneUsageSnapshot } from './ImprovedUnlockTracker';

SQLite.enablePromise(true);

// Whitelist of valid table names for dynamic queries
const VALID_TABLES = [
  'daily_features', 'health_data', 'phone_usage', 'activity_log',
  'phq4_assessments', 'mood_entries', 'mindfulness_sessions', 'breathing_sessions',
  'journal_index', 'predictions', 'derived_features', 'rag_index_meta',
] as const;

type ValidTable = typeof VALID_TABLES[number];

class UnifiedDatabaseService {
  private static instance: UnifiedDatabaseService;
  private db: SQLite.SQLiteDatabase | null = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;

  private constructor() {}

  static getInstance(): UnifiedDatabaseService {
    if (!UnifiedDatabaseService.instance) {
      UnifiedDatabaseService.instance = new UnifiedDatabaseService();
    }
    return UnifiedDatabaseService.instance;
  }

  getDB(): SQLite.SQLiteDatabase | null {
    return this.db;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    // Mutex: if another call is already initializing, wait for it
    if (this.initPromise) return this.initPromise;

    this.initPromise = this._doInitialize();
    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private async _doInitialize(): Promise<void> {
    try {
      console.log('[UnifiedDB] Initializing...');

      this.db = await SQLite.openDatabase({
        name: 'trivana_data.db',
        version: '1.0',
        displayName: 'Trivana Data',
        size: 50000000, // 50MB
        location: 'default',
      });

      await this.createTables();
      await this.migrateFromAsyncStorage();
      await this.backfillLocalJournalIndexes();
      await this.cleanupOldData();

      this.isInitialized = true;
      console.log('[UnifiedDB] Initialized');
    } catch (error) {
      console.error('[UnifiedDB] Init error:', error);
      throw error;
    }
  }

  /**
   * Ensure the database is open before any read/write.
   * This prevents silent data loss when services call save/get
   * before the explicit initialize() in DataCollectionContext.
   */
  private async ensureInitialized(): Promise<SQLite.SQLiteDatabase | null> {
    if (!this.db) {
      try {
        await this.initialize();
      } catch (error) {
        console.error('[UnifiedDB] Auto-init failed:', error);
        return null;
      }
    }
    return this.db;
  }
  // ==================== TABLE CREATION ====================

  private async createTables(): Promise<void> {
    if (!this.db) return;

    const statements = [
      `CREATE TABLE IF NOT EXISTS daily_features (
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        features_json TEXT NOT NULL,
        quality_score REAL DEFAULT 0,
        platform TEXT NOT NULL,
        collected_at INTEGER NOT NULL,
        UNIQUE(user_id, date)
      )`,
      `CREATE TABLE IF NOT EXISTS health_data (
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        steps INTEGER DEFAULT 0,
        heart_rate_avg REAL,
        heart_rate_min REAL,
        heart_rate_max REAL,
        sleep_total_min INTEGER DEFAULT 0,
        sleep_deep_min INTEGER DEFAULT 0,
        sleep_rem_min INTEGER DEFAULT 0,
        sleep_light_min INTEGER DEFAULT 0,
        sleep_inbed_min INTEGER DEFAULT 0,
        active_calories REAL DEFAULT 0,
        exercise_minutes INTEGER DEFAULT 0,
        walking_distance_m REAL DEFAULT 0,
        source TEXT NOT NULL,
        collected_at INTEGER NOT NULL,
        UNIQUE(user_id, date)
      )`,
      `CREATE TABLE IF NOT EXISTS phone_usage (
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        total_screen_time_ms INTEGER DEFAULT 0,
        unlock_count INTEGER DEFAULT 0,
        top_apps_json TEXT,
        hourly_distribution_json TEXT,
        longest_session_ms INTEGER DEFAULT 0,
        source TEXT NOT NULL,
        confidence REAL DEFAULT 0,
        collected_at INTEGER NOT NULL,
        UNIQUE(user_id, date)
      )`,
      `CREATE TABLE IF NOT EXISTS activity_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        activity_type TEXT NOT NULL,
        confidence REAL NOT NULL,
        started_at INTEGER NOT NULL,
        duration_seconds INTEGER NOT NULL,
        source TEXT NOT NULL,
        UNIQUE(user_id, started_at, source)
      )`,
      `CREATE TABLE IF NOT EXISTS phq4_assessments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        q1_score INTEGER,
        q2_score INTEGER,
        q3_score INTEGER,
        q4_score INTEGER,
        total_score INTEGER NOT NULL,
        severity TEXT NOT NULL,
        completed_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS mood_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mood INTEGER NOT NULL,
        label TEXT NOT NULL,
        notes TEXT,
        triggers_json TEXT,
        timestamp INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS mindfulness_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL,
        pattern_name TEXT,
        mood_before INTEGER,
        mood_after INTEGER,
        stress_before INTEGER,
        stress_after INTEGER,
        notes TEXT,
        completed_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS breathing_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        pattern TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL,
        stress_before INTEGER,
        stress_after INTEGER,
        mood_before INTEGER,
        mood_after INTEGER,
        calories_burned REAL,
        paused_times INTEGER,
        completed_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS journal_index (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        journal_type TEXT NOT NULL,
        title TEXT,
        content_preview TEXT,
        mood TEXT,
        mood_intensity REAL,
        emotions_json TEXT,
        category TEXT,
        stress_level REAL,
        energy_level REAL,
        sleep_quality REAL,
        word_count INTEGER,
        writing_time_seconds INTEGER,
        therapy_category TEXT,
        mood_before INTEGER,
        mood_after INTEGER,
        created_at INTEGER NOT NULL,
        synced INTEGER DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS predictions (
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        predicted_phq4 INTEGER,
        predicted_category TEXT,
        confidence REAL,
        feature_vector_json TEXT,
        contributing_factors_json TEXT,
        predicted_at INTEGER NOT NULL,
        UNIQUE(user_id, date)
      )`,
      `CREATE TABLE IF NOT EXISTS derived_features (
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        feature_name TEXT NOT NULL,
        value REAL NOT NULL,
        window_days INTEGER NOT NULL,
        computed_at INTEGER NOT NULL,
        UNIQUE(user_id, date, feature_name, window_days)
      )`,
      `CREATE TABLE IF NOT EXISTS rag_index_meta (
        id INTEGER PRIMARY KEY,
        last_full_rebuild INTEGER NOT NULL,
        chunk_count INTEGER NOT NULL,
        data_hash TEXT NOT NULL
      )`,
    ];

    for (const sql of statements) {
      await this.db.executeSql(sql);
    }

    // Create indexes for common queries
    await this.db.executeSql('CREATE INDEX IF NOT EXISTS idx_health_date ON health_data(user_id, date)');
    await this.db.executeSql('CREATE INDEX IF NOT EXISTS idx_phone_date ON phone_usage(user_id, date)');
    await this.db.executeSql('CREATE INDEX IF NOT EXISTS idx_activity_date ON activity_log(user_id, started_at)');
    await this.db.executeSql('CREATE INDEX IF NOT EXISTS idx_mood_date ON mood_entries(user_id, timestamp)');
    await this.db.executeSql('CREATE INDEX IF NOT EXISTS idx_predictions_date ON predictions(user_id, date)');
  }

  // ==================== HEALTH DATA ====================

  async saveHealthData(userId: string, snapshot: HealthSnapshot): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO health_data
       (user_id, date, steps, heart_rate_avg, heart_rate_min, heart_rate_max,
        sleep_total_min, sleep_deep_min, sleep_rem_min, sleep_light_min, sleep_inbed_min,
        active_calories, exercise_minutes, walking_distance_m, source, collected_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, snapshot.date, snapshot.steps,
        snapshot.heartRate?.avg ?? null, snapshot.heartRate?.min ?? null, snapshot.heartRate?.max ?? null,
        snapshot.sleepDetails?.totalMinutes ?? 0,
        snapshot.sleepDetails?.deepMinutes ?? 0,
        snapshot.sleepDetails?.remMinutes ?? 0,
        snapshot.sleepDetails?.lightMinutes ?? 0,
        snapshot.sleepDetails?.inBedMinutes ?? 0,
        snapshot.activeCalories, snapshot.exerciseMinutes,
        snapshot.walkingDistanceMeters, snapshot.source, Date.now(),
      ]
    );
  }

  async getHealthData(userId: string, date: string): Promise<any | null> {
    const db = await this.ensureInitialized();
    if (!db) return null;

    const [result] = await db.executeSql(
      'SELECT * FROM health_data WHERE user_id = ? AND date = ?',
      [userId, date]
    );

    return result.rows.length > 0 ? result.rows.item(0) : null;
  }

  async getHealthDataRange(userId: string, startDate: string, endDate: string): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const [result] = await db.executeSql(
      'SELECT * FROM health_data WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date',
      [userId, startDate, endDate]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== PHONE USAGE ====================

  async savePhoneUsage(userId: string, data: PhoneUsageSnapshot): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO phone_usage
       (user_id, date, total_screen_time_ms, unlock_count, top_apps_json,
        hourly_distribution_json, longest_session_ms, source, confidence, collected_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId, data.date, data.totalScreenTimeMs, data.unlockCount,
        JSON.stringify(data.topApps), JSON.stringify(data.hourlyDistribution),
        data.longestSessionMs, data.source, data.confidence, Date.now(),
      ]
    );
  }

  async getPhoneUsage(userId: string, date: string): Promise<any | null> {
    const db = await this.ensureInitialized();
    if (!db) return null;

    const [result] = await db.executeSql(
      'SELECT * FROM phone_usage WHERE user_id = ? AND date = ?',
      [userId, date]
    );

    return result.rows.length > 0 ? result.rows.item(0) : null;
  }

  // ==================== ACTIVITY LOG ====================

  async saveActivityEntry(
    userId: string, activityType: string, confidence: number,
    startedAt: number, durationSeconds: number, source: string
  ): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO activity_log (user_id, activity_type, confidence, started_at, duration_seconds, source)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, activityType, confidence, startedAt, durationSeconds, source]
    );
  }

  async getActivityLog(userId: string, startTime: number, endTime: number): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const [result] = await db.executeSql(
      'SELECT * FROM activity_log WHERE user_id = ? AND started_at BETWEEN ? AND ? ORDER BY started_at',
      [userId, startTime, endTime]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== DAILY FEATURES ====================

  async saveDailyFeatures(userId: string, date: string, features: any, qualityScore: number, platform: string): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO daily_features (user_id, date, features_json, quality_score, platform, collected_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, date, JSON.stringify(features), qualityScore, platform, Date.now()]
    );
  }

  async getDailyFeatures(userId: string, date: string): Promise<any | null> {
    const db = await this.ensureInitialized();
    if (!db) return null;

    const [result] = await db.executeSql(
      'SELECT * FROM daily_features WHERE user_id = ? AND date = ?',
      [userId, date]
    );

    if (result.rows.length === 0) return null;
    const row = result.rows.item(0);
    return { ...row, features: JSON.parse(row.features_json) };
  }

  async getDailyFeaturesRange(userId: string, startDate: string, endDate: string): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const [result] = await db.executeSql(
      'SELECT * FROM daily_features WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date',
      [userId, startDate, endDate]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const row = result.rows.item(i);
      rows.push({ ...row, features: JSON.parse(row.features_json) });
    }
    return rows;
  }

  // ==================== PHQ-4 ASSESSMENTS ====================

  async savePHQ4Assessment(
    userId: string, scores: number[], totalScore: number, severity: string
  ): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT INTO phq4_assessments (user_id, q1_score, q2_score, q3_score, q4_score, total_score, severity, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, scores[0], scores[1], scores[2], scores[3], totalScore, severity, Date.now()]
    );
  }

  async getLatestPHQ4(userId: string): Promise<any | null> {
    const db = await this.ensureInitialized();
    if (!db) return null;

    const [result] = await db.executeSql(
      'SELECT * FROM phq4_assessments WHERE user_id = ? ORDER BY completed_at DESC LIMIT 1',
      [userId]
    );

    return result.rows.length > 0 ? result.rows.item(0) : null;
  }

  async getAllPHQ4Assessments(userId: string): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const [result] = await db.executeSql(
      'SELECT * FROM phq4_assessments WHERE user_id = ? ORDER BY completed_at DESC',
      [userId]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== MOOD ENTRIES ====================

  async saveMoodEntry(entry: {
    id: string; userId: string; mood: number; label: string;
    notes?: string; triggers?: string[]; timestamp: number;
  }): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO mood_entries (id, user_id, mood, label, notes, triggers_json, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [entry.id, entry.userId, entry.mood, entry.label,
       entry.notes ?? null, entry.triggers ? JSON.stringify(entry.triggers) : null, entry.timestamp]
    );
  }

  async getMoodEntries(userId: string, days: number = 7): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const [result] = await db.executeSql(
      'SELECT * FROM mood_entries WHERE user_id = ? AND timestamp > ? ORDER BY timestamp DESC',
      [userId, since]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== MINDFULNESS SESSIONS ====================

  async saveMindfulnessSession(session: {
    id: string; userId: string; type: string; durationSeconds: number;
    patternName?: string; moodBefore?: number; moodAfter?: number;
    stressBefore?: number; stressAfter?: number; notes?: string; completedAt: number;
  }): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO mindfulness_sessions
       (id, user_id, type, duration_seconds, pattern_name, mood_before, mood_after,
        stress_before, stress_after, notes, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [session.id, session.userId, session.type, session.durationSeconds,
       session.patternName ?? null, session.moodBefore ?? null, session.moodAfter ?? null,
       session.stressBefore ?? null, session.stressAfter ?? null,
       session.notes ?? null, session.completedAt]
    );
  }

  async getMindfulnessSessions(userId: string, type?: string, days: number = 7): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    let sql = 'SELECT * FROM mindfulness_sessions WHERE user_id = ? AND completed_at > ?';
    const params: any[] = [userId, since];

    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }

    sql += ' ORDER BY completed_at DESC';

    const [result] = await db.executeSql(sql, params);

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== BREATHING SESSIONS ====================

  async saveBreathingSession(session: {
    id: string; userId: string; pattern: string; durationSeconds: number;
    stressBefore?: number; stressAfter?: number; moodBefore?: number; moodAfter?: number;
    caloriesBurned?: number; pausedTimes?: number; completedAt: number;
  }): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO breathing_sessions
       (id, user_id, pattern, duration_seconds, stress_before, stress_after,
        mood_before, mood_after, calories_burned, paused_times, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [session.id, session.userId, session.pattern, session.durationSeconds,
       session.stressBefore ?? null, session.stressAfter ?? null,
       session.moodBefore ?? null, session.moodAfter ?? null,
       session.caloriesBurned ?? null, session.pausedTimes ?? null,
       session.completedAt]
    );
  }

  async getBreathingSessions(userId: string, days: number = 7): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const since = Date.now() - days * 24 * 60 * 60 * 1000;
    const [result] = await db.executeSql(
      'SELECT * FROM breathing_sessions WHERE user_id = ? AND completed_at > ? ORDER BY completed_at DESC',
      [userId, since]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== JOURNAL INDEX ====================

  async saveJournalIndex(entry: {
    id: string; userId: string; journalType: string; title?: string;
    contentPreview?: string; mood?: string; moodIntensity?: number;
    emotions?: string[]; category?: string; stressLevel?: number;
    energyLevel?: number; sleepQuality?: number; wordCount?: number;
    writingTimeSeconds?: number; therapyCategory?: string;
    moodBefore?: number; moodAfter?: number; createdAt: number;
  }): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO journal_index
       (id, user_id, journal_type, title, content_preview, mood, mood_intensity,
        emotions_json, category, stress_level, energy_level, sleep_quality,
        word_count, writing_time_seconds, therapy_category, mood_before, mood_after,
        created_at, synced)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        entry.id, entry.userId, entry.journalType, entry.title ?? null,
        entry.contentPreview ?? null, entry.mood ?? null, entry.moodIntensity ?? null,
        entry.emotions ? JSON.stringify(entry.emotions) : null,
        entry.category ?? null, entry.stressLevel ?? null,
        entry.energyLevel ?? null, entry.sleepQuality ?? null,
        entry.wordCount ?? null, entry.writingTimeSeconds ?? null,
        entry.therapyCategory ?? null, entry.moodBefore ?? null, entry.moodAfter ?? null,
        entry.createdAt,
      ]
    );
  }

  async getJournalEntries(userId: string, journalType?: string, days: number = 7, limit?: number): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const queryRows = async (): Promise<any[]> => {
      const since = Date.now() - days * 24 * 60 * 60 * 1000;
      let sql = 'SELECT * FROM journal_index WHERE user_id = ? AND created_at > ?';
      const params: any[] = [userId, since];

      if (journalType) {
        sql += ' AND journal_type = ?';
        params.push(journalType);
      }

      sql += ' ORDER BY created_at DESC';
      if (limit != null) {
        sql += ' LIMIT ?';
        params.push(limit);
      }

      const [result] = await db.executeSql(sql, params);
      const rows: any[] = [];
      for (let i = 0; i < result.rows.length; i++) {
        rows.push(result.rows.item(i));
      }
      return rows;
    };

    let rows = await queryRows();

    // Retry one local-storage backfill lazily. This covers installs where the
    // DB initialized before auth was ready, so old journal/therapy entries were
    // never copied into journal_index on first launch.
    if (rows.length === 0) {
      await this.backfillLocalJournalIndexes();
      rows = await queryRows();
    }

    return rows;
  }

  // ==================== PREDICTIONS ====================

  async savePrediction(
    userId: string, date: string, predictedPHQ4: number, category: string,
    confidence: number, featureVector: number[], contributingFactors: any
  ): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO predictions
       (user_id, date, predicted_phq4, predicted_category, confidence,
        feature_vector_json, contributing_factors_json, predicted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, date, predictedPHQ4, category, confidence,
       JSON.stringify(featureVector), JSON.stringify(contributingFactors), Date.now()]
    );
  }

  async getLatestPrediction(userId: string): Promise<any | null> {
    const db = await this.ensureInitialized();
    if (!db) return null;

    const [result] = await db.executeSql(
      'SELECT * FROM predictions WHERE user_id = ? ORDER BY predicted_at DESC LIMIT 1',
      [userId]
    );

    return result.rows.length > 0 ? result.rows.item(0) : null;
  }

  // ==================== DERIVED FEATURES ====================

  async saveDerivedFeature(
    userId: string, date: string, featureName: string, value: number, windowDays: number
  ): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO derived_features (user_id, date, feature_name, value, window_days, computed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, date, featureName, value, windowDays, Date.now()]
    );
  }

  async getDerivedFeatures(userId: string, date: string): Promise<any[]> {
    const db = await this.ensureInitialized();
    if (!db) return [];

    const [result] = await db.executeSql(
      'SELECT * FROM derived_features WHERE user_id = ? AND date = ?',
      [userId, date]
    );

    const rows: any[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      rows.push(result.rows.item(i));
    }
    return rows;
  }

  // ==================== RAG INDEX META ====================

  async updateRAGMeta(lastRebuild: number, chunkCount: number, dataHash: string): Promise<void> {
    const db = await this.ensureInitialized();
    if (!db) return;

    await db.executeSql(
      `INSERT OR REPLACE INTO rag_index_meta (id, last_full_rebuild, chunk_count, data_hash)
       VALUES (1, ?, ?, ?)`,
      [lastRebuild, chunkCount, dataHash]
    );
  }

  async getRAGMeta(): Promise<{ lastRebuild: number; chunkCount: number; dataHash: string } | null> {
    const db = await this.ensureInitialized();
    if (!db) return null;

    const [result] = await db.executeSql('SELECT * FROM rag_index_meta WHERE id = 1');
    if (result.rows.length === 0) return null;

    const row = result.rows.item(0);
    return {
      lastRebuild: row.last_full_rebuild,
      chunkCount: row.chunk_count,
      dataHash: row.data_hash,
    };
  }

  // ==================== DATA MIGRATION ====================

  private async migrateFromAsyncStorage(): Promise<void> {
    try {
      const migrated = await AsyncStorage.getItem('sqlite_migration_v1');
      if (migrated === 'done') return;

      console.log('[UnifiedDB] Running data migration from AsyncStorage...');

      // Try to get the actual userId from AsyncStorage for migration
      const actualUserId = await getUserId();

      // Migrate mood entries
      const moodStr = await AsyncStorage.getItem('mood_entries');
      if (moodStr) {
        try {
          const moods = JSON.parse(moodStr);
          if (Array.isArray(moods)) {
            for (const m of moods.slice(-100)) { // Last 100 entries
              await this.saveMoodEntry({
                id: m.id || `mood_${m.timestamp || Date.now()}`,
                userId: m.userId || actualUserId || 'unknown',
                mood: m.mood || 3,
                label: m.label || m.mood_label || 'okay',
                notes: m.notes,
                triggers: m.triggers,
                timestamp: m.timestamp || Date.now(),
              });
            }
            console.log('[UnifiedDB] Migrated mood entries');
          }
        } catch (e) {
          console.warn('[UnifiedDB] Mood migration error:', e);
        }
      }

      // Migrate breathing sessions
      const breathStr = await AsyncStorage.getItem('breathingSessions');
      if (breathStr) {
        try {
          const sessions = JSON.parse(breathStr);
          if (Array.isArray(sessions)) {
            for (const s of sessions.slice(-50)) {
              await this.saveBreathingSession({
                id: s.id || `breath_${s.completedAt || Date.now()}`,
                userId: s.userId || actualUserId || 'unknown',
                pattern: s.pattern || s.patternName || 'unknown',
                durationSeconds: s.durationSeconds || s.duration || 0,
                stressBefore: s.stressBefore,
                stressAfter: s.stressAfter,
                moodBefore: s.moodBefore,
                moodAfter: s.moodAfter,
                caloriesBurned: s.caloriesBurned,
                pausedTimes: s.pausedTimes,
                completedAt: s.completedAt || Date.now(),
              });
            }
            console.log('[UnifiedDB] Migrated breathing sessions');
          }
        } catch (e) {
          console.warn('[UnifiedDB] Breathing migration error:', e);
        }
      }

      // Migrate mindfulness sessions
      const mindStr = await AsyncStorage.getItem('mindfulness_sessions');
      if (mindStr) {
        try {
          const sessions = JSON.parse(mindStr);
          if (Array.isArray(sessions)) {
            for (const s of sessions.slice(-50)) {
              await this.saveMindfulnessSession({
                id: s.id || `mind_${s.completedAt || Date.now()}`,
                userId: s.userId || actualUserId || 'unknown',
                type: s.type || 'meditation',
                durationSeconds: s.durationSeconds || s.duration || 0,
                patternName: s.patternName,
                moodBefore: s.moodBefore,
                moodAfter: s.moodAfter,
                stressBefore: s.stressBefore,
                stressAfter: s.stressAfter,
                notes: s.notes,
                completedAt: s.completedAt || Date.now(),
              });
            }
            console.log('[UnifiedDB] Migrated mindfulness sessions');
          }
        } catch (e) {
          console.warn('[UnifiedDB] Mindfulness migration error:', e);
        }
      }

      // Migrate journal entries saved locally by the journal screens
      const journalStr = await AsyncStorage.getItem('journalEntries');
      if (journalStr) {
        try {
          const entries = JSON.parse(journalStr);
          if (Array.isArray(entries)) {
            for (const entry of entries.slice(-100)) {
              const createdAt = entry.createdAt
                ? new Date(entry.createdAt).getTime()
                : Date.now();
              const journalType = entry.journalType ||
                (entry.type === 'gratitude' ? 'gratitude'
                  : entry.type === 'advanced' ? 'advanced'
                    : entry.type === 'therapeutic' ? 'therapeutic'
                      : 'standard');

              await this.saveJournalIndex({
                id: entry.id || `journal_${createdAt}`,
                userId: entry.userId || actualUserId || 'unknown',
                journalType,
                title: entry.title,
                contentPreview: entry.contentPreview || entry.content?.substring(0, 500) || '',
                mood: entry.mood != null ? String(entry.mood) : undefined,
                wordCount: entry.wordCount,
                createdAt,
              });
            }
            console.log('[UnifiedDB] Migrated journal entries');
          }
        } catch (e) {
          console.warn('[UnifiedDB] Journal migration error:', e);
        }
      }

      await AsyncStorage.setItem('sqlite_migration_v1', 'done');
      console.log('[UnifiedDB] Migration complete');
    } catch (error) {
      console.error('[UnifiedDB] Migration error:', error);
    }
  }

  /**
   * One-time backfill for installs that already completed the original SQLite
   * migration before journal/therapeutic entries were copied into journal_index.
   */
  private async backfillLocalJournalIndexes(): Promise<void> {
    try {
      const migrated = await AsyncStorage.getItem('sqlite_migration_v2_local_journals');
      if (migrated === 'done') return;

      const actualUserId = await getUserId();
      if (!actualUserId) {
        console.log('[UnifiedDB] Skipping local journal backfill — no userId yet');
        return;
      }

      console.log('[UnifiedDB] Backfilling local journal indexes...');

      const genericJournalStr = await AsyncStorage.getItem('journalEntries');
      if (genericJournalStr) {
        try {
          const entries = JSON.parse(genericJournalStr);
          if (Array.isArray(entries)) {
            for (const entry of entries.slice(-100)) {
              const createdAt = entry.createdAt
                ? new Date(entry.createdAt).getTime()
                : Date.now();
              const journalType = entry.journalType ||
                (entry.type === 'gratitude' ? 'gratitude'
                  : entry.type === 'advanced' ? 'advanced'
                    : entry.type === 'therapeutic' ? 'therapeutic'
                      : 'standard');

              await this.saveJournalIndex({
                id: entry.id || `journal_${createdAt}`,
                userId: entry.userId || actualUserId,
                journalType,
                title: entry.title,
                contentPreview: entry.contentPreview || entry.content?.substring(0, 500) || '',
                mood: entry.mood != null ? String(entry.mood) : undefined,
                therapyCategory: entry.therapyCategory || entry.category,
                wordCount: entry.wordCount,
                createdAt,
              });
            }
          }
        } catch (e) {
          console.warn('[UnifiedDB] Generic journal backfill error:', e);
        }
      }

      const therapeuticStr = await AsyncStorage.getItem('therapeutic_journal_entries');
      if (therapeuticStr) {
        try {
          const entries = JSON.parse(therapeuticStr);
          if (Array.isArray(entries)) {
            for (const entry of entries.slice(-100)) {
              const completedAt = entry.completedAt
                ? new Date(entry.completedAt).getTime()
                : Date.now();

              const responsePreview = entry.responses
                ? Object.keys(entry.responses)
                    .sort((a, b) => parseInt(a, 10) - parseInt(b, 10))
                    .slice(0, 2)
                    .map(key => entry.responses[key])
                    .filter(Boolean)
                    .join(' ')
                : '';

              const contentPreview = [
                entry.promptTitle ? `Therapy Session: ${entry.promptTitle}` : 'Therapy Session',
                entry.category ? `Category: ${String(entry.category).replace(/_/g, ' ')}` : '',
                entry.moodBefore != null ? `Mood before session: ${entry.moodBefore}/10` : '',
                responsePreview,
              ].filter(Boolean).join('. ').substring(0, 500);

              await this.saveJournalIndex({
                id: entry.id || `therapy_${completedAt}`,
                userId: actualUserId,
                journalType: 'therapeutic',
                title: entry.promptTitle,
                contentPreview,
                therapyCategory: entry.category,
                moodBefore: entry.moodBefore,
                moodAfter: entry.moodAfter,
                wordCount: contentPreview.split(/\s+/).filter((w: string) => w.length > 0).length,
                createdAt: completedAt,
              });
            }
          }
        } catch (e) {
          console.warn('[UnifiedDB] Therapeutic journal backfill error:', e);
        }
      }

      await AsyncStorage.setItem('sqlite_migration_v2_local_journals', 'done');
      console.log('[UnifiedDB] Local journal backfill complete');
    } catch (error) {
      console.warn('[UnifiedDB] Local journal backfill failed:', error);
    }
  }

  // ==================== UTILITY ====================

  /**
   * Get count of records for a table (for data quality checks).
   * Table name is validated against a whitelist to prevent SQL injection.
   */
  async getRecordCount(table: string, userId: string): Promise<number> {
    if (!this.db) return 0;
    if (!(VALID_TABLES as readonly string[]).includes(table)) {
      console.warn(`[UnifiedDB] getRecordCount called with invalid table: ${table}`);
      return 0;
    }

    try {
      const [result] = await this.db.executeSql(
        `SELECT COUNT(*) as count FROM ${table} WHERE user_id = ?`,
        [userId]
      );
      return result.rows.item(0).count;
    } catch {
      return 0;
    }
  }

  /**
   * Delete data older than retentionDays to prevent indefinite DB growth.
   * Called on every initialization.
   */
  private async cleanupOldData(retentionDays: number = 30): Promise<void> {
    if (!this.db) return;

    try {
      const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
      const cutoffDate = (() => {
        const d = new Date(cutoffMs);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${y}${m}${dd}`;
      })();

      // Timestamp-based tables
      await this.db.executeSql('DELETE FROM activity_log WHERE started_at < ?', [cutoffMs]);
      await this.db.executeSql('DELETE FROM mood_entries WHERE timestamp < ?', [cutoffMs]);
      await this.db.executeSql('DELETE FROM mindfulness_sessions WHERE completed_at < ?', [cutoffMs]);
      await this.db.executeSql('DELETE FROM breathing_sessions WHERE completed_at < ?', [cutoffMs]);
      await this.db.executeSql('DELETE FROM journal_index WHERE created_at < ?', [cutoffMs]);
      await this.db.executeSql('DELETE FROM phq4_assessments WHERE completed_at < ?', [cutoffMs]);

      // Date-string-based tables
      await this.db.executeSql('DELETE FROM daily_features WHERE date < ?', [cutoffDate]);
      await this.db.executeSql('DELETE FROM health_data WHERE date < ?', [cutoffDate]);
      await this.db.executeSql('DELETE FROM phone_usage WHERE date < ?', [cutoffDate]);
      await this.db.executeSql('DELETE FROM predictions WHERE date < ?', [cutoffDate]);
      await this.db.executeSql('DELETE FROM derived_features WHERE date < ?', [cutoffDate]);

      console.log(`[UnifiedDB] Cleaned up data older than ${retentionDays} days`);
    } catch (error) {
      console.warn('[UnifiedDB] Cleanup error:', error);
    }
  }
}

export default UnifiedDatabaseService.getInstance();
export { UnifiedDatabaseService };
