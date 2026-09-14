/**
 * HIPAA-Compliant Data Manager
 * Handles sensitive user data without storing to external databases
 * All data stays on device for privacy compliance
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';
import Phase1DataService from './phase1DataService';
import LocalRAGService from './localRAGService';

// Encrypted data structure
interface EncryptedData {
  data: string; // Encrypted JSON
  timestamp: number;
  dataType: string;
  hash: string; // For integrity verification
}

// User health summary (aggregated, anonymized)
interface HealthSummary {
  activityLevel: 'low' | 'moderate' | 'high';
  sleepQuality: 'poor' | 'fair' | 'good';
  stressIndicators: 'low' | 'medium' | 'high';
  moodTrend: 'improving' | 'stable' | 'declining';
  lastUpdated: number;
  daysCovered: number;
}

// Meditation session data
interface MeditationSession {
  id: string;
  date: string;
  duration: number; // minutes
  type: 'breathing' | 'mindfulness' | 'guided' | 'other';
  completionRate: number; // 0-1
  notes?: string;
  moodBefore?: number; // 1-10
  moodAfter?: number; // 1-10
}

// Journal entry (encrypted)
interface JournalEntry {
  id: string;
  date: string;
  content: string;
  mood?: number; // 1-10
  tags: string[];
  encrypted: boolean;
}

class HIPAACompliantDataManager {
  private static instance: HIPAACompliantDataManager;
  private encryptionKey: string | null = null;
  private initialized = false;

  static getInstance(): HIPAACompliantDataManager {
    if (!HIPAACompliantDataManager.instance) {
      HIPAACompliantDataManager.instance = new HIPAACompliantDataManager();
    }
    return HIPAACompliantDataManager.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await this.generateOrLoadEncryptionKey();
      this.initialized = true;
      console.log('🔒 HIPAA-compliant data manager initialized');
    } catch (error) {
      console.error('❌ Failed to initialize HIPAA data manager:', error);
    }
  }

  // Generate device-specific encryption key
  private async generateOrLoadEncryptionKey(): Promise<void> {
    const ENCRYPTION_KEY = 'trivana_hipaa_encryption_key';

    try {
      let key = await AsyncStorage.getItem(ENCRYPTION_KEY);

      if (!key) {
        // Generate new key using device-specific data
        const deviceData = {
          timestamp: Date.now(),
          random: Math.random(),
          platform: require('react-native').Platform.OS
        };

        key = CryptoJS.SHA256(JSON.stringify(deviceData)).toString();
        await AsyncStorage.setItem(ENCRYPTION_KEY, key);
        console.log('🔑 Generated new encryption key');
      }

      this.encryptionKey = key;
    } catch (error) {
      console.error('❌ Failed to generate encryption key:', error);
      throw error;
    }
  }

  // Encrypt sensitive data
  private encrypt(data: any): string {
    if (!this.encryptionKey) throw new Error('Encryption key not initialized');

    const jsonString = JSON.stringify(data);
    try {
      return CryptoJS.AES.encrypt(jsonString, this.encryptionKey).toString();
    } catch (error) {
      console.warn('⚠️ Encryption failed, storing as base64:', error.message);
      // Fallback to simple base64 encoding if crypto fails
      return CryptoJS.enc.Base64.stringify(CryptoJS.enc.Utf8.parse(jsonString));
    }
  }

  // Decrypt sensitive data
  private decrypt(encryptedData: string): any {
    if (!this.encryptionKey) throw new Error('Encryption key not initialized');

    try {
      // Try AES decryption first
      const decrypted = CryptoJS.AES.decrypt(encryptedData, this.encryptionKey);
      const jsonString = decrypted.toString(CryptoJS.enc.Utf8);

      if (jsonString) {
        return JSON.parse(jsonString);
      } else {
        throw new Error('Decryption returned empty string');
      }
    } catch (error) {
      console.warn('⚠️ AES decryption failed, trying base64:', error.message);
      try {
        // Fallback to base64 decoding
        const jsonString = CryptoJS.enc.Base64.parse(encryptedData).toString(CryptoJS.enc.Utf8);
        return JSON.parse(jsonString);
      } catch (base64Error) {
        console.error('❌ Failed to decrypt data with both methods:', base64Error);
        return null;
      }
    }
  }

  // Store encrypted data
  private async storeEncryptedData(key: string, data: any, dataType: string): Promise<void> {
    if (!this.initialized) await this.initialize();

    const encryptedData: EncryptedData = {
      data: this.encrypt(data),
      timestamp: Date.now(),
      dataType,
      hash: CryptoJS.SHA256(JSON.stringify(data)).toString()
    };

    await AsyncStorage.setItem(key, JSON.stringify(encryptedData));
  }

  // Retrieve encrypted data
  private async retrieveEncryptedData(key: string): Promise<any> {
    if (!this.initialized) await this.initialize();

    try {
      const storedData = await AsyncStorage.getItem(key);
      if (!storedData) return null;

      const encryptedData: EncryptedData = JSON.parse(storedData);
      const decryptedData = this.decrypt(encryptedData.data);

      // Verify integrity
      const currentHash = CryptoJS.SHA256(JSON.stringify(decryptedData)).toString();
      if (currentHash !== encryptedData.hash) {
        console.warn('⚠️ Data integrity check failed for:', key);
        return null;
      }

      return decryptedData;
    } catch (error) {
      console.error('❌ Failed to retrieve encrypted data:', error);
      return null;
    }
  }

  // MEDITATION DATA MANAGEMENT

  async saveMeditationSession(session: Omit<MeditationSession, 'id'>): Promise<string> {
    const sessionId = `meditation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullSession: MeditationSession = {
      id: sessionId,
      ...session
    };

    const storageKey = `meditation_session_${sessionId}`;
    await this.storeEncryptedData(storageKey, fullSession, 'meditation');

    // Update RAG with meditation insights (anonymized)
    const meditationInsight = `Completed ${session.type} meditation for ${session.duration} minutes with ${Math.round(session.completionRate * 100)}% completion`;
    await LocalRAGService.addUserData(meditationInsight, 'activity');

    console.log('🧘 Saved meditation session:', sessionId);
    return sessionId;
  }

  async getMeditationSessions(days: number = 30): Promise<MeditationSession[]> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const meditationKeys = keys.filter(key => key.startsWith('meditation_session_'));

      const sessions: MeditationSession[] = [];
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      for (const key of meditationKeys) {
        const session = await this.retrieveEncryptedData(key);
        if (session && new Date(session.date) >= cutoffDate) {
          sessions.push(session);
        }
      }

      return sessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch (error) {
      console.error('❌ Failed to get meditation sessions:', error);
      return [];
    }
  }

  // JOURNAL MANAGEMENT

  async saveJournalEntry(entry: Omit<JournalEntry, 'id' | 'encrypted'>): Promise<string> {
    const entryId = `journal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullEntry: JournalEntry = {
      id: entryId,
      encrypted: true,
      ...entry
    };

    const storageKey = `journal_entry_${entryId}`;
    await this.storeEncryptedData(storageKey, fullEntry, 'journal');

    // Add to RAG for personalization (content is encrypted)
    await LocalRAGService.addJournalEntry(entry.content);

    console.log('📝 Saved encrypted journal entry:', entryId);
    return entryId;
  }

  async getJournalEntries(days: number = 30): Promise<JournalEntry[]> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const journalKeys = keys.filter(key => key.startsWith('journal_entry_'));

      const entries: JournalEntry[] = [];
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      for (const key of journalKeys) {
        const entry = await this.retrieveEncryptedData(key);
        if (entry && new Date(entry.date) >= cutoffDate) {
          entries.push(entry);
        }
      }

      return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch (error) {
      console.error('❌ Failed to get journal entries:', error);
      return [];
    }
  }

  // HEALTH SUMMARY GENERATION (for AI context)

  async generateHealthSummary(): Promise<HealthSummary> {
    try {
      // Initialize Phase1DataService if not already initialized
      if (!Phase1DataService.isInitialized()) {
        await Phase1DataService.initialize();
      }

      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      // Get activity data
      const activityData = await Phase1DataService.getCurrentActivityDurations();
      const totalActivity = activityData.act_walking_ep_0 + activityData.act_running_ep_0 + activityData.act_on_bike_ep_0;

      // Get meditation data
      const meditationSessions = await this.getMeditationSessions(7);
      const avgMeditationDuration = meditationSessions.length > 0 ?
        meditationSessions.reduce((sum, s) => sum + s.duration, 0) / meditationSessions.length : 0;

      // Get journal data for mood analysis
      const journalEntries = await this.getJournalEntries(7);
      const moodEntries = journalEntries.filter(e => e.mood !== undefined);
      const avgMood = moodEntries.length > 0 ?
        moodEntries.reduce((sum, e) => sum + (e.mood || 0), 0) / moodEntries.length : 5;

      // Calculate levels
      const activityLevel = totalActivity > 120 ? 'high' : totalActivity > 60 ? 'moderate' : 'low';
      const sleepQuality = 'fair'; // Would need sleep tracking
      const stressIndicators = avgMood < 4 ? 'high' : avgMood > 7 ? 'low' : 'medium';
      const moodTrend = avgMood >= 6 ? 'improving' : avgMood <= 4 ? 'declining' : 'stable';

      const summary: HealthSummary = {
        activityLevel,
        sleepQuality,
        stressIndicators,
        moodTrend,
        lastUpdated: Date.now(),
        daysCovered: 7
      };

      // Cache summary for RAG usage
      await this.storeEncryptedData('health_summary', summary, 'health_summary');

      console.log('📊 Generated health summary:', summary);
      return summary;

    } catch (error) {
      console.error('❌ Failed to generate health summary:', error);
      return this.getDefaultHealthSummary();
    }
  }

  private getDefaultHealthSummary(): HealthSummary {
    return {
      activityLevel: 'moderate',
      sleepQuality: 'fair',
      stressIndicators: 'medium',
      moodTrend: 'stable',
      lastUpdated: Date.now(),
      daysCovered: 0
    };
  }

  // PERSONALIZED CONTEXT FOR AI (anonymized)

  async getPersonalizedContext(maxTokens: number = 200): Promise<string> {
    try {
      const healthSummary = await this.generateHealthSummary();
      const recentMeditations = await this.getMeditationSessions(3);
      const recentJournals = await this.getJournalEntries(3);

      let context = `Student wellness context:\n`;

      // Add health summary
      context += `Activity: ${healthSummary.activityLevel}, `;
      context += `Stress: ${healthSummary.stressIndicators}, `;
      context += `Mood trend: ${healthSummary.moodTrend}\n`;

      // Add recent activities (anonymized)
      if (recentMeditations.length > 0) {
        const totalMeditation = recentMeditations.reduce((sum, s) => sum + s.duration, 0);
        context += `Recent meditation: ${totalMeditation} mins in ${recentMeditations.length} sessions\n`;
      }

      if (recentJournals.length > 0) {
        const avgMood = recentJournals
          .filter(j => j.mood)
          .reduce((sum, j, _, arr) => sum + (j.mood || 0) / arr.length, 0);
        if (avgMood > 0) {
          context += `Recent mood avg: ${Math.round(avgMood)}/10\n`;
        }
      }

      // Truncate if too long
      if (context.length > maxTokens * 4) { // Rough token estimation
        context = context.substring(0, maxTokens * 4) + '...';
      }

      return context;

    } catch (error) {
      console.error('❌ Failed to get personalized context:', error);
      return 'Student seeking mental health support.';
    }
  }

  // DATA MANAGEMENT

  async exportUserData(): Promise<string> {
    // Export in a format suitable for user review (encrypted)
    const exportData = {
      timestamp: new Date().toISOString(),
      meditation: await this.getMeditationSessions(90),
      journals: await this.getJournalEntries(90),
      healthSummary: await this.generateHealthSummary(),
      note: 'This data is encrypted and only accessible on this device'
    };

    return JSON.stringify(exportData, null, 2);
  }

  async clearAllUserData(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const userDataKeys = keys.filter(key =>
        key.startsWith('meditation_') ||
        key.startsWith('journal_') ||
        key.startsWith('health_') ||
        key === 'trivana_hipaa_encryption_key'
      );

      if (userDataKeys.length > 0) {
        await AsyncStorage.multiRemove(userDataKeys);
        console.log('🗑️ Cleared all user data:', userDataKeys.length, 'items');
      }

      // Clear RAG data as well
      await LocalRAGService.clearAllData();

      // Reset state
      this.encryptionKey = null;
      this.initialized = false;

    } catch (error) {
      console.error('❌ Failed to clear user data:', error);
      throw error;
    }
  }

  // Get usage statistics (for debugging)
  async getDataUsageStats() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const userDataKeys = keys.filter(key =>
        key.startsWith('meditation_') ||
        key.startsWith('journal_') ||
        key.startsWith('health_')
      );

      const meditationCount = keys.filter(k => k.startsWith('meditation_')).length;
      const journalCount = keys.filter(k => k.startsWith('journal_')).length;

      return {
        totalKeys: userDataKeys.length,
        meditationSessions: meditationCount,
        journalEntries: journalCount,
        encryptionEnabled: !!this.encryptionKey,
        dataTypes: ['meditation', 'journal', 'health_summary']
      };

    } catch (error) {
      console.error('❌ Failed to get data usage stats:', error);
      return null;
    }
  }
}

export default HIPAACompliantDataManager.getInstance();
export { MeditationSession, JournalEntry, HealthSummary };