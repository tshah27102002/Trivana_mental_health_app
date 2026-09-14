/**
 * Smart Sleep Tracker
 * Automatically detects sleep patterns from phone usage, with fallback to health APIs
 * Uses intelligent analysis of phone unlock patterns to infer sleep/wake times
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import ImprovedUnlockTracker from './ImprovedUnlockTracker';

interface SleepSession {
  id: string;
  date: string; // YYYYMMDD
  sleepStart: number; // Unix timestamp
  sleepEnd: number; // Unix timestamp
  duration: number; // minutes
  sleepStartHour: number; // 0-23
  sleepEndHour: number; // 0-23
  quality: 'excellent' | 'good' | 'fair' | 'poor';
  source: 'phone_usage' | 'healthkit' | 'google_fit' | 'health_connect' | 'manual' | 'inferred';
  confidence: number; // 0-1
  interruptions: number; // Number of times phone was used during sleep
  totalInterruptionTime: number; // Total minutes phone was active during sleep
  metadata: {
    firstUnlockAfterSleep?: number;
    lastUnlockBeforeSleep?: number;
    longestInactivePeriod?: number;
    totalUnlocksDuringDay?: number;
  };
}

interface SleepStats {
  averageSleepDuration: number; // minutes
  averageBedtime: number; // hour (0-23)
  averageWakeTime: number; // hour (0-23)
  sleepConsistency: number; // 0-1 (how consistent sleep schedule is)
  totalNights: number;
  excellentNights: number;
  goodNights: number;
  fairNights: number;
  poorNights: number;
}

class SmartSleepTracker {
  private static instance: SmartSleepTracker;
  private isInitialized = false;
  private userId: string | null = null;

  // Sleep detection parameters
  private readonly MIN_SLEEP_DURATION = 180; // 3 hours minimum
  private readonly MAX_SLEEP_DURATION = 720; // 12 hours maximum
  private readonly TYPICAL_SLEEP_DURATION = 480; // 8 hours typical
  private readonly SLEEP_INTERRUPTION_THRESHOLD = 5; // 5 minutes of usage = interruption
  private readonly INACTIVITY_THRESHOLD = 180; // 3 hours of no usage = likely sleep

  static getInstance(): SmartSleepTracker {
    if (!SmartSleepTracker.instance) {
      SmartSleepTracker.instance = new SmartSleepTracker();
    }
    return SmartSleepTracker.instance;
  }

  async initialize(userId: string): Promise<void> {
    if (this.isInitialized) return;

    this.userId = userId;
    this.isInitialized = true;
    console.log('😴 Smart Sleep Tracker initialized');
  }

  /**
   * Detect sleep for a specific date using phone usage patterns
   */
  async detectSleepForDate(date: string): Promise<SleepSession | null> {
    try {
      console.log(`\n😴 ═══════════════════════════════════════════════════════`);
      console.log(`😴 DETECTING SLEEP FOR ${date}`);
      console.log(`😴 ═══════════════════════════════════════════════════════\n`);

      // Get phone unlock data for the date and surrounding period
      const unlockData = await this.getUnlockDataForSleep(date);

      if (!unlockData || unlockData.length < 2) {
        console.log('⚠️ Insufficient unlock data for sleep (need at least 2 points)');
        return null;
      }

      const sleepPeriod = this.analyzeSleepPeriod(unlockData, date);

      if (!sleepPeriod) {
        console.log('⚠️ Could not detect sleep period from phone usage');
        return null;
      }

      // Calculate sleep quality based on interruptions
      const quality = this.calculateSleepQuality(
        sleepPeriod.duration,
        sleepPeriod.interruptions,
        sleepPeriod.totalInterruptionTime
      );

      const sleepSession: SleepSession = {
        id: `sleep_${date}`,
        date,
        sleepStart: sleepPeriod.startTime,
        sleepEnd: sleepPeriod.endTime,
        duration: sleepPeriod.duration,
        sleepStartHour: new Date(sleepPeriod.startTime).getHours(),
        sleepEndHour: new Date(sleepPeriod.endTime).getHours(),
        quality,
        source: 'phone_usage',
        confidence: sleepPeriod.confidence,
        interruptions: sleepPeriod.interruptions,
        totalInterruptionTime: sleepPeriod.totalInterruptionTime,
        metadata: {
          firstUnlockAfterSleep: sleepPeriod.firstUnlockAfterSleep,
          lastUnlockBeforeSleep: sleepPeriod.lastUnlockBeforeSleep,
          longestInactivePeriod: sleepPeriod.longestInactivePeriod,
          totalUnlocksDuringDay: unlockData.length,
        },
      };

      // Save sleep session
      await this.saveSleepSession(sleepSession);

      console.log('✅ Sleep detected:');
      console.log(`   Bedtime: ${this.formatTime(sleepPeriod.startTime)}`);
      console.log(`   Wake time: ${this.formatTime(sleepPeriod.endTime)}`);
      console.log(`   Duration: ${(sleepPeriod.duration / 60).toFixed(1)} hours`);
      console.log(`   Quality: ${quality}`);
      console.log(`   Confidence: ${(sleepPeriod.confidence * 100).toFixed(0)}%`);
      console.log(`   Interruptions: ${sleepPeriod.interruptions}`);

      return sleepSession;

    } catch (error) {
      console.error('❌ Error detecting sleep:', error);
      return null;
    }
  }

  /**
   * Get unlock data relevant for sleep detection
   */
  private async getUnlockDataForSleep(date: string): Promise<Array<{ timestamp: number; durationMs: number }>> {
    try {
      // Get unlock data from the previous evening through the next morning
      // e.g., for 2025-01-15, get data from 2025-01-14 18:00 to 2025-01-15 14:00

      const targetDate = this.parseDate(date);
      const previousDay = new Date(targetDate);
      previousDay.setDate(previousDay.getDate() - 1);

      const startTime = new Date(previousDay);
      startTime.setHours(18, 0, 0, 0); // 6 PM previous day

      const endTime = new Date(targetDate);
      endTime.setHours(14, 0, 0, 0); // 2 PM target day

      // Get unlock events from ImprovedUnlockTracker
      const unlockHistory = await ImprovedUnlockTracker.getUnlockHistory(
        Math.floor(startTime.getTime()),
        Math.floor(endTime.getTime())
      );

      if (!unlockHistory || unlockHistory.length === 0) {
        console.log('⚠️ No unlock data available from service');
        return [];
      }

      console.log(`📱 Found ${unlockHistory.length} unlock events`);
      // screenTime is milliseconds (session length), used as end offset from timestamp
      return unlockHistory.map(event => ({
        timestamp: event.timestamp,
        durationMs: event.screenTime || 0,
      }));

    } catch (error) {
      console.error('❌ Error getting unlock data:', error);
      return [];
    }
  }

  /**
   * Analyze unlock patterns to find the sleep period.
   * Unlock `durationMs` is screen time in milliseconds (same units as ImprovedUnlockTracker).
   * Gap between sessions = time from end of screen use to next unlock timestamp.
   */
  private analyzeSleepPeriod(
    unlocks: Array<{ timestamp: number; durationMs: number }>,
    _date: string
  ): {
    startTime: number;
    endTime: number;
    duration: number;
    confidence: number;
    interruptions: number;
    totalInterruptionTime: number;
    firstUnlockAfterSleep: number;
    lastUnlockBeforeSleep: number;
    longestInactivePeriod: number;
  } | null {
    if (unlocks.length < 2) {
      return null;
    }

    const sorted = [...unlocks].sort((a, b) => a.timestamp - b.timestamp);

    type Gap = { gapMs: number; gapStartMs: number; gapEndMs: number; nightCandidate: boolean };

    const gaps: Gap[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const cur = sorted[i];
      const next = sorted[i + 1];
      const sessionEndMs = cur.timestamp + cur.durationMs;
      const gapMs = next.timestamp - sessionEndMs;
      if (gapMs <= 0 || !isFinite(gapMs)) {
        continue;
      }
      const gapStartMs = sessionEndMs;
      const gapEndMs = next.timestamp;
      const startH = new Date(gapStartMs).getHours();
      const nightCandidate = startH >= 20 || startH <= 6;
      gaps.push({ gapMs, gapStartMs, gapEndMs, nightCandidate });
    }

    if (gaps.length === 0) {
      return null;
    }

    const minMs = this.MIN_SLEEP_DURATION * 60 * 1000;
    const nightGaps = gaps.filter(g => g.gapMs >= minMs && g.nightCandidate);
    const pool = nightGaps.length > 0 ? nightGaps : gaps.filter(g => g.gapMs >= minMs);
    if (pool.length === 0) {
      console.log('⚠️ No gap long enough to count as sleep');
      return null;
    }

    const best = pool.reduce((a, b) => (a.gapMs >= b.gapMs ? a : b));
    const sleepStart = best.gapStartMs;
    const sleepEnd = best.gapEndMs;
    let sleepDurationMin = (sleepEnd - sleepStart) / 60000;
    sleepDurationMin = Math.min(sleepDurationMin, this.MAX_SLEEP_DURATION);

    if (sleepDurationMin < this.MIN_SLEEP_DURATION) {
      return null;
    }

    const unlocksBeforeSleep = sorted.filter(u => u.timestamp < sleepStart);
    const unlocksDuringSleep = sorted.filter(u => u.timestamp >= sleepStart && u.timestamp <= sleepEnd);
    const unlocksAfterSleep = sorted.filter(u => u.timestamp > sleepEnd);

    const interruptions = unlocksDuringSleep.length;
    const totalInterruptionTimeMin = unlocksDuringSleep.reduce(
      (sum, u) => sum + u.durationMs / 60000,
      0
    );

    const durationScore = 1 - Math.abs(sleepDurationMin - this.TYPICAL_SLEEP_DURATION) / this.TYPICAL_SLEEP_DURATION;
    const contextScore = Math.min((unlocksBeforeSleep.length + unlocksAfterSleep.length) / 10, 1);
    const sleepStartHour = new Date(sleepStart).getHours();
    const timeOfDayScore = sleepStartHour >= 20 || sleepStartHour <= 6 ? 1 : 0.5;
    const confidence = (durationScore * 0.5) + (contextScore * 0.3) + (timeOfDayScore * 0.2);

    return {
      startTime: sleepStart,
      endTime: sleepEnd,
      duration: Math.round(sleepDurationMin),
      confidence: Math.max(0, Math.min(1, confidence)),
      interruptions,
      totalInterruptionTime: Math.round(totalInterruptionTimeMin),
      firstUnlockAfterSleep: unlocksAfterSleep.length > 0 ? unlocksAfterSleep[0].timestamp : sleepEnd,
      lastUnlockBeforeSleep:
        unlocksBeforeSleep.length > 0 ? unlocksBeforeSleep[unlocksBeforeSleep.length - 1].timestamp : sleepStart,
      longestInactivePeriod: Math.round(best.gapMs / 60000),
    };
  }

  /**
   * Calculate sleep quality based on duration and interruptions
   */
  private calculateSleepQuality(
    duration: number,
    interruptions: number,
    totalInterruptionTime: number
  ): 'excellent' | 'good' | 'fair' | 'poor' {

    const durationHours = duration / 60;

    // Excellent: 7-9 hours, 0-1 interruptions, <5 min interruption time
    if (durationHours >= 7 && durationHours <= 9 && interruptions <= 1 && totalInterruptionTime < 5) {
      return 'excellent';
    }

    // Good: 6-10 hours, 0-3 interruptions, <15 min interruption time
    if (durationHours >= 6 && durationHours <= 10 && interruptions <= 3 && totalInterruptionTime < 15) {
      return 'good';
    }

    // Fair: 5-11 hours, 0-5 interruptions, <30 min interruption time
    if (durationHours >= 5 && durationHours <= 11 && interruptions <= 5 && totalInterruptionTime < 30) {
      return 'fair';
    }

    // Poor: everything else
    return 'poor';
  }

  /**
   * Save sleep session to storage
   */
  private async saveSleepSession(session: SleepSession): Promise<void> {
    try {
      const key = `sleep_sessions_${this.userId}`;
      const stored = await AsyncStorage.getItem(key);
      const sessions: SleepSession[] = stored ? JSON.parse(stored) : [];

      // Remove any existing session for this date
      const filteredSessions = sessions.filter(s => s.date !== session.date);

      // Add new session
      filteredSessions.unshift(session);

      // Keep only last 90 days
      if (filteredSessions.length > 90) {
        filteredSessions.splice(90);
      }

      await AsyncStorage.setItem(key, JSON.stringify(filteredSessions));
      console.log('💾 Sleep session saved');

    } catch (error) {
      console.error('❌ Error saving sleep session:', error);
    }
  }

  /**
   * Get sleep session for a specific date
   */
  async getSleepSession(date: string): Promise<SleepSession | null> {
    try {
      const key = `sleep_sessions_${this.userId}`;
      const stored = await AsyncStorage.getItem(key);
      const sessions: SleepSession[] = stored ? JSON.parse(stored) : [];

      return sessions.find(s => s.date === date) || null;

    } catch (error) {
      console.error('❌ Error getting sleep session:', error);
      return null;
    }
  }

  /**
   * Get sleep sessions for date range
   */
  async getSleepSessions(days: number = 7): Promise<SleepSession[]> {
    try {
      const key = `sleep_sessions_${this.userId}`;
      const stored = await AsyncStorage.getItem(key);
      const sessions: SleepSession[] = stored ? JSON.parse(stored) : [];

      return sessions.slice(0, days);

    } catch (error) {
      console.error('❌ Error getting sleep sessions:', error);
      return [];
    }
  }

  /**
   * Calculate sleep statistics
   */
  async getSleepStats(days: number = 30): Promise<SleepStats> {
    try {
      const sessions = await this.getSleepSessions(days);

      if (sessions.length === 0) {
        return {
          averageSleepDuration: 0,
          averageBedtime: 0,
          averageWakeTime: 0,
          sleepConsistency: 0,
          totalNights: 0,
          excellentNights: 0,
          goodNights: 0,
          fairNights: 0,
          poorNights: 0,
        };
      }

      const avgDuration = sessions.reduce((sum, s) => sum + s.duration, 0) / sessions.length;
      const avgBedtime = sessions.reduce((sum, s) => sum + s.sleepStartHour, 0) / sessions.length;
      const avgWakeTime = sessions.reduce((sum, s) => sum + s.sleepEndHour, 0) / sessions.length;

      // Calculate consistency (standard deviation of bedtimes)
      const bedtimeVariance = sessions.reduce(
        (sum, s) => sum + Math.pow(s.sleepStartHour - avgBedtime, 2),
        0
      ) / sessions.length;
      const bedtimeStdDev = Math.sqrt(bedtimeVariance);
      const consistency = Math.max(0, 1 - (bedtimeStdDev / 6)); // Normalize to 0-1

      const excellentNights = sessions.filter(s => s.quality === 'excellent').length;
      const goodNights = sessions.filter(s => s.quality === 'good').length;
      const fairNights = sessions.filter(s => s.quality === 'fair').length;
      const poorNights = sessions.filter(s => s.quality === 'poor').length;

      return {
        averageSleepDuration: Math.round(avgDuration),
        averageBedtime: Math.round(avgBedtime),
        averageWakeTime: Math.round(avgWakeTime),
        sleepConsistency: Math.round(consistency * 100) / 100,
        totalNights: sessions.length,
        excellentNights,
        goodNights,
        fairNights,
        poorNights,
      };

    } catch (error) {
      console.error('❌ Error calculating sleep stats:', error);
      return {
        averageSleepDuration: 0,
        averageBedtime: 0,
        averageWakeTime: 0,
        sleepConsistency: 0,
        totalNights: 0,
        excellentNights: 0,
        goodNights: 0,
        fairNights: 0,
        poorNights: 0,
      };
    }
  }

  /**
   * Get sleep data in ML model format
   */
  async getSleepDataForMLModel(date: string): Promise<{
    sleep_duration: number;
    sleep_start: number;
    sleep_end: number;
  }> {
    const session = await this.getSleepSession(date);

    if (session) {
      return {
        sleep_duration: session.duration,
        sleep_start: session.sleepStartHour,
        sleep_end: session.sleepEndHour,
      };
    }

    return {
      sleep_duration: 0,
      sleep_start: 0,
      sleep_end: 0,
    };
  }

  /**
   * Detect sleep for yesterday (called daily)
   */
  async detectYesterdaysSleep(): Promise<SleepSession | null> {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = this.formatDate(yesterday);

    return await this.detectSleepForDate(dateStr);
  }

  /**
   * Backfill sleep data for past days
   */
  async backfillSleepData(days: number = 7): Promise<void> {
    console.log(`\n🔄 Backfilling sleep data for past ${days} days...`);

    for (let i = 1; i <= days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = this.formatDate(date);

      // Check if we already have data for this date
      const existing = await this.getSleepSession(dateStr);
      if (existing) {
        console.log(`⏭️  ${dateStr}: Already have data`);
        continue;
      }

      // Detect sleep for this date
      await this.detectSleepForDate(dateStr);

      // Small delay to avoid overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log('✅ Sleep data backfill complete');
  }

  // Helper methods

  private parseDate(dateStr: string): Date {
    // Parse YYYYMMDD format
    const year = parseInt(dateStr.substring(0, 4));
    const month = parseInt(dateStr.substring(4, 6)) - 1;
    const day = parseInt(dateStr.substring(6, 8));
    return new Date(year, month, day);
  }

  private formatDate(date: Date): string {
    // Format as YYYYMMDD
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }
}

export default SmartSleepTracker.getInstance();
export { SmartSleepTracker, SleepSession, SleepStats };
