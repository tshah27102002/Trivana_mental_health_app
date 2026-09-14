# Model-Driven Wellness Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace static wellness card templates with on-device Qwen model generation — personalized content, model-chosen comfort animal (based on signup image prefs), and proper navigation to all app activities.

**Architecture:** `WellnessProbeService` retains rule-based distress scoring unchanged; it delegates content generation to the new `WellnessCardGeneratorService`, which prompts `QwenModelService`, parses a typed JSON response, caches it, and calls `showCard`. Five new comfort animal SVGs extend the existing set to 10, matched to signup preferences stored in `user_onboarding_responses` AsyncStorage.

**Tech Stack:** TypeScript, React Native, llama.rn (Qwen2.5-3B), AsyncStorage, react-native-svg

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/config/wellnessCardSystemPrompt.ts` | **Create** | System prompt string for card generation |
| `src/services/WellnessCardGeneratorService.ts` | **Create** | Prompt building, model call, JSON parse, cache, error handling |
| `src/components/WellnessCard/ComfortAnimalSVGs.tsx` | **Modify** | +5 new SVG animals, extend `ComfortAnimalType` |
| `src/services/WellnessProbeService.ts` | **Modify** | Wire `checkAndRecommend` + `generateStrengthCard` to generator |
| `src/components/WellnessCard/WellnessCardModal.tsx` | **Modify** | RAGChat nav special case + `handleBegin` cleanup |
| `src/navigation/MainNavigator.tsx` | **Modify** | Silent model warm-up on mount |

---

## Task 1: System Prompt Config

**Files:**
- Create: `src/config/wellnessCardSystemPrompt.ts`

- [ ] **Step 1: Create the file**

```typescript
// src/config/wellnessCardSystemPrompt.ts

export const WELLNESS_CARD_SYSTEM_PROMPT =
  'You are Vana\'s wellness card generator in the Trivana mental health app for college students. ' +
  'Generate exactly ONE wellness card as a JSON object. No explanation. No markdown. Pure JSON only.';

export const WELLNESS_CARD_ACTIVITIES = [
  { stack: 'Mindfulness', screen: 'BreathingExercise', params: { autoStart: true }, label: 'Try a Breathing Exercise' },
  { stack: 'Mindfulness', screen: 'Meditation', params: { mode: 'meditation' }, label: 'Start a Meditation' },
  { stack: 'Mindfulness', screen: 'Meditation', params: { mode: 'body_scan' }, label: 'Try a Body Scan' },
  { stack: 'Mindfulness', screen: 'MindfulWalking', params: {}, label: 'Go for a Mindful Walk' },
  { stack: 'Journal', screen: 'GratitudeJournal', params: {}, label: 'Write a Gratitude Entry' },
  { stack: 'Journal', screen: 'NewEntryJournal', params: {}, label: 'Write in Your Journal' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'emotion_mapping' }, label: 'Try Emotion Mapping' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'anxiety_dialogue' }, label: 'Try an Anxiety Dialogue' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'cbt_patterns' }, label: 'Explore CBT Patterns' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'letter_to_emotion' }, label: 'Write a Letter to Your Emotion' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: '5_whys' }, label: 'Try the 5 Whys' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'future_self' }, label: 'Visualize Your Future Self' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'trauma_safe_place' }, label: 'Try Safe Place Visualization' },
  { stack: 'Goals', screen: 'GoalsHome', params: {}, label: 'Check Your Goals' },
  { stack: 'RAGChat', screen: 'RAGChat', params: {}, label: 'Chat with Vana' },
] as const;

export const WELLNESS_FALLBACK_ACTIVITY = WELLNESS_CARD_ACTIVITIES[0]; // Breathing Exercise
```

- [ ] **Step 2: Commit**

```bash
git add src/config/wellnessCardSystemPrompt.ts
git commit -m "feat(wellness): add wellness card system prompt and activity menu config"
```

---

## Task 2: WellnessCardGeneratorService

**Files:**
- Create: `src/services/WellnessCardGeneratorService.ts`

This is the core new service. It:
1. Reads signup preferences from `user_onboarding_responses` AsyncStorage
2. Builds a model prompt from distress signals + prefs + activities
3. Calls `QwenModelService.generateResponse()` with 15s timeout via `Promise.race`
4. Parses and validates the JSON response
5. Caches result in AsyncStorage
6. Returns the validated card or `null` on any failure

- [ ] **Step 1: Create the service file**

```typescript
// src/services/WellnessCardGeneratorService.ts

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
  triggerActivity: string;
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
const GENERATION_TIMEOUT_MS = 15_000;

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
  'cute-anime': 'Cute anime / Totoro',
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
      // Check model readiness first — skip immediately if not ready
      if (!qwenModelService.isModelInitialized()) {
        console.log('[WellnessCardGen] Model not initialized — skipping generation');
        return null;
      }

      // Check cache
      const cached = await this.readCache(input.userId, input.distressResult.score);
      if (cached) {
        console.log('[WellnessCardGen] Returning cached card');
        return cached;
      }

      // Read user image preferences from onboarding
      const imagePrefs = await this.readImagePrefs();

      // Build prompt
      const userMessage = this.buildPrompt(input, imagePrefs);

      // Generate with timeout
      const generated = await this.generateWithTimeout(userMessage);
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

  private async readImagePrefs(): Promise<string> {
    try {
      const raw = await AsyncStorage.getItem('user_onboarding_responses');
      if (!raw) return 'No preference specified';

      const responses: Array<{ questionId: string; answer: string | string[] }> = JSON.parse(raw);
      const entry = responses.find(r => r.questionId === 'mood_boosting_images');
      if (!entry || !Array.isArray(entry.answer) || entry.answer.length === 0) {
        return 'No preference specified';
      }

      const labels = (entry.answer as string[])
        .map(id => PREF_ID_TO_LABEL[id] ?? id)
        .join(', ');
      return labels;
    } catch {
      return 'No preference specified';
    }
  }

  private buildPrompt(input: GenerateCardInput, imagePrefs: string): string {
    const { distressResult, triggerActivity, context } = input;
    const contextSnippet = context.slice(0, 200).trim();
    const activitiesJson = JSON.stringify(WELLNESS_CARD_ACTIVITIES, null, 0);

    return [
      `USER MOOD IMAGE PREFERENCES: ${imagePrefs}`,
      `DISTRESS SIGNALS: ${distressResult.signals.join('; ')}`,
      `DISTRESS SCORE: ${distressResult.score}/10`,
      `TRIGGER: ${triggerActivity}`,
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

  private async generateWithTimeout(userMessage: string): Promise<WellnessCardGenerated | null> {
    const timeoutPromise = new Promise<null>(resolve =>
      setTimeout(() => resolve(null), GENERATION_TIMEOUT_MS)
    );

    const generationPromise = (async (): Promise<WellnessCardGenerated | null> => {
      try {
        const result = await qwenModelService.generateResponse(userMessage, {
          maxTokens: 220,
          temperature: 0.72,
          systemPrompt: WELLNESS_CARD_SYSTEM_PROMPT,
          conversationHistory: [],
        });
        return this.parseAndValidate(result.text);
      } catch (error) {
        console.warn('[WellnessCardGen] Generation error:', error);
        return null;
      }
    })();

    const result = await Promise.race([generationPromise, timeoutPromise]);
    if (!result) {
      console.log('[WellnessCardGen] Generation timed out or failed — skipping card');
    }
    return result;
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
      return WELLNESS_FALLBACK_ACTIVITY;
    }

    // Verify it's a known stack/screen combo
    const match = WELLNESS_CARD_ACTIVITIES.find(
      a => a.stack === raw.stack && a.screen === raw.screen
    );
    if (!match) {
      console.warn(`[WellnessCardGen] Unknown activity ${raw.stack}/${raw.screen} — using fallback`);
      return WELLNESS_FALLBACK_ACTIVITY;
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
```

- [ ] **Step 2: Commit**

```bash
git add src/services/WellnessCardGeneratorService.ts src/config/wellnessCardSystemPrompt.ts
git commit -m "feat(wellness): add WellnessCardGeneratorService with model generation, caching, and validation"
```

---

## Task 3: Five New Comfort Animal SVGs

**Files:**
- Modify: `src/components/WellnessCard/ComfortAnimalSVGs.tsx`

Add 5 new SVG animals in the same style as the existing 5 (120px viewBox, `#3D3D50` outlines, soft pastel gradients, calm expressions). Each SVG uses a unique gradient ID — prefix all new gradient IDs to avoid SVG `<defs>` conflicts (React Native SVG shares a single SVG context on some renderers).

- [ ] **Step 1: Extend `ComfortAnimalType` and add all 5 new SVG components**

Open `src/components/WellnessCard/ComfortAnimalSVGs.tsx` and make the following changes:

**1a. Change the type on line 19:**
```typescript
// Before:
export type ComfortAnimalType = 'bear' | 'cat' | 'owl' | 'deer' | 'turtle';

// After:
export type ComfortAnimalType = 'bear' | 'cat' | 'owl' | 'deer' | 'turtle'
  | 'bunny' | 'elephant' | 'butterfly' | 'fox' | 'puppy';
```

**1b. Add the 5 new components before the lookup map (after `CuriousTurtle`, before `COMFORT_ANIMALS`):**

```tsx
// ─── Cozy Bunny — cute pet ─────────────────────────────────────────────────
export const CozyBunny = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="bunny_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#EDE7F6" />
        <Stop offset="1" stopColor="#D1C4E9" />
      </SvgLinearGradient>
      <SvgLinearGradient id="bunny_fur" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#F3E5F5" />
        <Stop offset="1" stopColor="#E1BEE7" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#bunny_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Long ears */}
    <Ellipse cx="40" cy="22" rx="9" ry="20" fill="url(#bunny_fur)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="40" cy="22" rx="5" ry="15" fill="#F8BBD0" />
    <Ellipse cx="80" cy="22" rx="9" ry="20" fill="url(#bunny_fur)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="80" cy="22" rx="5" ry="15" fill="#F8BBD0" />
    {/* Head */}
    <Ellipse cx="60" cy="50" rx="26" ry="22" fill="url(#bunny_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes — gentle, closed */}
    <Path d="M46 46 Q50 50 54 46" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M66 46 Q70 50 74 46" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    {/* Nose */}
    <Ellipse cx="60" cy="54" rx="4" ry="3" fill="#F48FB1" stroke={OUTLINE} strokeWidth={1} />
    {/* Whiskers */}
    <Path d="M22 52 L44 54" stroke={OUTLINE} strokeWidth={1} strokeLinecap="round" />
    <Path d="M22 57 L44 56" stroke={OUTLINE} strokeWidth={1} strokeLinecap="round" />
    <Path d="M98 52 L76 54" stroke={OUTLINE} strokeWidth={1} strokeLinecap="round" />
    <Path d="M98 57 L76 56" stroke={OUTLINE} strokeWidth={1} strokeLinecap="round" />
    {/* Smile */}
    <Path d="M53 58 Q60 64 67 58" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Ellipse cx="42" cy="54" rx="5" ry="3" fill="#F48FB1" opacity={0.4} />
    <Ellipse cx="78" cy="54" rx="5" ry="3" fill="#F48FB1" opacity={0.4} />
    {/* Body */}
    <Ellipse cx="60" cy="84" rx="24" ry="20" fill="url(#bunny_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly */}
    <Ellipse cx="60" cy="86" rx="14" ry="12" fill="#F3E5F5" />
    {/* Paws */}
    <Ellipse cx="44" cy="96" rx="9" ry="6" fill="url(#bunny_fur)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="76" cy="96" rx="9" ry="6" fill="url(#bunny_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Cotton tail */}
    <Circle cx="88" cy="86" r="6" fill="white" stroke={OUTLINE} strokeWidth={1.2} />
  </Svg>
);

// ─── Baby Elephant — cute baby ─────────────────────────────────────────────
export const BabyElephant = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="eleph_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#E3F2FD" />
        <Stop offset="1" stopColor="#BBDEFB" />
      </SvgLinearGradient>
      <SvgLinearGradient id="eleph_skin" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#B0BEC5" />
        <Stop offset="1" stopColor="#90A4AE" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#eleph_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Big floppy ears */}
    <Ellipse cx="24" cy="48" rx="16" ry="22" fill="url(#eleph_skin)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="24" cy="48" rx="10" ry="16" fill="#ECEFF1" />
    <Ellipse cx="96" cy="48" rx="16" ry="22" fill="url(#eleph_skin)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="96" cy="48" rx="10" ry="16" fill="#ECEFF1" />
    {/* Head */}
    <Ellipse cx="60" cy="44" rx="28" ry="26" fill="url(#eleph_skin)" stroke={OUTLINE} strokeWidth={S} />
    {/* Trunk */}
    <Path d="M52 62 Q44 72 48 82 Q50 88 56 84" fill="url(#eleph_skin)" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    {/* Trunk tip */}
    <Ellipse cx="53" cy="84" rx="5" ry="4" fill="#90A4AE" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Eyes — big cute */}
    <Circle cx="48" cy="38" r="7" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="49" cy="37" r="3.5" fill={OUTLINE} />
    <Circle cx="50" cy="36" r="1.5" fill="white" />
    <Circle cx="72" cy="38" r="7" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Circle cx="73" cy="37" r="3.5" fill={OUTLINE} />
    <Circle cx="74" cy="36" r="1.5" fill="white" />
    {/* Blush */}
    <Ellipse cx="38" cy="46" rx="5" ry="3" fill="#F48FB1" opacity={0.5} />
    <Ellipse cx="82" cy="46" rx="5" ry="3" fill="#F48FB1" opacity={0.5} />
    {/* Body */}
    <Ellipse cx="60" cy="84" rx="26" ry="20" fill="url(#eleph_skin)" stroke={OUTLINE} strokeWidth={S} />
    {/* Stubby legs */}
    <Rect x="40" y="98" width="10" height="10" rx="5" fill="#90A4AE" stroke={OUTLINE} strokeWidth={S} />
    <Rect x="70" y="98" width="10" height="10" rx="5" fill="#90A4AE" stroke={OUTLINE} strokeWidth={S} />
    {/* Tiny tail */}
    <Path d="M86 82 Q94 78 92 86" fill="none" stroke="#90A4AE" strokeWidth={2.5} strokeLinecap="round" />
  </Svg>
);

// ─── Glowing Butterfly — beautiful nature ───────────────────────────────────
export const GlowingButterfly = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="bf_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#E0F2F1" />
        <Stop offset="1" stopColor="#B2DFDB" />
      </SvgLinearGradient>
      <SvgLinearGradient id="bf_wing_l" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#CE93D8" />
        <Stop offset="1" stopColor="#80DEEA" />
      </SvgLinearGradient>
      <SvgLinearGradient id="bf_wing_r" x1="1" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#80DEEA" />
        <Stop offset="1" stopColor="#CE93D8" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#bf_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Upper wings */}
    <Ellipse cx="36" cy="46" rx="24" ry="20" fill="url(#bf_wing_l)" stroke={OUTLINE} strokeWidth={S} transform="rotate(-20 36 46)" />
    <Ellipse cx="84" cy="46" rx="24" ry="20" fill="url(#bf_wing_r)" stroke={OUTLINE} strokeWidth={S} transform="rotate(20 84 46)" />
    {/* Wing markings */}
    <Circle cx="32" cy="42" r="5" fill="white" opacity={0.5} />
    <Circle cx="88" cy="42" r="5" fill="white" opacity={0.5} />
    {/* Lower wings */}
    <Ellipse cx="38" cy="72" rx="18" ry="14" fill="url(#bf_wing_l)" stroke={OUTLINE} strokeWidth={S} transform="rotate(15 38 72)" />
    <Ellipse cx="82" cy="72" rx="18" ry="14" fill="url(#bf_wing_r)" stroke={OUTLINE} strokeWidth={S} transform="rotate(-15 82 72)" />
    {/* Body */}
    <Ellipse cx="60" cy="58" rx="6" ry="22" fill="#4A148C" stroke={OUTLINE} strokeWidth={S} />
    {/* Head */}
    <Circle cx="60" cy="34" r="8" fill="#4A148C" stroke={OUTLINE} strokeWidth={S} />
    {/* Eyes */}
    <Circle cx="56" cy="32" r="2.5" fill="white" />
    <Circle cx="64" cy="32" r="2.5" fill="white" />
    {/* Antennae */}
    <Path d="M56 28 Q50 18 46 14" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <Circle cx="46" cy="14" r="3" fill="#CE93D8" stroke={OUTLINE} strokeWidth={1} />
    <Path d="M64 28 Q70 18 74 14" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    <Circle cx="74" cy="14" r="3" fill="#CE93D8" stroke={OUTLINE} strokeWidth={1} />
    {/* Sparkles */}
    <Path d="M16 32 L18 28 L20 32 L18 36 Z" fill="#FFD700" opacity={0.7} />
    <Path d="M100 36 L102 32 L104 36 L102 40 Z" fill="#FFD700" opacity={0.7} />
    <Path d="M26 80 L28 76 L30 80 L28 84 Z" fill="#FFD700" opacity={0.5} />
    <Path d="M90 78 L92 74 L94 78 L92 82 Z" fill="#FFD700" opacity={0.5} />
  </Svg>
);

// ─── Spirit Fox — anime/Totoro ──────────────────────────────────────────────
export const SpiritFox = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="fox_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFF3E0" />
        <Stop offset="1" stopColor="#FFE0B2" />
      </SvgLinearGradient>
      <SvgLinearGradient id="fox_fur" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFAB40" />
        <Stop offset="1" stopColor="#FF8F00" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#fox_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Pointy ears */}
    <Path d="M34 30 L28 8 L48 26 Z" fill="url(#fox_fur)" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M36 28 L32 12 L46 26 Z" fill="#FFCCBC" />
    <Path d="M86 30 L92 8 L72 26 Z" fill="url(#fox_fur)" stroke={OUTLINE} strokeWidth={S} />
    <Path d="M84 28 L88 12 L74 26 Z" fill="#FFCCBC" />
    {/* Head */}
    <Ellipse cx="60" cy="46" rx="26" ry="22" fill="url(#fox_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* White face marking */}
    <Ellipse cx="60" cy="52" rx="14" ry="12" fill="#FFF8E1" />
    {/* Anime-style large eyes */}
    <Ellipse cx="48" cy="42" rx="8" ry="9" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="49" cy="43" rx="5" ry="6" fill="#1A237E" />
    <Circle cx="50" cy="40" r="2" fill="white" />
    <Circle cx="47" cy="45" r="1" fill="white" />
    <Ellipse cx="72" cy="42" rx="8" ry="9" fill="white" stroke={OUTLINE} strokeWidth={1.5} />
    <Ellipse cx="73" cy="43" rx="5" ry="6" fill="#1A237E" />
    <Circle cx="74" cy="40" r="2" fill="white" />
    <Circle cx="71" cy="45" r="1" fill="white" />
    {/* Nose */}
    <Path d="M57 54 L60 58 L63 54 Z" fill="#FF5252" stroke={OUTLINE} strokeWidth={1} />
    {/* Smile */}
    <Path d="M54 59 Q60 65 66 59" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Body */}
    <Ellipse cx="60" cy="84" rx="22" ry="18" fill="url(#fox_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* White chest */}
    <Ellipse cx="60" cy="86" rx="12" ry="12" fill="#FFF8E1" />
    {/* Fluffy tail */}
    <Path d="M82 76 Q100 68 98 86 Q96 100 84 96 Q80 94 82 88" fill="#FFAB40" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    <Ellipse cx="92" cy="90" rx="6" ry="5" fill="white" stroke={OUTLINE} strokeWidth={1} />
    {/* Mystical sparkles */}
    <Path d="M18 40 L20 36 L22 40 L20 44 Z" fill="#FFD700" opacity={0.8} />
    <Path d="M98 30 L100 26 L102 30 L100 34 Z" fill="#FFD700" opacity={0.8} />
    <Path d="M14 70 L16 66 L18 70 L16 74 Z" fill="#CE93D8" opacity={0.7} />
    <Circle cx="102" cy="70" r="3" fill="#FFD700" opacity={0.6} />
    <Circle cx="20" cy="90" r="2.5" fill="#CE93D8" opacity={0.6} />
  </Svg>
);

// ─── Sleepy Puppy — cute pet ────────────────────────────────────────────────
export const SleepyPuppy = ({ size = 120 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 120 120">
    <Defs>
      <SvgLinearGradient id="puppy_bg" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFF8E1" />
        <Stop offset="1" stopColor="#FFECB3" />
      </SvgLinearGradient>
      <SvgLinearGradient id="puppy_fur" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#D7A86E" />
        <Stop offset="1" stopColor="#B8845A" />
      </SvgLinearGradient>
    </Defs>
    {/* Background */}
    <Circle cx="60" cy="60" r="56" fill="url(#puppy_bg)" stroke={OUTLINE} strokeWidth={S} />
    {/* Floppy ears */}
    <Ellipse cx="26" cy="50" rx="14" ry="20" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} transform="rotate(10 26 50)" />
    <Ellipse cx="94" cy="50" rx="14" ry="20" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} transform="rotate(-10 94 50)" />
    {/* Head */}
    <Ellipse cx="60" cy="46" rx="28" ry="24" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Muzzle */}
    <Ellipse cx="60" cy="54" rx="14" ry="10" fill="#E8C4A0" stroke={OUTLINE} strokeWidth={1.5} />
    {/* Nose */}
    <Ellipse cx="60" cy="50" rx="5" ry="4" fill={OUTLINE} />
    <Ellipse cx="59" cy="49" rx="2" ry="1.5" fill="white" opacity={0.4} />
    {/* Eyes — sleepy, half closed */}
    <Path d="M44 40 Q48 38 52 40" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M44 42 Q48 44 52 42" stroke={OUTLINE} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    <Path d="M68 40 Q72 38 76 40" stroke={OUTLINE} strokeWidth={2.5} fill="none" strokeLinecap="round" />
    <Path d="M68 42 Q72 44 76 42" stroke={OUTLINE} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    {/* Blush */}
    <Ellipse cx="40" cy="50" rx="6" ry="3.5" fill="#F5A5A5" opacity={0.5} />
    <Ellipse cx="80" cy="50" rx="6" ry="3.5" fill="#F5A5A5" opacity={0.5} />
    {/* Smile */}
    <Path d="M52 58 Q60 64 68 58" stroke={OUTLINE} strokeWidth={1.8} fill="none" strokeLinecap="round" />
    {/* Body */}
    <Ellipse cx="60" cy="84" rx="26" ry="20" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Belly */}
    <Ellipse cx="60" cy="86" rx="16" ry="13" fill="#E8C4A0" />
    {/* Paws front */}
    <Ellipse cx="44" cy="98" rx="10" ry="7" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} />
    <Ellipse cx="76" cy="98" rx="10" ry="7" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} />
    {/* Wagging tail */}
    <Path d="M84 76 Q96 66 98 74 Q100 82 90 80" fill="url(#puppy_fur)" stroke={OUTLINE} strokeWidth={S} strokeLinecap="round" />
    {/* Z's — sleepy (drawn as paths, no RN Text inside SVG) */}
    <Path d="M88 28 L96 28 L88 22 L96 22" stroke="#B0BEC5" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M96 18 L102 18 L96 13 L102 13" stroke="#B0BEC5" strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
```

**1c. Extend the `COMFORT_ANIMALS` map (replace the existing map at the bottom):**

```typescript
export const COMFORT_ANIMALS: Record<ComfortAnimalType, {
  Component: React.FC<{ size?: number }>;
  label: string;
}> = {
  bear:      { Component: HuggingBear,     label: 'Hugging Bear' },
  cat:       { Component: MeditatingCat,   label: 'Meditating Cat' },
  owl:       { Component: JournalingOwl,   label: 'Journaling Owl' },
  deer:      { Component: CheerfulDeer,    label: 'Cheerful Deer' },
  turtle:    { Component: CuriousTurtle,   label: 'Curious Turtle' },
  bunny:     { Component: CozyBunny,       label: 'Cozy Bunny' },
  elephant:  { Component: BabyElephant,    label: 'Baby Elephant' },
  butterfly: { Component: GlowingButterfly, label: 'Glowing Butterfly' },
  fox:       { Component: SpiritFox,       label: 'Spirit Fox' },
  puppy:     { Component: SleepyPuppy,     label: 'Sleepy Puppy' },
};
```

- [ ] **Step 2: Commit**

```bash
git add src/components/WellnessCard/ComfortAnimalSVGs.tsx
git commit -m "feat(wellness): add 5 new comfort animal SVGs (bunny, elephant, butterfly, fox, puppy)"
```

---

## Task 4: Wire WellnessProbeService to Generator

**Files:**
- Modify: `src/services/WellnessProbeService.ts`

Replace the 3 private static methods (`getCardContent`, `getAnimalForType`, `pickWeightedActivity`) with a single call to `WellnessCardGeneratorService.generateCard()`. Both `checkAndRecommend` and `generateStrengthCard` must pass the already-built `context` to the generator.

Key changes:
- In `checkAndRecommend`: after scoring, call `generateCard` instead of calling the 3 static methods
- In `generateStrengthCard`: build a strength context string and pass it to `generateCard`
- Delete the 3 private methods that are no longer used
- Import `WellnessCardGeneratorService` at the top

- [ ] **Step 1: Add the import at the top of WellnessProbeService.ts (after existing imports)**

```typescript
import wellnessCardGenerator from './WellnessCardGeneratorService';
```

- [ ] **Step 2: Replace the body of `checkAndRecommend` (lines 60–109)**

Replace from `const lines = this.getCardContent(type, signals);` through `showCardFn({...})` with the block below. **Important:** the existing `await this.markCardShown()` call on line ~87 (between `getCardContent` and `showCardFn`) is inside this replacement range — it must NOT remain. The new block places `markCardShown()` after the generator check so the rate-limit slot is only consumed if a card actually shows:

```typescript
      // Delegate content, animal, and activity to the model generator
      const generated = await wellnessCardGenerator.generateCard({
        distressResult: { score, type, signals },
        userId,
        triggerActivity,
        context,
      });

      if (!generated) {
        console.log('[WellnessProbe] Generator returned null — skipping card');
        return;
      }

      await this.markCardShown();
      // Invalidate cache after card is shown
      wellnessCardGenerator.invalidateCache(userId).catch(() => {});

      console.log(`[WellnessProbe] Showing ${generated.cardType} card — animal: ${generated.animal} → ${generated.activity.label}`);
      showCardFn({
        id: `wc_${Date.now()}`,
        type: generated.cardType,
        triggerActivity,
        insight: generated.insight,
        benefit: generated.benefit,
        encouragement: generated.encouragement,
        distressScore: score,
        signals,
        generatedAt: Date.now(),
        animal: generated.animal,
        activity: generated.activity,
      });
```

Note: move `markCardShown()` to AFTER the generator returns, so the rate limit slot is only consumed if a card will actually show.

- [ ] **Step 3: Replace `generateStrengthCard` (lines 580–607)**

```typescript
  async generateStrengthCard(
    userId: string,
    showCardFn: (card: any) => void
  ): Promise<void> {
    try {
      if (!(await this.isWithinRateLimit())) return;

      // Build a plain-text strengths summary for the generator context
      const strengthContext = await this.buildStrengthsContext(userId);
      const context = `STRENGTHS CONTEXT: ${strengthContext ?? 'User showed up today.'}`;

      const generated = await wellnessCardGenerator.generateCard({
        distressResult: { score: 2, type: 'affirmation', signals: ['Low mood logged'] },
        userId,
        triggerActivity: 'mood',
        context,
      });

      if (!generated) {
        console.log('[WellnessProbe] Strength card generator returned null — skipping');
        return;
      }

      await this.markCardShown();
      wellnessCardGenerator.invalidateCache(userId).catch(() => {});

      showCardFn({
        id: `wc_${Date.now()}`,
        type: generated.cardType,
        triggerActivity: 'mood' as TriggerActivity,
        insight: generated.insight,
        benefit: generated.benefit,
        encouragement: generated.encouragement,
        distressScore: 2,
        signals: ['Low mood logged'],
        generatedAt: Date.now(),
        animal: generated.animal,
        activity: generated.activity,
      });
    } catch (error) {
      console.warn('[WellnessProbe] Strength card error:', error);
    }
  }
```

- [ ] **Step 4: Delete the 4 now-unused private methods**

Remove the following 4 methods entirely from `WellnessProbeService`:
- `private getCardContent(...)` (lines ~213–434)
- `private async getStrengthContent(...)` (lines ~439–461)
- `private getAnimalForType(...)` (lines ~466–475)
- `private pickWeightedActivity(...)` (lines ~480–523)

Also remove the unused `CardLines` interface at the top of the file.

- [ ] **Step 5: Commit**

```bash
git add src/services/WellnessProbeService.ts
git commit -m "feat(wellness): wire WellnessProbeService to model-driven card generator"
```

---

## Task 5: Fix WellnessCardModal Navigation

**Files:**
- Modify: `src/components/WellnessCard/WellnessCardModal.tsx`

The `handleBegin` function currently uses the same navigation pattern for all activities. `RAGChat` is a direct tab (not a nested stack), so it needs a special case. Also verify that `TherapeuticJournal` params pass through correctly.

- [ ] **Step 1: Update `handleBegin` in `WellnessCardModal.tsx` (lines ~152–171)**

Replace the entire `handleBegin` function:

```typescript
  const handleBegin = () => {
    if (pendingCard.type === 'grounding') {
      setView('inline');
      return;
    }

    dismissCard();
    const { activity } = pendingCard;
    if (!activity) return;

    // RAGChat is a direct tab — no nested screen navigation
    if (activity.stack === 'RAGChat') {
      navigation.navigate('Main', { screen: 'RAGChat' } as any);
      return;
    }

    // All other stacks: navigate through Main → tab stack → screen
    navigation.navigate('Main', {
      screen: activity.stack,
      params: {
        screen: activity.screen,
        params: activity.params ?? {},
      },
    } as any);
  };
```

- [ ] **Step 2: Commit**

```bash
git add src/components/WellnessCard/WellnessCardModal.tsx
git commit -m "fix(wellness): add RAGChat special-case navigation in WellnessCardModal"
```

---

## Task 6: Auto Model Warm-up in MainNavigator

**Files:**
- Modify: `src/navigation/MainNavigator.tsx`

Add a silent `ensureModelReady()` call inside the existing `initializeAllSystems` async function, after the DataCollectionContext init. This piggybacks on the existing init flow so there's no new useEffect or timing complexity.

- [ ] **Step 1: Add import at top of MainNavigator.tsx**

After the existing imports, add:
```typescript
import qwenModelService from '../services/qwenModelService';
```

- [ ] **Step 2: Add warm-up call inside `initializeAllSystems` (after `initializeDataCollection`)**

In the existing `initializeAllSystems` function, after the `await initializeDataCollection(user.id);` line and its `if (!isMounted) return;` guard, add:

```typescript
          // Silently warm up the on-device model for wellness card generation
          qwenModelService.ensureModelReady().catch((err: any) => {
            console.log('[MainNavigator] Model warm-up deferred:', err?.message ?? err);
          });
```

- [ ] **Step 3: Commit**

```bash
git add src/navigation/MainNavigator.tsx
git commit -m "feat(wellness): silently warm up Qwen model on app launch for card generation"
```

---

## Task 7: Manual Verification

No automated test runner is configured for this React Native project. Verify the feature works correctly by testing the following scenarios on a device or simulator.

- [ ] **Step 1: Verify model warm-up on fresh launch**

Launch the app as an authenticated user. Check the Metro/logcat logs for:
```
[MainNavigator] All systems initialized
[QwenModel] Model initialized
```
If model is not yet downloaded, you should see download progress logs instead, with no crash or user-facing error.

- [ ] **Step 2: Trigger a wellness card via low mood**

In the app, log a mood of 1 ("Struggling") or 2 ("Low"). Wait up to 15 seconds. Verify:
- A wellness card modal slides up
- The animal displayed is NOT always deer (it varies based on signup prefs)
- The insight text is personalized and not from the old static template list
- The CTA button label matches the recommended activity

- [ ] **Step 3: Verify correct navigation from the card**

Tap the CTA button on a card that recommends:
- A Mindfulness activity → should navigate to the Mindfulness tab and open the correct screen
- A TherapeuticJournal activity → should open `TherapeuticJournalScreen` with the correct `therapy_type` param
- A Goals activity → should navigate to the Goals tab → GoalsHome
- A "Chat with Vana" activity → should navigate directly to the RAGChat tab

- [ ] **Step 4: Verify error handling when model is not ready**

In `WellnessCardGeneratorService.generateCard`, temporarily force `isModelInitialized()` to return `false`. Trigger a mood log. Verify no card appears and no crash occurs. Revert the change.

- [ ] **Step 5: Verify new animals render correctly**

Temporarily force `animal: 'bunny'`, `'elephant'`, `'butterfly'`, `'fox'`, `'puppy'` in a card and confirm the SVG renders correctly at both 110px (card view) and 70px (grounding view).

- [ ] **Step 6: Final commit — update spec with correct onboarding key**

```bash
git add -f docs/superpowers/specs/2026-03-24-model-driven-wellness-cards-design.md
git commit -m "docs: update spec with correct onboarding AsyncStorage key and preference IDs"
```
