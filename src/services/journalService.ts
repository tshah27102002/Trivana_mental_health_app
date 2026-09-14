import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from './apiService';
import { pointsService } from './pointsService';
import { toastService } from './toastService';

// Types
export interface JournalEntry {
  _id?: string;
  title: string;
  content: string;
  mood: MoodType;
  moodIntensity: number;
  emotions?: EmotionType[];
  sleepQuality?: number;
  energyLevel?: number;
  stressLevel?: number;
  category: CategoryType;
  tags: string[];
  isPrivate: boolean;
  location?: {
    type: 'Point';
    coordinates: [number, number];
    address?: string;
    city?: string;
    country?: string;
  };
  weather?: {
    condition: WeatherCondition;
    temperature?: number;
    description?: string;
  };
  attachments?: AttachmentType[];
  aiAnalysis?: {
    sentimentScore: number;
    keyThemes: Array<{
      theme: string;
      confidence: number;
    }>;
    moodTrend: 'improving' | 'stable' | 'declining' | 'mixed';
    suggestedActions: string[];
    riskFactors: Array<{
      factor: RiskFactor;
      severity: 'low' | 'medium' | 'high';
    }>;
    processedAt: Date;
  };
  reminderDate?: Date;
  wordCount: number;
  writingTime: number;
  editCount: number;
  isCompleted: boolean;
  isDraft: boolean;
  isFavorite: boolean;
  isArchived: boolean;
  entryDate: Date;
  lastEditedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  
  // Virtual fields
  estimatedReadingTime: number;
  entryAge: string;
  moodDescription: string;
}

export type MoodType = 
  | 'very-sad' 
  | 'sad' 
  | 'neutral' 
  | 'happy' 
  | 'very-happy' 
  | 'anxious' 
  | 'stressed' 
  | 'calm' 
  | 'excited' 
  | 'grateful';

export type EmotionType = 
  | 'joy' | 'sadness' | 'anger' | 'fear' | 'surprise' | 'disgust'
  | 'love' | 'gratitude' | 'hope' | 'anxiety' | 'stress' | 'calm'
  | 'excitement' | 'disappointment' | 'pride' | 'shame' | 'guilt'
  | 'relief' | 'loneliness' | 'confidence';

export type CategoryType = 
  | 'daily' 
  | 'reflection' 
  | 'gratitude' 
  | 'goal' 
  | 'challenge' 
  | 'achievement' 
  | 'dream' 
  | 'memory' 
  | 'therapy' 
  | 'other';

export type WeatherCondition = 
  | 'sunny' 
  | 'cloudy' 
  | 'rainy' 
  | 'snowy' 
  | 'stormy' 
  | 'foggy' 
  | 'windy';

export type RiskFactor = 
  | 'depression' 
  | 'anxiety' 
  | 'stress' 
  | 'burnout' 
  | 'isolation' 
  | 'sleep-issues';

export interface AttachmentType {
  type: 'image' | 'audio' | 'video';
  filename: string;
  originalName: string;
  url: string;
  size: number;
  uploadedAt: Date;
}

export interface JournalFilters {
  page?: number;
  limit?: number;
  sortBy?: 'entryDate' | 'createdAt' | 'updatedAt' | 'mood' | 'title' | 'wordCount';
  sortOrder?: 'asc' | 'desc';
  category?: CategoryType;
  mood?: MoodType;
  tags?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  favorites?: boolean;
  archived?: boolean;
}

export interface JournalStats {
  overview: {
    totalEntries: number;
    recentEntries: number;
    averageWordCount: number;
    currentStreak: number;
    longestStreak: number;
  };
  moodDistribution: Array<{
    _id: MoodType;
    count: number;
  }>;
  popularTags: Array<{
    _id: string;
    count: number;
  }>;
  moodTrends: Array<{
    _id: {
      date: string;
      mood: MoodType;
    };
    count: number;
    avgIntensity: number;
  }>;
  periodDays: number;
}

export interface JournalResponse {
  success: boolean;
  data: {
    journal: JournalEntry;
    rewards?: any;
    rewardError?: string;
  };
  message?: string;
}

export interface JournalsResponse {
  success: boolean;
  data: {
    journals: JournalEntry[];
    pagination: {
      currentPage: number;
      totalPages: number;
      totalEntries: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
      limit: number;
    };
  };
}

export interface JournalStatsResponse {
  success: boolean;
  data: JournalStats;
}

// Local storage keys
const STORAGE_KEYS = {
  DRAFTS: 'journal_drafts',
  RECENT_TAGS: 'journal_recent_tags',
  PREFERENCES: 'journal_preferences',
  OFFLINE_QUEUE: 'journal_offline_queue'
};

class JournalService {
  private offlineQueue: JournalEntry[] = [];
  private isOnline = true;

  constructor() {
    this.loadOfflineQueue();
    this.setupNetworkListener();
  }

  // Network status handling
  private setupNetworkListener() {
    // In a real app, you'd use @react-native-netinfo
    // For now, we'll assume online
    this.isOnline = true;
  }

  private async loadOfflineQueue() {
    try {
      const queue = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_QUEUE);
      this.offlineQueue = queue ? JSON.parse(queue) : [];
    } catch (error) {
      console.error('Failed to load offline queue:', error);
    }
  }

  private async saveOfflineQueue() {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_QUEUE, JSON.stringify(this.offlineQueue));
    } catch (error) {
      console.error('Failed to save offline queue:', error);
    }
  }

  // Create journal entry
  async createJournal(journalData: Partial<JournalEntry>): Promise<JournalEntry> {
    try {
      console.log('🔵 [JournalService] createJournal() called');
      console.log('🔵 [JournalService] isOnline:', this.isOnline);
      console.log('🔵 [JournalService] journalData:', { title: journalData.title, hasContent: !!journalData.content });

      if (!this.isOnline) {
        // Save to offline queue
        const offlineEntry: JournalEntry = {
          ...journalData,
          _id: `offline_${Date.now()}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          entryDate: new Date(),
          wordCount: journalData.content?.split(/\s+/).length || 0,
          writingTime: 0,
          editCount: 0,
          isCompleted: true,
          isDraft: false,
          isFavorite: false,
          isArchived: false,
          userId: 'offline',
          estimatedReadingTime: Math.ceil((journalData.content?.split(/\s+/).length || 0) / 200),
          entryAge: 'Today',
          moodDescription: `${journalData.moodIntensity} ${journalData.mood}`
        } as JournalEntry;

        this.offlineQueue.push(offlineEntry);
        await this.saveOfflineQueue();

        // Award points for offline journal entry
        try {
          const pointsResult = await pointsService.awardPoints(
            'Journal Entry',
            'journal',
            `Created journal entry: ${journalData.title || 'Daily reflection'} (offline)`
          );
          if (pointsResult.success) {
            toastService.showPoints(pointsResult.pointsAwarded, 'writing in your journal');
          }
        } catch (error) {
          console.error('Failed to award points for offline journal entry:', error);
        }

        return offlineEntry;
      }

      console.log('📝 Creating journal entry on backend:', journalData.title);
      const response = await apiService.post<JournalResponse>('/journals', journalData);
      console.log('✅ Journal entry created successfully:', response.data.journal._id);

      if (!response.success) {
        throw new Error(response.message || 'Failed to create journal entry');
      }

      // Update recent tags
      if (journalData.tags?.length) {
        await this.updateRecentTags(journalData.tags);
      }

      // Backend already awards rewards - no need to award points here
      // Just return the journal with reward info
      return {
        ...response.data.journal,
        rewardError: response.data.rewardError
      } as any;
    } catch (error) {
      console.error('Create journal error:', error);
      throw error;
    }
  }

  // Get journal entries
  async getJournals(filters: JournalFilters = {}): Promise<JournalsResponse['data']> {
    try {
      if (!this.isOnline) {
        // Return offline queue with basic filtering
        const filteredJournals = this.offlineQueue.filter(journal => {
          if (filters.archived !== undefined && journal.isArchived !== filters.archived) return false;
          if (filters.favorites && !journal.isFavorite) return false;
          if (filters.category && journal.category !== filters.category) return false;
          if (filters.mood && journal.mood !== filters.mood) return false;
          return true;
        });

        return {
          journals: filteredJournals,
          pagination: {
            currentPage: 1,
            totalPages: 1,
            totalEntries: filteredJournals.length,
            hasNextPage: false,
            hasPrevPage: false,
            limit: filteredJournals.length
          }
        };
      }

      const response = await apiService.get<JournalsResponse>('/journals', { params: filters });
      
      if (!response.success) {
        throw new Error('Failed to fetch journal entries');
      }

      return response.data;
    } catch (error) {
      console.error('Get journals error:', error);
      throw error;
    }
  }

  // Get single journal entry
  async getJournal(id: string): Promise<JournalEntry> {
    try {
      if (id.startsWith('offline_')) {
        const offlineEntry = this.offlineQueue.find(entry => entry._id === id);
        if (!offlineEntry) {
          throw new Error('Journal entry not found');
        }
        return offlineEntry;
      }

      const response = await apiService.get<JournalResponse>(`/journals/${id}`);
      
      if (!response.success) {
        throw new Error('Failed to fetch journal entry');
      }

      return response.data.journal;
    } catch (error) {
      console.error('Get journal error:', error);
      throw error;
    }
  }

  // Update journal entry
  async updateJournal(id: string, updates: Partial<JournalEntry>): Promise<JournalEntry> {
    try {
      if (id.startsWith('offline_')) {
        const index = this.offlineQueue.findIndex(entry => entry._id === id);
        if (index === -1) {
          throw new Error('Journal entry not found');
        }

        this.offlineQueue[index] = {
          ...this.offlineQueue[index],
          ...updates,
          updatedAt: new Date(),
          lastEditedAt: new Date(),
          editCount: (this.offlineQueue[index].editCount || 0) + 1
        };

        await this.saveOfflineQueue();
        return this.offlineQueue[index];
      }

      const response = await apiService.put<JournalResponse>(`/journals/${id}`, updates);
      
      if (!response.success) {
        throw new Error(response.message || 'Failed to update journal entry');
      }

      return response.data.journal;
    } catch (error) {
      console.error('Update journal error:', error);
      throw error;
    }
  }

  // Delete journal entry
  async deleteJournal(id: string): Promise<void> {
    try {
      if (id.startsWith('offline_')) {
        this.offlineQueue = this.offlineQueue.filter(entry => entry._id !== id);
        await this.saveOfflineQueue();
        return;
      }

      const response = await apiService.delete(`/journals/${id}`);
      
      if (!response.success) {
        throw new Error('Failed to delete journal entry');
      }
    } catch (error) {
      console.error('Delete journal error:', error);
      throw error;
    }
  }

  // Toggle favorite
  async toggleFavorite(id: string): Promise<boolean> {
    try {
      if (id.startsWith('offline_')) {
        const index = this.offlineQueue.findIndex(entry => entry._id === id);
        if (index === -1) {
          throw new Error('Journal entry not found');
        }

        this.offlineQueue[index].isFavorite = !this.offlineQueue[index].isFavorite;
        await this.saveOfflineQueue();
        return this.offlineQueue[index].isFavorite;
      }

      const response = await apiService.patch(`/journals/${id}/favorite`);
      
      if (!response.success) {
        throw new Error('Failed to toggle favorite');
      }

      return response.data.isFavorite;
    } catch (error) {
      console.error('Toggle favorite error:', error);
      throw error;
    }
  }

  // Toggle archive
  async toggleArchive(id: string, archive = true): Promise<boolean> {
    try {
      if (id.startsWith('offline_')) {
        const index = this.offlineQueue.findIndex(entry => entry._id === id);
        if (index === -1) {
          throw new Error('Journal entry not found');
        }

        this.offlineQueue[index].isArchived = archive;
        await this.saveOfflineQueue();
        return this.offlineQueue[index].isArchived;
      }

      const response = await apiService.patch(`/journals/${id}/archive`, { archive });
      
      if (!response.success) {
        throw new Error('Failed to toggle archive');
      }

      return response.data.isArchived;
    } catch (error) {
      console.error('Toggle archive error:', error);
      throw error;
    }
  }

  // Get journal statistics
  async getJournalStats(days = 30): Promise<JournalStats> {
    try {
      const response = await apiService.get<JournalStatsResponse>('/journals/stats', {
        params: { days }
      });
      
      if (!response.success) {
        throw new Error('Failed to fetch journal statistics');
      }

      return response.data;
    } catch (error) {
      console.error('Get journal stats error:', error);
      throw error;
    }
  }

  // Search journals
  async searchJournals(query: string, limit = 10): Promise<JournalEntry[]> {
    try {
      const response = await apiService.get<{ success: boolean; data: { journals: JournalEntry[] } }>('/journals/search', {
        params: { q: query, limit }
      });
      
      if (!response.success) {
        throw new Error('Failed to search journals');
      }

      return response.data.journals;
    } catch (error) {
      console.error('Search journals error:', error);
      throw error;
    }
  }

  // Get random journal for reflection
  async getRandomJournal(excludeRecentDays = 7): Promise<JournalEntry> {
    try {
      const response = await apiService.get<JournalResponse>('/journals/random', {
        params: { excludeRecent: excludeRecentDays }
      });
      
      if (!response.success) {
        throw new Error('Failed to get random journal');
      }

      return response.data.journal;
    } catch (error) {
      console.error('Get random journal error:', error);
      throw error;
    }
  }

  // Draft management
  async saveDraft(draft: Partial<JournalEntry>): Promise<void> {
    try {
      const drafts = await this.getDrafts();
      const draftId = draft._id || `draft_${Date.now()}`;
      
      drafts[draftId] = {
        ...draft,
        _id: draftId,
        isDraft: true,
        updatedAt: new Date()
      };

      await AsyncStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(drafts));
    } catch (error) {
      console.error('Save draft error:', error);
      throw error;
    }
  }

  async getDrafts(): Promise<Record<string, Partial<JournalEntry>>> {
    try {
      const drafts = await AsyncStorage.getItem(STORAGE_KEYS.DRAFTS);
      return drafts ? JSON.parse(drafts) : {};
    } catch (error) {
      console.error('Get drafts error:', error);
      return {};
    }
  }

  async deleteDraft(draftId: string): Promise<void> {
    try {
      const drafts = await this.getDrafts();
      delete drafts[draftId];
      await AsyncStorage.setItem(STORAGE_KEYS.DRAFTS, JSON.stringify(drafts));
    } catch (error) {
      console.error('Delete draft error:', error);
      throw error;
    }
  }

  // Recent tags management
  private async updateRecentTags(newTags: string[]): Promise<void> {
    try {
      const recentTags = await this.getRecentTags();
      const updatedTags = [...new Set([...newTags, ...recentTags])].slice(0, 20);
      await AsyncStorage.setItem(STORAGE_KEYS.RECENT_TAGS, JSON.stringify(updatedTags));
    } catch (error) {
      console.error('Update recent tags error:', error);
    }
  }

  async getRecentTags(): Promise<string[]> {
    try {
      const tags = await AsyncStorage.getItem(STORAGE_KEYS.RECENT_TAGS);
      return tags ? JSON.parse(tags) : [];
    } catch (error) {
      console.error('Get recent tags error:', error);
      return [];
    }
  }

  // Preferences
  async getPreferences(): Promise<any> {
    try {
      const prefs = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
      return prefs ? JSON.parse(prefs) : {
        defaultCategory: 'daily',
        autoSaveDrafts: true,
        reminderEnabled: true,
        reminderTime: '20:00'
      };
    } catch (error) {
      console.error('Get preferences error:', error);
      return {};
    }
  }

  async updatePreferences(preferences: any): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(preferences));
    } catch (error) {
      console.error('Update preferences error:', error);
      throw error;
    }
  }

  // Sync offline entries when back online
  async syncOfflineEntries(): Promise<void> {
    if (!this.isOnline || this.offlineQueue.length === 0) return;

    try {
      const syncPromises = this.offlineQueue.map(async (entry) => {
        try {
          const { _id, ...entryData } = entry;
          await this.createJournal(entryData);
        } catch (error) {
          console.error('Failed to sync entry:', error);
          throw error;
        }
      });

      await Promise.all(syncPromises);
      this.offlineQueue = [];
      await this.saveOfflineQueue();
    } catch (error) {
      console.error('Sync offline entries error:', error);
      throw error;
    }
  }

  // Utility methods
  getMoodEmoji(mood: MoodType): string {
    const moodEmojis: Record<MoodType, string> = {
      'very-sad': '😢',
      'sad': '😔',
      'neutral': '😐',
      'happy': '😊',
      'very-happy': '😄',
      'anxious': '😰',
      'stressed': '😫',
      'calm': '😌',
      'excited': '🤩',
      'grateful': '🙏'
    };
    return moodEmojis[mood] || '😐';
  }

  getCategoryIcon(category: CategoryType): string {
    const categoryIcons: Record<CategoryType, string> = {
      'daily': 'calendar-outline',
      'reflection': 'bulb-outline',
      'gratitude': 'heart-outline',
      'goal': 'flag-outline',
      'challenge': 'fitness-outline',
      'achievement': 'trophy-outline',
      'dream': 'moon-outline',
      'memory': 'camera-outline',
      'therapy': 'medical-outline',
      'other': 'ellipsis-horizontal-outline'
    };
    return categoryIcons[category] || 'document-text-outline';
  }

  formatEntryAge(date: Date): string {
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    if (diffInDays < 30) return `${Math.floor(diffInDays / 7)} weeks ago`;
    if (diffInDays < 365) return `${Math.floor(diffInDays / 30)} months ago`;
    return `${Math.floor(diffInDays / 365)} years ago`;
  }
}

export const journalService = new JournalService();