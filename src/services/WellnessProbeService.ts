/**
 * WELLNESS PROBE SERVICE
 * Proactively generates wellness card recommendations based on user context.
 *
 * Flow:
 *   User completes activity → checkAndRecommend() → rate-limit check →
 *   context build → distress score → LLM probe → WellnessCardContext.showCard()
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import DataContextBuilder from './DataContextBuilder';
import unifiedDB from './UnifiedDatabaseService';
import wellnessCardGenerator from './WellnessCardGeneratorService';

export type TriggerActivity = 'mood' | 'journal' | 'breathing' | 'mindfulness';
export type CardType = 'gratitude' | 'breathing' | 'grounding' | 'educational' | 'affirmation';

export interface DistressResult {
  score: number;
  type: CardType;
  signals: string[];
}


const RATE_LIMIT_KEY = 'wellness_probe_rate_limit';
const MIN_INTERVAL_MS = __DEV__ ? 5 * 60 * 1000 : 4 * 60 * 60 * 1000; // 5 min (dev) / 4 hours (prod)
const MAX_CARDS_PER_DAY = 10;
const MIN_DISTRESS_SCORE = 2;

// Keywords that always trigger a predefined crisis card (bypass LLM + rate limit)
const CRISIS_KEYWORDS = [
  'suicidal', 'suicide', 'kill myself', 'end my life', 'want to die',
  'self-harm', 'self harm', 'hurt myself', 'cutting myself',
  'overdose', 'don\'t want to live', 'not worth living',
];

export interface CrisisCard {
  isCrisis: true;
  insight: string;
  benefit: string;
  encouragement: string;
  helplineText: string;
  helplineNumber: string;
}

interface RateLimitData {
  lastShown: number;
  todayDate: string;
  todayCount: number;
}

class WellnessProbeService {
  private static instance: WellnessProbeService;

  constructor() {}

  static getInstance(): WellnessProbeService {
    if (!WellnessProbeService.instance) {
      WellnessProbeService.instance = new WellnessProbeService();
    }
    return WellnessProbeService.instance;
  }

  /**
   * Checks context for crisis keywords and returns a predefined crisis card if found.
   * Bypasses rate limiting — always shown.
   */
  detectCrisis(contextStr: string): boolean {
    const lower = contextStr.toLowerCase();
    return CRISIS_KEYWORDS.some(k => lower.includes(k));
  }

  private buildCrisisCard(): any {
    return {
      id: `wc_crisis_${Date.now()}`,
      type: 'grounding' as CardType,
      triggerActivity: 'mood' as TriggerActivity,
      isCrisis: true,
      animal: 'deer',
      insight: "You're not alone, and what you're feeling right now is real. There are people who care about you and want to help.",
      benefit: 'Reaching out is the bravest thing you can do right now.',
      encouragement: 'You matter. Help is one call away.',
      activity: {
        stack: 'RAGChat',
        screen: 'RAGChat',
        params: {},
        label: 'Talk to Vana',
      },
      helplineText: '988 Suicide & Crisis Lifeline — call or text 988',
      helplineNumber: '988',
      distressScore: 10,
      signals: ['Crisis language detected'],
      generatedAt: Date.now(),
    };
  }

  /**
   * Main entry point. Call after an activity completes (with a short delay).
   * @param currentText - The text the user just submitted (journal content, etc.).
   *   Crisis detection runs ONLY against this — never against historical RAG context,
   *   which may contain old crisis entries and would cause false positives.
   */
  async checkAndRecommend(
    userId: string,
    triggerActivity: TriggerActivity,
    showCardFn: (card: any) => void,
    currentText?: string
  ): Promise<void> {
    try {
      // Crisis check — only on what the user JUST submitted, not on historical context
      if (currentText && this.detectCrisis(currentText)) {
        console.log('[WellnessProbe] Crisis language in current text — showing crisis card');
        showCardFn(this.buildCrisisCard());
        return;
      }

      const contextQuery = this.getContextQuery(triggerActivity);
      const context = await DataContextBuilder.buildChatContext(contextQuery, userId);

      if (!(await this.isWithinRateLimit())) {
        console.log('[WellnessProbe] Skipped — rate limited');
        return;
      }

      const distressResult = this.computeDistressScore(context);
      console.log(`[WellnessProbe] Distress score: ${distressResult.score}, type: ${distressResult.type}, signals: [${distressResult.signals.join(', ')}]`);
      if (distressResult.score < MIN_DISTRESS_SCORE) {
        console.log(`[WellnessProbe] Score ${distressResult.score} < threshold ${MIN_DISTRESS_SCORE}, skipping card`);
        return;
      }

      const userImagePrefs = await this.readImagePrefs();
      const generated = await wellnessCardGenerator.generateCard({
        distressResult,
        userId,
        userImagePrefs,
        context,
      });
      if (!generated) {
        console.log('[WellnessProbe] Generator returned null — skipping card');
        return;
      }

      await this.markCardShown();

      console.log(`[WellnessProbe] Showing ${generated.cardType} card — "${generated.insight.slice(0, 40)}..." → ${generated.activity.label}`);
      showCardFn({
        id: `wc_${Date.now()}`,
        type: generated.cardType,
        triggerActivity,
        insight: generated.insight,
        benefit: generated.benefit,
        encouragement: generated.encouragement,
        distressScore: distressResult.score,
        signals: distressResult.signals,
        generatedAt: Date.now(),
        animal: generated.animal,
        activity: generated.activity,
      });
    } catch (error) {
      console.warn('[WellnessProbe] Error during check:', error);
    }
  }

  /**
   * Rule-based distress scoring (0–10).
   */
  computeDistressScore(contextStr: string): DistressResult {
    let score = 0;
    const signals: string[] = [];
    const lower = contextStr.toLowerCase();

    // PHQ-4 signals
    if (lower.includes('phq-4') || lower.includes('phq4')) {
      const m = contextStr.match(/phq-?4[^\d]*(\d+)/i);
      if (m) {
        const phq = parseInt(m[1], 10);
        if (phq >= 3) { score += 4; signals.push(`High PHQ-4 (${phq})`); }
        else if (phq >= 2) { score += 2; signals.push(`Elevated PHQ-4 (${phq})`); }
      }
    }

    // Mood decline
    if (lower.includes('declining mood') || lower.includes('mood decline') ||
        lower.includes('mood decreasing') || lower.includes('mood worsening')) {
      score += 2;
      signals.push('Declining mood trend');
    }

    // Low mood value in data (e.g., "Mood: 1/10", "Mood: 2/10", "mood avg (7d): 2.0/5")
    const moodValueMatch = contextStr.match(/mood[:\s]*(\d+)\s*\/\s*10/i);
    if (moodValueMatch) {
      const moodVal = parseInt(moodValueMatch[1], 10);
      if (moodVal <= 2) { score += 3; signals.push(`Very low mood (${moodVal}/10)`); }
      else if (moodVal <= 3) { score += 2; signals.push(`Low mood (${moodVal}/10)`); }
    }
    const moodAvgMatch = contextStr.match(/mood avg[^:]*:\s*(\d+(?:\.\d+)?)\s*\/\s*5/i);
    if (moodAvgMatch) {
      const avgVal = parseFloat(moodAvgMatch[1]);
      if (avgVal <= 2) { score += 3; signals.push(`Very low mood avg (${avgVal}/5)`); }
      else if (avgVal <= 2.5) { score += 2; signals.push(`Low mood avg (${avgVal}/5)`); }
    }

    // Distress language in journal content / personal history
    // (crisis keywords like 'suicidal' are handled separately via detectCrisis())
    const distressWords = [
      'depressed', 'depression', 'hopeless', 'worthless',
      'lost', 'empty', 'numb', 'crying', 'anxious', 'panic', 'overwhelmed',
      'can\'t cope', 'give up', 'hate myself', 'no point', 'alone', 'lonely',
      'broken', 'exhausted', 'miserable', 'terrible', 'suffering', 'pain',
      'hurt', 'scared', 'afraid', 'struggling', 'drowning', 'falling apart',
      'not okay', 'not fine', 'can\'t take', 'can\'t handle',
    ];
    const distressHits = distressWords.filter(w => lower.includes(w));
    if (distressHits.length >= 2) {
      score += 4; signals.push(`Multiple distress signals in journal (${distressHits.slice(0, 3).join(', ')})`);
    } else if (distressHits.length >= 1) {
      score += 3; signals.push(`Distress language in journal (${distressHits.join(', ')})`);
    }

    // Sleep
    const sleepMatch = contextStr.match(/sleep[^\d]*(\d+(?:\.\d+)?)\s*h/i);
    if (sleepMatch) {
      const hours = parseFloat(sleepMatch[1]);
      if (hours < 5) { score += 2; signals.push(`Low sleep (${hours}h)`); }
      else if (hours < 6) { score += 1; signals.push(`Short sleep (${hours}h)`); }
    }

    // Screen time
    const screenMatch = contextStr.match(/screen[^\d]*(\d+(?:\.\d+)?)\s*h/i);
    if (screenMatch && parseFloat(screenMatch[1]) > 6) {
      score += 1;
      signals.push(`High screen time (${screenMatch[1]}h)`);
    }

    // Journal gap
    if (lower.includes('no journal') || lower.includes('last journal') && lower.includes('3 day')) {
      score += 0.5;
      signals.push('No journaling recently');
    }

    // Breathing gap
    if (lower.includes('no breathing') || lower.includes('no meditation')) {
      score += 0.5;
      signals.push('No breathing exercises recently');
    }

    // Select exercise type based on highest-priority signal
    let type: CardType = 'educational';
    if (signals.some(s => s.includes('PHQ-4') && parseInt(s.match(/\d+/)?.[0] ?? '0') >= 3)) {
      type = 'grounding';
    } else if (signals.some(s => s.includes('Distress language') || s.includes('distress signals'))) {
      type = 'grounding';
    } else if (signals.some(s => s.includes('Very low mood'))) {
      type = 'grounding';
    } else if (signals.some(s => s.includes('Declining mood') || s.includes('Low mood'))) {
      type = 'gratitude';
    } else if (signals.some(s => s.includes('sleep') || s.includes('Sleep'))) {
      type = 'breathing';
    }

    return { score, type, signals };
  }

  private getContextQuery(triggerActivity: TriggerActivity): string {
    switch (triggerActivity) {
      case 'mood':
        return 'recent mood trend emotional state stress sleep screen time journal history';
      case 'journal':
        return 'recent journal emotions mood stress sleep screen time wellness history';
      case 'breathing':
        return 'recent breathing stress mindfulness mood sleep recovery history';
      case 'mindfulness':
        return 'recent meditation mindfulness walking calm stress mood sleep recovery history';
      default:
        return 'recent mood stress sleep wellness history';
    }
  }

  private async isWithinRateLimit(): Promise<boolean> {
    try {
      const raw = await AsyncStorage.getItem(RATE_LIMIT_KEY);
      if (!raw) return true;

      const data: RateLimitData = JSON.parse(raw);
      const now = Date.now();
      const todayStr = new Date().toISOString().slice(0, 10);

      if (now - data.lastShown < MIN_INTERVAL_MS) return false;
      if (data.todayDate === todayStr && data.todayCount >= MAX_CARDS_PER_DAY) return false;

      return true;
    } catch {
      return true;
    }
  }

  private async markCardShown(): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(RATE_LIMIT_KEY);
      const todayStr = new Date().toISOString().slice(0, 10);
      const prev: RateLimitData = raw
        ? JSON.parse(raw)
        : { lastShown: 0, todayDate: todayStr, todayCount: 0 };

      const updated: RateLimitData = {
        lastShown: Date.now(),
        todayDate: todayStr,
        todayCount: prev.todayDate === todayStr ? prev.todayCount + 1 : 1,
      };

      await AsyncStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(updated));
    } catch (error) {
      console.warn('[WellnessProbe] Failed to mark card shown:', error);
    }
  }

  /**
   * Strength Spotting — called when user logs a low mood (Struggling/Low).
   * Builds a strengths context from DB, generates a personalized affirmation card.
   */
  async generateStrengthCard(
    userId: string,
    showCardFn: (card: any) => void
  ): Promise<void> {
    try {
      const strengthContext = await this.buildStrengthsContext(userId) ?? '';

      // Crisis check on strength context too — bypass rate limit
      if (this.detectCrisis(strengthContext)) {
        console.log('[WellnessProbe] Crisis language detected in strength context — showing crisis card');
        showCardFn(this.buildCrisisCard());
        return;
      }

      if (!(await this.isWithinRateLimit())) return;
      const distressResult: DistressResult = {
        score: 0,
        type: 'affirmation',
        signals: ['Low mood logged'],
      };
      const userImagePrefs = await this.readImagePrefs();
      const generated = await wellnessCardGenerator.generateCard({
        distressResult,
        userId,
        userImagePrefs,
        context: strengthContext,
      });
      if (!generated) {
        console.log('[WellnessProbe] Generator returned null — skipping strength card');
        return;
      }

      await this.markCardShown();

      showCardFn({
        id: `wc_${Date.now()}`,
        type: generated.cardType,
        triggerActivity: 'mood' as TriggerActivity,
        insight: generated.insight,
        benefit: generated.benefit,
        encouragement: generated.encouragement,
        distressScore: 0,
        signals: ['Low mood logged'],
        generatedAt: Date.now(),
        animal: generated.animal,
        activity: generated.activity,
      });
    } catch (error) {
      console.warn('[WellnessProbe] Strength card error:', error);
    }
  }

  private async readImagePrefs(): Promise<string[]> {
    try {
      const raw = await AsyncStorage.getItem('user_onboarding_responses');
      if (!raw) return [];
      const responses: Array<{ questionId: string; answer: string | string[] }> = JSON.parse(raw);
      const entry = responses.find(r => r.questionId === 'mood_boosting_images');
      if (!entry || !Array.isArray(entry.answer) || entry.answer.length === 0) return [];
      const PREF_ID_TO_LABEL: Record<string, string> = {
        'cute-pet': 'Cute pet',
        'cute-baby': 'Cute baby',
        'beautiful-nature': 'Beautiful nature',
        'cute-anime': 'Cute anime scene or Totoro',
        'funny-memes': 'Funny memes',
        'inspiring-quotes': 'Inspiring quotes',
      };
      return (entry.answer as string[]).map(id => PREF_ID_TO_LABEL[id] ?? id);
    } catch {
      return [];
    }
  }

  private async buildStrengthsContext(userId: string): Promise<string | null> {
    try {
      await unifiedDB.initialize();
      const sqliteDB = unifiedDB.getDB();
      if (!sqliteDB) {
        return 'The user showed up today — that takes courage.';
      }

      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
      const sevenDaysAgoDate = new Date(sevenDaysAgo).toISOString().slice(0, 10);

      const extractRows = (result: any): any[] => {
        const rows: any[] = [];
        for (let i = 0; i < result.rows.length; i++) {
          rows.push(result.rows.item(i));
        }
        return rows;
      };

      const [
        [moodsResult], [journalsResult], [breathingResult], [mindfulnessResult], [healthResult],
      ] = await Promise.all([
        sqliteDB.executeSql(
          'SELECT mood, timestamp FROM mood_entries WHERE user_id = ? AND timestamp > ? ORDER BY timestamp DESC LIMIT 10',
          [userId, sevenDaysAgo]
        ),
        sqliteDB.executeSql(
          'SELECT title, word_count, created_at FROM journal_index WHERE user_id = ? AND created_at > ? ORDER BY created_at DESC LIMIT 5',
          [userId, sevenDaysAgo]
        ),
        sqliteDB.executeSql(
          'SELECT duration_seconds, completed_at FROM breathing_sessions WHERE user_id = ? AND completed_at > ? ORDER BY completed_at DESC LIMIT 5',
          [userId, sevenDaysAgo]
        ),
        sqliteDB.executeSql(
          'SELECT duration_seconds, type, completed_at FROM mindfulness_sessions WHERE user_id = ? AND completed_at > ? ORDER BY completed_at DESC LIMIT 5',
          [userId, sevenDaysAgo]
        ),
        sqliteDB.executeSql(
          'SELECT steps, exercise_minutes, date FROM health_data WHERE user_id = ? AND date > ? ORDER BY date DESC LIMIT 7',
          [userId, sevenDaysAgoDate]
        ),
      ]);

      const moods = extractRows(moodsResult);
      const journals = extractRows(journalsResult);
      const breathing = extractRows(breathingResult);
      const mindfulness = extractRows(mindfulnessResult);
      const health = extractRows(healthResult);

      const parts: string[] = [];

      if (moods.length > 0) {
        parts.push(`Logged mood ${moods.length} times this week`);
      }
      if (journals.length > 0) {
        const totalWords = journals.reduce((sum: number, j: any) => sum + (j.word_count || 0), 0);
        parts.push(`Wrote ${journals.length} journal entries (${totalWords} words) this week`);
      }
      if (breathing.length > 0) {
        const totalMin = Math.round(breathing.reduce((sum: number, b: any) => sum + (b.duration_seconds || 0), 0) / 60);
        parts.push(`Completed ${breathing.length} breathing sessions (${totalMin} min total)`);
      }
      if (mindfulness.length > 0) {
        parts.push(`Practiced mindfulness ${mindfulness.length} times this week`);
      }
      if (health.length > 0) {
        const avgSteps = Math.round(health.reduce((sum: number, h: any) => sum + (h.steps || 0), 0) / health.length);
        if (avgSteps > 0) {
          parts.push(`Averaged ${avgSteps.toLocaleString()} steps/day`);
        }
      }

      if (parts.length === 0) {
        parts.push('Showing up and checking in today is itself a strength');
      }

      return parts.join('. ') + '.';
    } catch (error) {
      console.warn('[WellnessProbe] buildStrengthsContext error:', error);
      return 'The user showed up today — that takes courage.';
    }
  }

}

export default WellnessProbeService.getInstance();
