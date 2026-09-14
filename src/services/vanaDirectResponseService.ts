import AsyncStorage from '@react-native-async-storage/async-storage';
import UnifiedDatabaseService from './UnifiedDatabaseService';

type DirectJournalEntry = {
  id: string;
  title?: string;
  journalType: string;
  createdAt: number;
  therapyCategory?: string;
  moodBefore?: number;
  moodAfter?: number;
};

class VanaDirectResponseService {
  async maybeGenerate(userMessage: string, userId: string, firstName?: string): Promise<string | null> {
    if (!userId) return null;

    const lower = userMessage.toLowerCase();

    if (this.isMoodTrendQuery(lower)) {
      return this.buildMoodTrendReply(userId, firstName);
    }

    if (this.isTodayJournalQuery(lower)) {
      return this.buildTodayJournalReply(userId, firstName);
    }

    if (this.isTherapyHistoryQuery(lower)) {
      return this.buildTherapyReply(userId, firstName);
    }

    if (this.isAcuteStressQuery(lower)) {
      return this.buildStressReply(firstName);
    }

    return null;
  }

  private async buildMoodTrendReply(userId: string, firstName?: string): Promise<string> {
    const prefix = firstName ? `${firstName}, ` : '';
    const moods = await UnifiedDatabaseService.getMoodEntries(userId, 7);

    if (moods.length === 0) {
      return `${prefix}I do not see any MoodLog entries from the last 7 days yet. If you add a check-in in MoodLog on Home, I can help you interpret it.`;
    }

    const avgMood = moods.reduce((sum: number, mood: any) => sum + mood.mood, 0) / moods.length;
    const recentLabels = moods
      .slice(0, 3)
      .map((mood: any) => mood.label)
      .filter(Boolean)
      .join(', ');

    if (moods.length < 3) {
      const entryLabel = moods.length === 1 ? 'entry' : 'entries';
      const recentClause = recentLabels ? ` Your recent entries are ${recentLabels}.` : '';
      return `${prefix}I only see ${moods.length} mood ${entryLabel} in the last 7 days, so the data is limited. Your average is ${avgMood.toFixed(1)}/5.${recentClause} You can review the full list in MoodLog on Home.`;
    }

    const trendText = this.describeMoodTrend(moods);
    const recentClause = recentLabels ? ` Your recent entries are ${recentLabels}.` : '';
    return `${prefix}Over the last 7 days, your MoodLog average is ${avgMood.toFixed(1)}/5 across ${moods.length} entries. ${trendText}.${recentClause} You can review the full timeline in MoodLog on Home.`;
  }

  private async buildTodayJournalReply(userId: string, firstName?: string): Promise<string> {
    const prefix = firstName ? `${firstName}, ` : '';
    const entries = await this.getTodayJournalEntries(userId);

    if (entries.length === 0) {
      return `${prefix}I do not see any journal entries from today in your saved data. If you want to write one, open the Journal tab and choose Daily, Gratitude, Advanced, or Therapeutic.`;
    }

    const summaries = entries
      .slice(0, 3)
      .map(entry => this.formatJournalSummary(entry))
      .join('; ');
    const countLabel = entries.length === 1 ? 'entry' : 'entries';

    return `${prefix}I can see ${entries.length} journal ${countLabel} from today. ${summaries}. You can open the Journal tab to read or continue them.`;
  }

  private async buildTherapyReply(userId: string, firstName?: string): Promise<string> {
    const prefix = firstName ? `${firstName}, ` : '';
    const entries = await this.getTherapyEntries(userId);

    if (entries.length === 0) {
      return `${prefix}I do not see any recent Therapeutic Journal sessions in your saved data. If you open Journal tab > Therapeutic and complete one, I can help you reflect on it without guessing.`;
    }

    const latest = entries[0];
    const categories = Array.from(
      new Set(entries.map(entry => this.humanizeCategory(entry.therapyCategory)).filter(Boolean))
    ).slice(0, 3);
    const moodDeltaEntries = entries.filter(
      entry => typeof entry.moodBefore === 'number' && typeof entry.moodAfter === 'number'
    );

    let moodSentence = '';
    if (moodDeltaEntries.length > 0) {
      const avgDelta = moodDeltaEntries.reduce(
        (sum, entry) => sum + ((entry.moodAfter ?? 0) - (entry.moodBefore ?? 0)),
        0
      ) / moodDeltaEntries.length;
      if (avgDelta >= 0.5) {
        moodSentence = ` Sessions with before/after ratings ended about ${avgDelta.toFixed(1)} points higher on average.`;
      } else if (avgDelta <= -0.5) {
        moodSentence = ` Sessions with before/after ratings ended about ${Math.abs(avgDelta).toFixed(1)} points lower on average.`;
      } else {
        moodSentence = ' Sessions with before/after ratings were roughly flat on average.';
      }
    }

    const latestTitle = latest.title ? `"${latest.title}"` : 'a therapeutic session';
    const categorySentence = categories.length > 0
      ? ` Recent categories include ${categories.join(', ')}.`
      : '';

    return `${prefix}I can see ${entries.length} Therapeutic Journal session${entries.length === 1 ? '' : 's'} in your saved data. Your most recent was ${latestTitle} on ${this.formatShortDate(latest.createdAt)}.${categorySentence}${moodSentence} You can review them in Journal tab > Therapeutic.`;
  }

  private buildStressReply(firstName?: string): string {
    const prefix = firstName ? `${firstName}, ` : '';
    return `${prefix}I am sorry you are feeling stressed right now. In the Mindfulness tab, try the 4-7-8 breathing exercise: inhale for 4 seconds, hold for 7, and exhale for 8 for a few rounds. If you want something steadier instead, Box Breathing in the same tab uses an even 4-4-4-4 rhythm.`;
  }

  private async getTodayJournalEntries(userId: string): Promise<DirectJournalEntry[]> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const sqliteEntries = await UnifiedDatabaseService.getJournalEntries(userId, undefined, 2);
    const normalizedSqlite = sqliteEntries
      .map((entry: any) => ({
        id: String(entry.id),
        title: entry.title,
        journalType: entry.journal_type || 'standard',
        createdAt: entry.created_at || 0,
        therapyCategory: entry.therapy_category,
        moodBefore: entry.mood_before,
        moodAfter: entry.mood_after,
      }))
      .filter((entry: DirectJournalEntry) => entry.createdAt >= startOfDay.getTime());

    if (normalizedSqlite.length > 0) {
      return this.sortAndDedupeEntries(normalizedSqlite);
    }

    const [journalStr, therapeuticStr] = await Promise.all([
      AsyncStorage.getItem('journalEntries'),
      AsyncStorage.getItem('therapeutic_journal_entries'),
    ]);

    const fallbackEntries: DirectJournalEntry[] = [];

    if (journalStr) {
      try {
        const parsed = JSON.parse(journalStr);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            const createdAt = entry.createdAt ? new Date(entry.createdAt).getTime() : 0;
            if (createdAt >= startOfDay.getTime()) {
              fallbackEntries.push({
                id: String(entry.id || `journal_${createdAt}`),
                title: entry.title,
                journalType: entry.type === 'therapeutic' ? 'therapeutic' : (entry.journalType || entry.type || 'standard'),
                createdAt,
                therapyCategory: entry.category || entry.therapyCategory,
                moodBefore: entry.moodBefore,
                moodAfter: entry.moodAfter,
              });
            }
          }
        }
      } catch {
        // Ignore malformed local journal fallback data.
      }
    }

    if (therapeuticStr) {
      try {
        const parsed = JSON.parse(therapeuticStr);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            const createdAt = entry.completedAt ? new Date(entry.completedAt).getTime() : 0;
            if (createdAt >= startOfDay.getTime()) {
              fallbackEntries.push({
                id: String(entry.id || `therapy_${createdAt}`),
                title: entry.promptTitle,
                journalType: 'therapeutic',
                createdAt,
                therapyCategory: entry.category,
                moodBefore: entry.moodBefore,
                moodAfter: entry.moodAfter,
              });
            }
          }
        }
      } catch {
        // Ignore malformed therapeutic fallback data.
      }
    }

    return this.sortAndDedupeEntries(fallbackEntries);
  }

  private async getTherapyEntries(userId: string): Promise<DirectJournalEntry[]> {
    const sqliteEntries = await UnifiedDatabaseService.getJournalEntries(userId, 'therapeutic', 180);
    const normalizedSqlite = sqliteEntries.map((entry: any) => ({
      id: String(entry.id),
      title: entry.title,
      journalType: 'therapeutic',
      createdAt: entry.created_at || 0,
      therapyCategory: entry.therapy_category,
      moodBefore: entry.mood_before,
      moodAfter: entry.mood_after,
    }));

    if (normalizedSqlite.length > 0) {
      return this.sortAndDedupeEntries(normalizedSqlite);
    }

    const [journalStr, therapeuticStr] = await Promise.all([
      AsyncStorage.getItem('journalEntries'),
      AsyncStorage.getItem('therapeutic_journal_entries'),
    ]);
    const fallbackEntries: DirectJournalEntry[] = [];

    if (journalStr) {
      try {
        const parsed = JSON.parse(journalStr);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            if (entry.type === 'therapeutic' || entry.journalType === 'therapeutic') {
              const createdAt = entry.createdAt ? new Date(entry.createdAt).getTime() : 0;
              fallbackEntries.push({
                id: String(entry.id || `journal_${createdAt}`),
                title: entry.title,
                journalType: 'therapeutic',
                createdAt,
                therapyCategory: entry.category || entry.therapyCategory,
                moodBefore: entry.moodBefore,
                moodAfter: entry.moodAfter,
              });
            }
          }
        }
      } catch {
        // Ignore malformed local journal fallback data.
      }
    }

    if (therapeuticStr) {
      try {
        const parsed = JSON.parse(therapeuticStr);
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            const createdAt = entry.completedAt ? new Date(entry.completedAt).getTime() : 0;
            fallbackEntries.push({
              id: String(entry.id || `therapy_${createdAt}`),
              title: entry.promptTitle,
              journalType: 'therapeutic',
              createdAt,
              therapyCategory: entry.category,
              moodBefore: entry.moodBefore,
              moodAfter: entry.moodAfter,
            });
          }
        }
      } catch {
        // Ignore malformed therapeutic fallback data.
      }
    }

    return this.sortAndDedupeEntries(fallbackEntries);
  }

  private formatJournalSummary(entry: DirectJournalEntry): string {
    const typeLabel = this.journalTypeLabel(entry.journalType);
    if (entry.title) {
      return `${typeLabel} "${entry.title}"`;
    }
    if (entry.journalType === 'therapeutic' && entry.therapyCategory) {
      return `${typeLabel} (${this.humanizeCategory(entry.therapyCategory)})`;
    }
    return typeLabel;
  }

  private journalTypeLabel(journalType: string): string {
    switch (journalType) {
      case 'gratitude':
        return 'Gratitude Journal';
      case 'advanced':
        return 'Advanced Journal';
      case 'therapeutic':
        return 'Therapeutic Journal';
      default:
        return 'Daily Journal';
    }
  }

  private humanizeCategory(category?: string): string {
    if (!category) return '';
    return category
      .replace(/_/g, ' ')
      .replace(/\b\w/g, char => char.toUpperCase());
  }

  private formatShortDate(timestamp: number): string {
    if (!timestamp) return 'recently';
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  }

  private sortAndDedupeEntries(entries: DirectJournalEntry[]): DirectJournalEntry[] {
    const seen = new Set<string>();
    return entries
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter(entry => {
        if (seen.has(entry.id)) return false;
        seen.add(entry.id);
        return true;
      });
  }

  private describeMoodTrend(moods: any[]): string {
    const chronological = [...moods].sort((a, b) => a.timestamp - b.timestamp);
    const midpoint = Math.floor(chronological.length / 2);
    if (midpoint === 0) return 'Your recent mood looks fairly steady';

    const older = chronological.slice(0, midpoint);
    const recent = chronological.slice(midpoint);
    const olderAvg = older.reduce((sum: number, mood: any) => sum + mood.mood, 0) / older.length;
    const recentAvg = recent.reduce((sum: number, mood: any) => sum + mood.mood, 0) / recent.length;
    const delta = recentAvg - olderAvg;

    if (delta >= 0.4) {
      return `Your recent scores are trending a bit higher than your earlier ones (${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)})`;
    }
    if (delta <= -0.4) {
      return `Your recent scores are trending a bit lower than your earlier ones (${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)})`;
    }
    return `Your recent scores look fairly steady (${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)})`;
  }

  private isMoodTrendQuery(lower: string): boolean {
    return /mood/.test(lower) && /(trend|lately|recent|history|week)/.test(lower);
  }

  private isTodayJournalQuery(lower: string): boolean {
    return /(journal|journaling|journalling)/.test(lower) && /(today|todays|today's)/.test(lower);
  }

  private isTherapyHistoryQuery(lower: string): boolean {
    return /(therapy|therapies|therapeutic)/.test(lower) &&
      (/(^|[\s?])(my|i|i'm|i've|me|sessions|history|recent|lately|progress)([\s?]|$)/.test(lower) ||
        /how are/.test(lower));
  }

  private isAcuteStressQuery(lower: string): boolean {
    return /(stressed|stress|anxious|overwhelmed)/.test(lower) && /(right now|now|currently|at the moment)/.test(lower);
  }
}

export default new VanaDirectResponseService();
