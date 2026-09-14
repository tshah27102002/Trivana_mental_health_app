# Model-Driven Wellness Cards — Design Spec

**Date:** 2026-03-24
**Status:** Approved
**Feature:** Replace static affirmation/wellness card templates with on-device Qwen model generation, personalized animal selection based on signup preferences, and proper navigation to all app activities.

---

## 1. Problem Statement

The current `WellnessProbeService` detects user distress via rule-based scoring, then picks from a fixed set of 8 static templates per card type. The animal is always hardcoded to the card type (e.g. distress → always deer). Content is generic — it does not reflect the user's actual situation, name, preferences, or history. The feature has potential to be meaningfully personal; it currently is not.

---

## 2. Goals

- Model generates card content (insight, benefit, encouragement) tailored to the user's actual distress signals and context.
- Model selects the comfort animal based on the user's signup mood-image preferences (cute pet, cute baby, nature, anime/Totoro, other).
- Model recommends a specific in-app activity with correct navigation parameters.
- Card generation is non-blocking — triggered in background immediately after distress event, shown when ready.
- On-device model is auto-downloaded and initialized silently on first launch.
- Robust error handling: any failure silently skips the card with no user-facing error.

---

## 3. Non-Goals

- PHQ-4 assessment is NOT a valid activity recommendation target.
- No cloud API calls — generation stays fully on-device.
- No changes to the rule-based distress scoring logic in `WellnessProbeService`.
- No streaming output for card generation (card is shown after full JSON is ready).

---

## 4. Architecture

### 4.1 Component Map

| Component | Change | Role |
|-----------|--------|------|
| `WellnessProbeService` | Modified | Keeps distress scoring; delegates content/animal/activity to `WellnessCardGeneratorService` |
| `WellnessCardGeneratorService` | **New** | Prompts model, parses JSON, caches result, error handling |
| `ComfortAnimalSVGs` | Extended | +5 new animals: bunny, elephant, butterfly, fox, puppy |
| `WellnessCardContext` | No change | Already has all required types; generator reads prefs directly from AsyncStorage |
| `WellnessCardModal` | Minor update | Handles 10 animal types + new nav routes (Goals, RAGChat, TherapeuticJournal) |
| `MainNavigator` | Minor update | Calls `QwenModelService.ensureModelReady()` on mount — silent auto-download/init |

### 4.2 Data Flow

```
Mood log (score 1–2) / Journal save / Breathing complete
        ↓
WellnessProbeService.checkAndRecommend() OR generateStrengthCard()
        ↓
computeDistressScore() — rule-based, unchanged
        ↓  score ≥ 3 (or strength card path)
Rate limit check — pass
        ↓
WellnessCardGeneratorService.generateCard({
  distressResult,   // { score, type, signals }
  userId,
  userImagePrefs,   // from AsyncStorage 'user_mood_image_prefs'
  context           // from DataContextBuilder
})
        ↓  [background Promise, non-blocking to caller]
Check cache (AsyncStorage 'wellness_card_cache_{userId}')
  → fresh cache (< 30min) + similar score (±1) → return cached
  → otherwise → build prompt → call QwenModelService.generateResponse()
        ↓  max 15s timeout — if exceeded → skip card
Parse JSON response → validate schema
  → invalid JSON → skip card
  → unknown animal → fallback 'bear'
  → unknown activity → fallback Breathing Exercise
        ↓
Write to cache
        ↓
WellnessCardContext.showCard(card)
```

### 4.3 Auto Model Warm-up

In `MainNavigator` `useEffect` on mount (after auth):
```typescript
QwenModelService.ensureModelReady().catch(() => {
  // silent — model will be ready for next trigger
});
```
`ensureModelReady()` already handles download + init internally. No UI, no blocking.

---

## 5. WellnessCardGeneratorService

### 5.1 Interface

```typescript
interface GenerateCardInput {
  distressResult: DistressResult;    // { score, type, signals }
  userId: string;
  userImagePrefs: string[];          // e.g. ["Cute pet", "Cute anime scene or Totoro"]
  context: string;                   // built by DataContextBuilder
}

interface WellnessCardGenerated {
  animal: ComfortAnimalType;
  cardType: CardType;
  insight: string;
  benefit: string;
  encouragement: string;
  activity: ActivityRoute;           // { stack, screen, params?, label }
}
```

### 5.2 Cache Schema

```typescript
// AsyncStorage key: `wellness_card_cache_${userId}`
interface CardCache {
  card: WellnessCardGenerated;
  generatedAt: number;     // Date.now()
  distressScore: number;
}
// TTL: 30 minutes
// Invalidated: when card is shown (one-time use)
```

### 5.3 Model Prompt

**System prompt (separate from VANA_SYSTEM_PROMPT):**
```
You are Vana's wellness card generator in the Trivana mental health app for college students.
Generate exactly ONE wellness card as a JSON object. No explanation. No markdown. Pure JSON only.
```

**User message:**
```
USER MOOD IMAGE PREFERENCES: {imagePrefs}
DISTRESS SIGNALS: {signals}
DISTRESS SCORE: {score}/10
TRIGGER: {trigger}
RECENT CONTEXT SUMMARY: {contextSnippet}  (first 200 chars of context)

ANIMAL CHOICES (pick best match for user preferences, then emotional fit):
bear - warm hug, physical grounding comfort
cat - calm, breathing, meditation serenity
owl - wisdom, gratitude, gentle reflection
deer - hope, affirmation, tender gentleness
turtle - learning, patience, slow steady growth
bunny - soft cozy comfort, cute pet safety
elephant - gentle giant strength, cute baby warmth
butterfly - transformation, beautiful nature, growth
fox - anime/mystical wonder, Totoro magic, sparkle
puppy - playful warmth, cute pet companion

AVAILABLE ACTIVITIES:
[
  {"stack":"Mindfulness","screen":"BreathingExercise","params":{"autoStart":true},"label":"Try a Breathing Exercise"},
  {"stack":"Mindfulness","screen":"Meditation","params":{"mode":"meditation"},"label":"Start a Meditation"},
  {"stack":"Mindfulness","screen":"Meditation","params":{"mode":"body_scan"},"label":"Try a Body Scan"},
  {"stack":"Mindfulness","screen":"MindfulWalking","params":{},"label":"Go for a Mindful Walk"},
  {"stack":"Journal","screen":"GratitudeJournal","params":{},"label":"Write a Gratitude Entry"},
  {"stack":"Journal","screen":"NewEntryJournal","params":{},"label":"Write in Your Journal"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"emotion_mapping"},"label":"Try Emotion Mapping"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"anxiety_dialogue"},"label":"Try an Anxiety Dialogue"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"cbt_patterns"},"label":"Explore CBT Patterns"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"letter_to_emotion"},"label":"Write a Letter to Your Emotion"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"5_whys"},"label":"Try the 5 Whys"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"future_self"},"label":"Visualize Your Future Self"},
  {"stack":"Journal","screen":"TherapeuticJournal","params":{"therapy_type":"trauma_safe_place"},"label":"Try Safe Place Visualization"},
  {"stack":"Goals","screen":"GoalsHome","params":{},"label":"Check Your Goals"},
  {"stack":"RAGChat","screen":"RAGChat","params":{},"label":"Chat with Vana"}
]

RULES:
- insight: 1–2 warm sentences directly acknowledging the distress signals
- benefit: 1 sentence on why this specific activity helps right now
- encouragement: max 10 words, uplifting
- animal: match user image preferences first, emotional fit second
- activity: match to distress type (breathing/meditation for anxiety/sleep, therapy for deep distress, gratitude for low mood, goals/Vana for mild distress)

Respond with ONLY a valid JSON object matching this shape:
{"animal":"...","cardType":"...","insight":"...","benefit":"...","encouragement":"...","activity":{"stack":"...","screen":"...","params":{},"label":"..."}}
```

### 5.4 Inference Parameters

```typescript
{
  maxTokens: 220,       // JSON fits in ~150 tokens, buffer for safety
  temperature: 0.72,    // slight creativity without going off-rails
  systemPrompt: WELLNESS_CARD_SYSTEM_PROMPT  // separate from VANA_SYSTEM_PROMPT
}
```

---

## 6. New Comfort Animals (5 additions)

All new SVGs follow the same style as existing: ~120px viewBox, bold `#3D3D50` outlines, soft pastel gradients, calm expressions.

| Key | Name | Signup Preference | Background Palette | Personality |
|-----|------|-------------------|--------------------|-------------|
| `bunny` | Cozy Bunny | Cute pet | Lavender (#EDE7F6 → #D1C4E9) | Soft, cozy, wrapped in warmth |
| `elephant` | Baby Elephant | Cute baby | Sky blue (#E3F2FD → #BBDEFB) | Gentle giant, big ears, sweet eyes |
| `butterfly` | Glowing Butterfly | Beautiful nature | Teal/purple (#E0F2F1 → #B2DFDB) | Wings open, sparkles, hopeful |
| `fox` | Spirit Fox | Cute anime / Totoro | Orange/cream (#FFF3E0 → #FFE0B2) | Mystical sparkles, anime-style eyes |
| `puppy` | Sleepy Puppy | Cute pet | Warm caramel (#FFF8E1 → #FFECB3) | Floppy ears, drowsy eyes, cozy |

`ComfortAnimalType` extends to: `'bear' | 'cat' | 'owl' | 'deer' | 'turtle' | 'bunny' | 'elephant' | 'butterfly' | 'fox' | 'puppy'`

New pastel color themes added to `TYPE_THEMES` in `WellnessCardModal` for any new card types if needed (existing 5 types cover all — new animals reuse existing type themes).

---

## 7. Navigation — Correct Routing

The `WellnessCardModal` is a sibling of `Tab.Navigator` inside `MainNavigator`. `useNavigation()` returns the Root Stack navigator.

### Standard nested route (all except RAGChat):
```typescript
navigation.navigate('Main', {
  screen: activity.stack,       // e.g. 'Mindfulness', 'Journal', 'Goals'
  params: {
    screen: activity.screen,    // e.g. 'BreathingExercise', 'TherapeuticJournal'
    params: activity.params,    // e.g. { therapy_type: 'emotion_mapping' }
  },
});
```

### RAGChat (direct tab, no nested screen):
```typescript
if (activity.stack === 'RAGChat') {
  navigation.navigate('Main', { screen: 'RAGChat' });
  return;
}
```

All navigation happens in `WellnessCardModal.handleBegin()` after `dismissCard()`.

---

## 8. Signup Preferences Integration

**AsyncStorage key:** `user_onboarding_responses` (written by `api.ts` login handler from backend)
**Shape:** `Array<{ questionId: string; question: string; answer: string | string[]; category: string }>`
**Target questionId:** `'mood_boosting_images'`
**Answer values:** `'cute-pet' | 'cute-baby' | 'beautiful-nature' | 'cute-anime' | 'funny-memes' | 'inspiring-quotes'`

**Animal mapping from preference IDs:**
- `cute-pet` → prefers `bunny` or `puppy`
- `cute-baby` → prefers `elephant`
- `beautiful-nature` → prefers `butterfly`
- `cute-anime` → prefers `fox`
- `funny-memes` / `inspiring-quotes` → no fixed animal, model picks emotionally

**Read by:** `WellnessCardGeneratorService` — parses `user_onboarding_responses`, extracts `mood_boosting_images` answer, passes human-readable preference labels to model prompt.

If key is missing or answer is empty → pass `"No preference specified"` → model picks based on emotional fit only.

---

## 9. Error Handling Summary

| Failure | Handling |
|---------|----------|
| Model not downloaded | Skip card silently |
| Model not initialized | Skip card silently |
| Generation timeout (>15s) | Abort via `Promise.race`, skip card |
| JSON parse error | Skip card, `console.warn` |
| Unknown `animal` value | Fallback to `'bear'` |
| Unknown `activity.stack/screen` | Fallback to Breathing Exercise |
| Any uncaught error | Catch-all, skip card, `console.warn` |
| Cache read/write failure | Proceed without cache |

No user-facing error states. The card either shows or doesn't.

---

## 10. Files to Create / Modify

### New
- `src/services/WellnessCardGeneratorService.ts`
- `src/config/wellnessCardSystemPrompt.ts`

### Modified
- `src/services/WellnessProbeService.ts` — replace `getCardContent()`, `getAnimalForType()`, `pickWeightedActivity()` with `WellnessCardGeneratorService.generateCard()`
- `src/components/WellnessCard/ComfortAnimalSVGs.tsx` — add 5 new SVG components + extend `ComfortAnimalType` union
- `src/components/WellnessCard/WellnessCardModal.tsx` — handle RAGChat navigation special case + new animal types
- `src/navigation/MainNavigator.tsx` — add `ensureModelReady()` on mount

Note: `WellnessCardContext.tsx` requires NO changes — `ActivityRoute` and `WellnessCard` types already support the new fields. Generator reads signup prefs from AsyncStorage directly.

---

## 11. Out of Scope (future work)

- Streaming card content into the modal as it generates
- User ability to re-generate a card
- A/B testing generated vs static content
- Server-side generation fallback
