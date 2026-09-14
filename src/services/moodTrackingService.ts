import AsyncStorage from '@react-native-async-storage/async-storage';
import { activityAPI } from './api';
import OnDeviceRAGService from './onDeviceRAGService';
import UnifiedDatabaseService from './UnifiedDatabaseService';
import { getUserId } from '../utils/getUserId';

export interface MoodEntry {
  id: string;
  mood: number; // 1-5 scale
  label: string;
  timestamp: Date;
  notes?: string;
  triggers?: string[];
  location?: string;
  weather?: string;
}

export interface MoodStats {
  averageMood: number;
  moodTrend: 'improving' | 'declining' | 'stable';
  streakDays: number;
  totalEntries: number;
  weeklyAverage: number;
  monthlyAverage: number;
  mostCommonMood: number;
  moodDistribution: { [key: number]: number };
}

class MoodTrackingService {
  private storageKey = 'mood_entries';
  private lastMoodKey = 'last_mood_entry';

  async recordMood(mood: number, notes?: string): Promise<{ success: boolean; data?: any; rewards?: any }> {
    try {
      const moodLabels = ['Struggling', 'Low', 'Okay', 'Good', 'Great'];
      const moodEntry: MoodEntry = {
        id: Date.now().toString(),
        mood,
        label: moodLabels[mood - 1],
        timestamp: new Date(),
        notes,
      };

      // Store locally first (optimistic update)
      await this.storeLocalMoodEntry(moodEntry);

      // Store last mood entry
      await AsyncStorage.setItem(this.lastMoodKey, JSON.stringify(moodEntry));

      // Sync with backend - backend handles ALL reward logic
      try {
        const response = await activityAPI.recordMood({
          mood,
          timestamp: moodEntry.timestamp.toISOString(),
          notes: notes || `Feeling ${moodEntry.label}`
        });

        // Check if response exists and has data
        if (response && (response.success || response.data)) {
          // Backend returns rewards data
          return {
            success: true,
            data: { ...moodEntry, synced: true },
            rewards: response.data?.rewards || response.rewards // Contains gemsEarned, xpEarned, etc.
          };
        }

        // If response doesn't have expected format, still return success with local data
        console.warn('⚠️ Mood synced but unexpected response format:', response);
        return {
          success: true,
          data: { ...moodEntry, synced: true },
          rewards: null
        };
      } catch (error: any) {
        console.warn('Failed to sync mood with backend:', error.message);
        // Don't throw error - return success with local save but mark as unsynced
        return {
          success: true,
          data: { ...moodEntry, synced: false },
          rewards: null
        };
      }
    } catch (error: any) {
      console.warn('Failed to record mood:', error);
      throw error; // Propagate error to caller
    }
  }

  async getMoodHistory(days: number = 30): Promise<MoodEntry[]> {
    try {
      const stored = await AsyncStorage.getItem(this.storageKey);
      if (!stored) return [];

      const allEntries: MoodEntry[] = JSON.parse(stored);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      return allEntries
        .filter(entry => new Date(entry.timestamp) >= cutoffDate)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    } catch (error) {
      console.warn('Failed to get mood history:', error);
      return [];
    }
  }

  async getMoodStats(days: number = 30): Promise<MoodStats> {
    const entries = await this.getMoodHistory(days);

    if (entries.length === 0) {
      return {
        averageMood: 3,
        moodTrend: 'stable',
        streakDays: 0,
        totalEntries: 0,
        weeklyAverage: 3,
        monthlyAverage: 3,
        mostCommonMood: 3,
        moodDistribution: {}
      };
    }

    // Calculate average mood
    const averageMood = entries.reduce((sum, entry) => sum + entry.mood, 0) / entries.length;

    // Calculate trend (compare first half vs second half)
    const midPoint = Math.floor(entries.length / 2);
    const recentHalf = entries.slice(0, midPoint);
    const olderHalf = entries.slice(midPoint);

    const recentAvg = recentHalf.reduce((sum, entry) => sum + entry.mood, 0) / recentHalf.length;
    const olderAvg = olderHalf.reduce((sum, entry) => sum + entry.mood, 0) / olderHalf.length;

    let moodTrend: 'improving' | 'declining' | 'stable' = 'stable';
    if (recentAvg > olderAvg + 0.3) moodTrend = 'improving';
    else if (recentAvg < olderAvg - 0.3) moodTrend = 'declining';

    // Calculate streak
    const streakDays = this.calculateMoodStreak(entries);

    // Calculate weekly and monthly averages
    const weeklyEntries = entries.filter(entry =>
      new Date(entry.timestamp) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    );
    const weeklyAverage = weeklyEntries.length > 0
      ? weeklyEntries.reduce((sum, entry) => sum + entry.mood, 0) / weeklyEntries.length
      : averageMood;

    // Mood distribution
    const moodDistribution: { [key: number]: number } = {};
    entries.forEach(entry => {
      moodDistribution[entry.mood] = (moodDistribution[entry.mood] || 0) + 1;
    });

    // Most common mood
    const mostCommonMood = Object.entries(moodDistribution)
      .reduce((a, b) => moodDistribution[parseInt(a[0])] > moodDistribution[parseInt(b[0])] ? a : b)[0];

    return {
      averageMood: Math.round(averageMood * 10) / 10,
      moodTrend,
      streakDays,
      totalEntries: entries.length,
      weeklyAverage: Math.round(weeklyAverage * 10) / 10,
      monthlyAverage: Math.round(averageMood * 10) / 10,
      mostCommonMood: parseInt(mostCommonMood),
      moodDistribution
    };
  }

  async getLastMoodEntry(): Promise<MoodEntry | null> {
    try {
      const stored = await AsyncStorage.getItem(this.lastMoodKey);
      if (!stored) return null;

      const entry = JSON.parse(stored);
      return {
        ...entry,
        timestamp: new Date(entry.timestamp)
      };
    } catch (error) {
      console.warn('Failed to get last mood entry:', error);
      return null;
    }
  }

  async getTodaysMoodEntry(): Promise<MoodEntry | null> {
    const lastEntry = await this.getLastMoodEntry();
    if (!lastEntry) return null;

    const today = new Date();
    const entryDate = new Date(lastEntry.timestamp);

    return this.isSameDay(today, entryDate) ? lastEntry : null;
  }

  private async storeLocalMoodEntry(entry: MoodEntry): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(this.storageKey);
      const entries: MoodEntry[] = stored ? JSON.parse(stored) : [];

      entries.unshift(entry);

      // Keep only last 100 entries to manage storage
      const trimmedEntries = entries.slice(0, 100);

      await AsyncStorage.setItem(this.storageKey, JSON.stringify(trimmedEntries));

      // Fetch userId once for both SQLite and RAG
      const userId = await getUserId();

      // Save to SQLite for DataContextBuilder + DataSummarizationService
      try {
        if (userId) {
          await UnifiedDatabaseService.saveMoodEntry({
            id: entry.id,
            userId,
            mood: entry.mood,
            label: entry.label,
            notes: entry.notes,
            triggers: entry.triggers,
            timestamp: new Date(entry.timestamp).getTime(),
          });
        }
      } catch (dbError) {
        console.warn('Failed to save mood to SQLite:', dbError);
      }

      // ✅ INDEX TO RAG VECTOR STORE (fire-and-forget — must not block the UI)
      const ragContent = `Mood Entry: ${entry.label} (${entry.mood}/5)
${entry.notes ? `Notes: ${entry.notes}` : ''}
${entry.triggers ? `Triggers: ${entry.triggers.join(', ')}` : ''}
Date: ${new Date(entry.timestamp).toLocaleDateString()}`;

      OnDeviceRAGService.addDocument(
        ragContent,
        'mood',
        `mood_${entry.id}`,
        ['mood', 'emotion', entry.label.toLowerCase()],
        true,
        userId || undefined
      ).catch(ragError => {
        console.error('⚠️ Failed to index mood to RAG:', ragError);
      });
    } catch (error) {
      console.warn('Failed to store mood entry locally:', error);
    }
  }

  private calculateMoodStreak(entries: MoodEntry[]): number {
    if (entries.length === 0) return 0;

    let streak = 0;
    const today = new Date();
    let currentDate = new Date(today);

    // Check each day backwards from today
    for (let i = 0; i < 30; i++) {
      const hasEntryToday = entries.some(entry =>
        this.isSameDay(new Date(entry.timestamp), currentDate)
      );

      if (hasEntryToday) {
        streak++;
      } else {
        // No entry on this day — streak is broken
        break;
      }

      currentDate.setDate(currentDate.getDate() - 1);
    }

    return streak;
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate();
  }

  async syncWithBackend(): Promise<void> {
    try {
      // Get unsync'd entries and sync them
      const entries = await this.getMoodHistory(7);
      const unsyncedEntries = entries.filter(entry => !(entry as any).synced);

      for (const entry of unsyncedEntries) {
        try {
          await activityAPI.recordMood({
            mood: entry.mood,
            timestamp: entry.timestamp.toISOString(),
            notes: entry.notes || `Feeling ${entry.label}`
          });
        } catch (error) {
          console.warn('Failed to sync mood entry:', entry.id);
        }
      }
    } catch (error) {
      console.warn('Failed to sync mood entries:', error);
    }
  }
}

export const moodTrackingService = new MoodTrackingService();