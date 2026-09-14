import AsyncStorage from '@react-native-async-storage/async-storage';
import qwenModelService from './qwenModelService';
import type { DistressResult } from './WellnessProbeService';
import type { ComfortAnimalType } from '../components/WellnessCard/ComfortAnimalSVGs';
import type { ActivityRoute } from '../contexts/WellnessCardContext';
import type { CardType } from './WellnessProbeService';
import {
  WELLNESS_CARD_SYSTEM_PROMPT,
  WELLNESS_CARD_ACTIVITIES,
  WELLNESS_FALLBACK_ACTIVITY,
} from '../config/wellnessCardSystemPrompt';

// ─── Types ──────────────────────────────────────────────────────────────────

interface GenerateCardInput {
  distressResult: DistressResult;
  userId: string;
  userImagePrefs: string[];
  context: string;
}

export interface WellnessCardGenerated {
  animal: ComfortAnimalType;
  cardType: CardType;
  insight: string;
  benefit: string;
  encouragement: string;
  activity: ActivityRoute;
}

interface CardCache {
  card: WellnessCardGenerated;
  generatedAt: number;
  distressScore: number;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const CACHE_KEY_PREFIX = 'wellness_card_cache_';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

const VALID_ANIMALS: ComfortAnimalType[] = [
  'bear', 'cat', 'owl', 'deer', 'turtle',
  'bunny', 'elephant', 'butterfly', 'fox', 'puppy',
];

const VALID_CARD_TYPES: CardType[] = [
  'gratitude', 'breathing', 'grounding', 'educational', 'affirmation',
];

// Map signup preference IDs to human-readable labels for the model prompt
const PREF_ID_TO_LABEL: Record<string, string> = {
  'cute-pet': 'Cute pet',
  'cute-baby': 'Cute baby',
  'beautiful-nature': 'Beautiful nature',
  'cute-anime': 'Cute anime scene or Totoro',
  'funny-memes': 'Funny memes',
  'inspiring-quotes': 'Inspiring quotes',
};

// ─── Main Service ────────────────────────────────────────────────────────────

class WellnessCardGeneratorService {
  private static instance: WellnessCardGeneratorService;

  static getInstance(): WellnessCardGeneratorService {
    if (!WellnessCardGeneratorService.instance) {
      WellnessCardGeneratorService.instance = new WellnessCardGeneratorService();
    }
    return WellnessCardGeneratorService.instance;
  }

  /**
   * Main entry point. Returns a generated card or null if generation fails/skips.
   */
  async generateCard(input: GenerateCardInput): Promise<WellnessCardGenerated | null> {
    try {
      // Wait for model if it's downloaded but still initializing (up to 30s)
      if (!qwenModelService.isModelInitialized()) {
        const ready = await qwenModelService.waitForModelIfDownloaded(30_000);
        if (!ready) {
          console.log('[WellnessCardGen] Model not ready — skipping generation');
          return null;
        }
      }

      // Skip if chat is actively using the model — it will preempt us anyway
      if (qwenModelService.isChatActive()) {
        console.log('[WellnessCardGen] Chat active — skipping card generation');
        return null;
      }

      // Check cache
      const cached = await this.readCache(input.userId, input.distressResult.score);
      if (cached) {
        console.log('[WellnessCardGen] Returning cached card');
        return cached;
      }

      // Build prompt using caller-supplied preferences
      const userMessage = this.buildPrompt(input);

      // Re-check: chat may have started while we were building the prompt
      if (qwenModelService.isChatActive()) {
        console.log('[WellnessCardGen] Chat started during prompt build — skipping');
        return null;
      }

      const generated = await this.generateCard_internal(userMessage);
      if (!generated) return null;

      // Cache and return
      await this.writeCache(input.userId, generated, input.distressResult.score);
      return generated;
    } catch (error) {
      console.warn('[WellnessCardGen] Unexpected error:', error);
      return null;
    }
  }

  /**
   * Invalidate cache after card is shown (one-time use).
   */
  async invalidateCache(userId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${CACHE_KEY_PREFIX}${userId}`);
    } catch {
      // ignore
    }
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private buildPrompt(input: GenerateCardInput): string {
    const { distressResult, userImagePrefs, context } = input;
    const imagePrefs = userImagePrefs.length > 0 ? userImagePrefs.join(', ') : 'No preference specified';
    const contextSnippet = context.slice(0, 200).trim();
    const activitiesJson = JSON.stringify(WELLNESS_CARD_ACTIVITIES, null, 0);

    return [
      `USER MOOD IMAGE PREFERENCES: ${imagePrefs}`,
      `DISTRESS SIGNALS: ${distressResult.signals.join('; ')}`,
      `DISTRESS SCORE: ${distressResult.score}/10`,
      `TRIGGER: ${distressResult.type}`,
      `RECENT CONTEXT SUMMARY: ${contextSnippet}`,
      '',
      'ANIMAL CHOICES (pick best match for user preferences, then emotional fit):',
      'bear - warm hug, physical grounding comfort',
      'cat - calm, breathing, meditation serenity',
      'owl - wisdom, gratitude, gentle reflection',
      'deer - hope, affirmation, tender gentleness',
      'turtle - learning, patience, slow steady growth',
      'bunny - soft cozy comfort, cute pet safety',
      'elephant - gentle giant strength, cute baby warmth',
      'butterfly - transformation, beautiful nature, growth',
      'fox - anime/mystical wonder, Totoro magic, sparkle',
      'puppy - playful warmth, cute pet companion',
      '',
      `AVAILABLE ACTIVITIES:\n${activitiesJson}`,
      '',
      'RULES:',
      '- insight: 1-2 warm sentences directly acknowledging the distress signals',
      '- benefit: 1 sentence on why this specific activity helps right now',
      '- encouragement: max 10 words, uplifting',
      '- animal: match user image preferences first, emotional fit second',
      '- activity: match to distress type (breathing/meditation for anxiety/sleep, therapy for deep distress, gratitude for low mood)',
      '',
      'Respond with ONLY a valid JSON object:',
      '{"animal":"...","cardType":"...","insight":"...","benefit":"...","encouragement":"...","activity":{"stack":"...","screen":"...","params":{},"label":"..."}}',
    ].join('\n');
  }

  private async generateCard_internal(userMessage: string): Promise<WellnessCardGenerated | null> {
    try {
      const result = await qwenModelService.generateResponse(userMessage, {
        maxTokens: 160,
        temperature: 0.72,
        systemPrompt: WELLNESS_CARD_SYSTEM_PROMPT,
        conversationHistory: [],
      });
      return this.parseAndValidate(result.text);
    } catch (error) {
      console.warn('[WellnessCardGen] Generation error:', error);
      return null;
    }
  }

  private parseAndValidate(raw: string): WellnessCardGenerated | null {
    try {
      // Strip any markdown code fences the model might add
      const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
      const parsed = JSON.parse(cleaned);

      // Validate required string fields
      if (
        typeof parsed.insight !== 'string' || !parsed.insight.trim() ||
        typeof parsed.benefit !== 'string' || !parsed.benefit.trim() ||
        typeof parsed.encouragement !== 'string' || !parsed.encouragement.trim()
      ) {
        console.warn('[WellnessCardGen] Missing required text fields in response');
        return null;
      }

      // Validate and sanitize animal
      const animal: ComfortAnimalType = VALID_ANIMALS.includes(parsed.animal)
        ? parsed.animal
        : 'bear';

      // Validate and sanitize cardType
      const cardType: CardType = VALID_CARD_TYPES.includes(parsed.cardType)
        ? parsed.cardType
        : 'affirmation';

      // Validate and sanitize activity
      const activity = this.validateActivity(parsed.activity);

      return {
        animal,
        cardType,
        insight: parsed.insight.trim(),
        benefit: parsed.benefit.trim(),
        encouragement: parsed.encouragement.trim(),
        activity,
      };
    } catch (error) {
      console.warn('[WellnessCardGen] JSON parse error:', error);
      return null;
    }
  }

  private validateActivity(raw: any): ActivityRoute {
    if (!raw || typeof raw.stack !== 'string' || typeof raw.screen !== 'string') {
      console.warn('[WellnessCardGen] Invalid activity in response — using fallback');
      return { ...WELLNESS_FALLBACK_ACTIVITY, params: { ...WELLNESS_FALLBACK_ACTIVITY.params } };
    }

    // Verify it's a known stack/screen combo
    const match = WELLNESS_CARD_ACTIVITIES.find(
      a => a.stack === raw.stack && a.screen === raw.screen
    );
    if (!match) {
      console.warn(`[WellnessCardGen] Unknown activity ${raw.stack}/${raw.screen} — using fallback`);
      return { ...WELLNESS_FALLBACK_ACTIVITY, params: { ...WELLNESS_FALLBACK_ACTIVITY.params } };
    }

    return {
      stack: raw.stack,
      screen: raw.screen,
      params: raw.params && typeof raw.params === 'object' ? raw.params : {},
      label: typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : match.label,
    };
  }

  private async readCache(userId: string, currentScore: number): Promise<WellnessCardGenerated | null> {
    try {
      const raw = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
      if (!raw) return null;

      const cache: CardCache = JSON.parse(raw);
      const age = Date.now() - cache.generatedAt;
      const scoreDiff = Math.abs(cache.distressScore - currentScore);

      if (age < CACHE_TTL_MS && scoreDiff <= 1) {
        return cache.card;
      }

      return null;
    } catch {
      return null;
    }
  }

  private async writeCache(userId: string, card: WellnessCardGenerated, score: number): Promise<void> {
    try {
      const cache: CardCache = { card, generatedAt: Date.now(), distressScore: score };
      await AsyncStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(cache));
    } catch (error) {
      console.warn('[WellnessCardGen] Cache write error:', error);
    }
  }
}

export default WellnessCardGeneratorService.getInstance();
