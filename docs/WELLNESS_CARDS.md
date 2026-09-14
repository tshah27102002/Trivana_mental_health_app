# Wellness Card System

Proactive mental health nudges surfaced at key moments during the user's day. When Vana detects elevated distress or the user completes a high-value activity, a pastel bottom-sheet card appears with a comfort animal, an insight, and a direct route into a relevant feature.

All cards (except crisis) are **LLM-generated** using Qwen2.5-3B on-device. Crisis cards (suicidal ideation detected) are **pre-defined** and bypass the model entirely, showing the iCall helpline immediately.

---

## Overview

```
Activity completion / distress detection
        │
        ▼
WellnessProbeService          ← crisis check (BEFORE rate limit)
        │                        rate-limit guard (5 min dev / 4 h prod)
        │                        distress scoring (threshold ≥ 2)
        │                        image-pref reading
        ▼
WellnessCardGeneratorService  ← AsyncStorage cache (30-min TTL, ±1 drift)
        │                        waitForModelIfDownloaded (30s wait)
        │                        Qwen2.5-3B prompt → JSON parse (no timeout)
        ▼
WellnessCardContext           ← pendingCard state, showCard / dismissCard
        │
        ▼
WellnessCardModal             ← crisis view OR normal card view
                                 bottom-sheet UI, comfort animal SVG,
                                 cache invalidation, navigation routing
```

---

## Crisis Detection

Crisis detection runs **before** the rate-limit check so it is never suppressed.

**File:** `src/services/WellnessProbeService.ts`

### Keywords

```typescript
const CRISIS_KEYWORDS = [
  'suicidal', 'suicide', 'kill myself', 'end my life', 'want to die',
  'self-harm', 'self harm', 'hurt myself', 'cutting myself', 'overdose',
  "don't want to live", 'not worth living',
];
```

If any keyword matches (case-insensitive) in the context string, `detectCrisis()` returns `true` and a pre-defined crisis card is returned immediately — **no LLM call, no rate-limit check**.

### Crisis card content (predefined)

```
insight:      "You're showing incredible courage by reaching out or
               even pausing to notice how you're feeling. Your pain is real."
benefit:      "Talking to a trained counsellor can make a real difference.
               iCall provides free, confidential support right now."
encouragement: "You are not alone."
helplineText:  "iCall (India) — free counselling"
helplineNumber: "9152987821"
isCrisis:      true
```

### WellnessCardModal — Crisis view

When `card.isCrisis === true` the modal renders `CrisisCardView` instead of the normal `CardView`:

- Rose-red theme (`#FFF5F5` / `#E53E3E`)
- Comfort animal (bear by default)
- Insight + benefit from predefined card
- Helpline box with number `9152987821`
- **"Call Now"** button → `Linking.openURL('tel:9152987821')`
- **"Talk to Vana"** button → navigates to RAGChat tab
- No "Maybe Later" option

---

## Trigger Points

Every screen that completes a meaningful activity calls `WellnessProbeService.checkAndRecommend()` (or `generateStrengthCard()` for low-mood events) with a short delay so the completion animation finishes first.

| Screen | Trigger type | Delay | Method |
|--------|-------------|-------|--------|
| `BreathingExerciseScreen` | `'breathing'` | 3 s | `checkAndRecommend` |
| `MeditationScreen` | `'mindfulness'` | 3 s | `checkAndRecommend` |
| `MindfulWalkingScreen` | `'mindfulness'` | 3 s | `checkAndRecommend` |
| `NewEntryJournalScreen` | `'journal'` | 2 s | `checkAndRecommend` |
| `GratitudeJournalScreen` | `'journal'` | 2 s | `checkAndRecommend` |
| `TherapeuticJournalScreen` | `'journal'` | 2 s | `checkAndRecommend` |
| `AdvancedJournalScreen` | `'journal'` | 2 s | `checkAndRecommend` |
| `MainDashboardScreen` (mood ≥ 2) | `'mood'` | 2.5 s | `checkAndRecommend` |
| `MainDashboardScreen` (mood ≤ 1) | — | 2.5 s | `generateStrengthCard` |

---

## WellnessProbeService

**File:** `src/services/WellnessProbeService.ts`

### Rate limiting

```typescript
const MIN_INTERVAL_MS = __DEV__ ? 5 * 60 * 1000 : 4 * 60 * 60 * 1000;
const MAX_CARDS_PER_DAY = 10;
```

The last-shown timestamp is stored in `AsyncStorage` under `last_wellness_card_shown`. A card is only generated if the user has not seen one within the interval and the daily limit has not been reached.

**Crisis cards bypass the rate limit entirely.**

### Distress threshold

```typescript
const MIN_DISTRESS_SCORE = 2; // lowered from 3 — more sensitive detection
```

Cards are generated when `distressResult.score >= MIN_DISTRESS_SCORE`.

### Distress scoring

`computeDistressScore()` reads the last 7 days of data from SQLite and produces a 0–10 score:

| Signal | Weight |
|--------|--------|
| PHQ-4 total (normalized) | 30% |
| Mood average (inverted) | 25% |
| Sleep hours deficit | 20% |
| Activity level (inverted) | 15% |
| Journal sentiment (inverted) | 10% |

Multiple distress signals (≥ 2 distinct keywords in journal/context) add 2 points to the score.

A `DistressResult` carries `{ score, type: CardType, signals: string[] }`.

### Image-preference reading

`readImagePrefs()` reads `user_onboarding_responses` from AsyncStorage and maps preference IDs to human-readable labels passed to the generator prompt:

| Preference ID | Label |
|--------------|-------|
| `cute-pet` | Cute pet |
| `cute-baby` | Cute baby |
| `beautiful-nature` | Beautiful nature |
| `cute-anime` | Cute anime scene or Totoro |
| `funny-memes` | Funny memes |
| `inspiring-quotes` | Inspiring quotes |

### `TriggerActivity` type

```typescript
type TriggerActivity = 'mood' | 'journal' | 'breathing' | 'mindfulness';
```

Each trigger maps to a context query string used to pull semantically relevant RAG chunks before card generation.

---

## WellnessCardGeneratorService

**File:** `src/services/WellnessCardGeneratorService.ts`

### Model initialization

```typescript
if (!qwenModelService.isModelInitialized()) {
  const ready = await qwenModelService.waitForModelIfDownloaded(30_000);
  if (!ready) return null;  // model not downloaded — skip gracefully
}
```

`waitForModelIfDownloaded` polls up to 30 seconds. If the model is downloaded but still cold-initializing, the card waits for it instead of skipping.

### Generation (no timeout)

Card generation has **no timeout**. The app waits however long Qwen needs to generate a response. On cold start this may be 20–60 seconds; subsequent calls are faster due to context reuse.

### Input interface

```typescript
interface GenerateCardInput {
  distressResult: DistressResult;
  userId: string;
  userImagePrefs: string[];   // from WellnessProbeService.readImagePrefs()
  context: string;            // ~800-token RAG context string
}
```

### Caching

```
Cache key: wellness_card_cache_{userId}
TTL:       30 minutes
Score drift: ±1 — serves cached card if current score within 1 of cached score
```

On a cache hit, the cached `WellnessCardGenerated` object is returned immediately without invoking the model.

Cache is **invalidated** when the card is shown (`invalidateCache(userId)` called from all dismiss paths).

### Generation flow

1. Wait for model (`waitForModelIfDownloaded`, up to 30 s) — skip only if not downloaded
2. Read cache — return early on hit
3. Build prompt: system prompt + RAG context + user image preferences + trigger
4. Run Qwen2.5-3B inference (no timeout — always wait)
5. Parse JSON from model response
6. Validate fields; fall back to safe defaults on any invalid value

### Output interface

```typescript
interface WellnessCardGenerated {
  animal: ComfortAnimalType;
  cardType: CardType;
  insight: string;        // 1–2 sentence insight
  benefit: string;        // 1 sentence benefit statement
  encouragement: string;  // ≤10 words uplifting phrase
  activity: ActivityRoute;
}
```

### Fallbacks

| Field | Fallback |
|-------|---------|
| `animal` | `'bear'` |
| `cardType` | `'affirmation'` |
| `activity` | Copy of `WELLNESS_FALLBACK_ACTIVITY` (BreathingExercise) |
| Full failure | `null` (no card shown) |

---

## Wellness Card Types

Defined in `src/services/WellnessProbeService.ts` as `CardType`:

| Type | Theme colour | Button label |
|------|-------------|--------------|
| `grounding` | Green (`#4ADE80`) | Let's Ground Together |
| `breathing` | Blue (`#60A5FA`) | Start Breathing |
| `gratitude` | Amber (`#FBBF24`) | Open Journal |
| `educational` | Teal (`#2DD4BF`) | Learn More |
| `affirmation` | Rose (`#FB7185`) | I See My Strength |
| *(crisis)* | Red (`#E53E3E`) | Call Now (predefined) |

---

## Comfort Animals

Defined in `src/components/WellnessCard/ComfortAnimalSVGs.tsx`.

The LLM selects the animal based on **user image preferences first**, then emotional fit:

| ID | Animal | Best for |
|----|--------|---------|
| `bear` | Cozy Bear | grounding, physical comfort |
| `cat` | Sleepy Cat | breathing, meditation |
| `owl` | Wise Owl | gratitude, reflection |
| `deer` | Gentle Deer | affirmation, hope |
| `turtle` | Calm Turtle | educational, patience |
| `bunny` | Cozy Bunny | cute pet preference |
| `elephant` | Baby Elephant | cute baby preference |
| `butterfly` | Glowing Butterfly | beautiful nature, growth |
| `fox` | Spirit Fox | anime/Totoro preference |
| `puppy` | Sleepy Puppy | cute pet, playful warmth |

Each is a pure `react-native-svg` component accepting a `size?: number` prop (default 100). All gradient IDs are globally unique.

---

## Activity Routing

Defined in `src/config/wellnessCardSystemPrompt.ts` as `WELLNESS_CARD_ACTIVITIES`.

The LLM selects the activity based on distress type:
- Anxiety / sleep → breathing or meditation
- Deep distress → therapy journal
- Low mood → gratitude journal
- Crisis → Talk to Vana (RAGChat)

| Label | Stack | Screen |
|-------|-------|--------|
| Breathing Exercise | MindfulnessStack | Breathing |
| Body Scan Meditation | MindfulnessStack | Meditation |
| Mindful Walking | MindfulnessStack | MindfulWalking |
| Loving Kindness Meditation | MindfulnessStack | Meditation |
| Progressive Muscle Relaxation | MindfulnessStack | Meditation |
| Cognitive Restructuring | TherapeuticJournal | Therapeutic |
| Gratitude Practice | TherapeuticJournal | Therapeutic |
| Values Clarification | TherapeuticJournal | Therapeutic |
| Behavioural Activation | TherapeuticJournal | Therapeutic |
| Mindful Awareness | TherapeuticJournal | Therapeutic |
| Self-Compassion | TherapeuticJournal | Therapeutic |
| Emotional Processing | TherapeuticJournal | Therapeutic |
| Gratitude Journal | JournalStack | Gratitude |
| New Journal Entry | JournalStack | NewEntry |
| Chat with Vana | RAGChat | — |

RAGChat is a top-level tab (no nested screen), so `WellnessCardModal` uses a special-case navigation call:

```typescript
if (activity.stack === 'RAGChat') {
  navigation.navigate('Main', { screen: 'RAGChat' });
  return;
}
```

---

## WellnessCardModal

**File:** `src/components/WellnessCard/WellnessCardModal.tsx`

The modal is rendered inside `MainNavigator` (sibling of the tab navigator), giving it access to the root navigation stack. It is always mounted; visibility is controlled by `pendingCard !== null` in `WellnessCardContext`.

### Animation

Entry: parallel `spring` slide-up + `timing` fade-in.
Exit: parallel `timing` slide-down + `timing` fade-out.
A calming chime (`soundService.play('wellness')`) plays on entry.

### Views

**CrisisCardView** — shown when `card.isCrisis === true`. Red/rose theme. Displays helpline info, "Call Now" (phone dialer) and "Talk to Vana" buttons. No "Maybe Later" option.

**CardView** — shows comfort animal, badge, insight, benefit, encouragement, and the primary CTA button.

**GroundingView** — inline 5-4-3-2-1 grounding exercise. Five steps, each with a sensory icon and progress dots. The final step triggers `handleDismiss()`.

---

## QwenModelService — Context Busy Guard

**File:** `src/services/qwenModelService.ts`

llama.rn throws `"Context is busy"` if two completions run concurrently. A promise-chain mutex prevents this:

```typescript
private _completionLock: Promise<void> = Promise.resolve();

private acquireCompletionLock(): Promise<() => void> {
  let release!: () => void;
  const next = this._completionLock.then(() => new Promise<void>(r => { release = r; }));
  this._completionLock = next;
  return this._completionLock.then(() => release);
}
```

Both `generateResponse` and `generateStreamingResponse` acquire the lock before calling `context.completion()` and release it in `finally`.

---

## System Prompt

**File:** `src/config/wellnessCardSystemPrompt.ts`

The generator is instructed to return **pure JSON only** with no prose. The prompt includes:
- The user's current RAG context (~800 tokens, first 200 chars)
- Image/visual style preferences
- The trigger activity type
- The distress score and signals
- Available activity list

Example output:

```json
{
  "animal": "bunny",
  "cardType": "breathing",
  "insight": "It sounds like you've been carrying a heavy weight lately...",
  "benefit": "A few slow breaths can calm your nervous system right now.",
  "encouragement": "You've got this.",
  "activity": {
    "stack": "MindfulnessStack",
    "screen": "Breathing",
    "params": {},
    "label": "Start Breathing Exercise"
  }
}
```

---

## Adding a New Trigger Point

1. Import `WellnessProbeService` and `useWellnessCard` in the screen.
2. Destructure `showCard` from `useWellnessCard()`.
3. After the data-saving call succeeds, add:

```typescript
setTimeout(() => {
  WellnessProbeService.checkAndRecommend(userId, 'journal', showCard);
}, 2000);
```

4. Add `showCard` to the `useCallback` dependency array if applicable.

---

## Adding a New Comfort Animal

1. Create a new SVG component in `ComfortAnimalSVGs.tsx` following the existing pattern. Use a unique `gradientId`.
2. Extend `ComfortAnimalType`:
   ```typescript
   export type ComfortAnimalType = '...' | 'newanimal';
   ```
3. Add an entry to `COMFORT_ANIMALS`:
   ```typescript
   newanimal: { Component: NewAnimalComponent, label: 'New Animal' }
   ```
4. Add `'newanimal'` to `VALID_ANIMALS` in `WellnessCardGeneratorService.ts`.
