# Vana RAG & Context Pipeline

Vana (the on-device AI companion) answers questions using a Retrieval-Augmented Generation pipeline that runs entirely on the device. No user data leaves the phone during a chat session.

---

## Architecture

```
On-device SQLite + API calls
          │
          ▼
DataSummarizationService     ← generates ~24 compact text chunks
          │
          ▼
RAGIndexManager              ← debounced rebuild (30 s delay)
          │                     triggers: foreground, periodic (2 h),
          │                     activity completion, explicit queueRebuild()
          ▼
OnDeviceRAGService           ← MiniLM-L6-v2 embeddings (Xenova/transformers)
          │                     cosine-similarity vector store
          │                     similarity threshold: 0.12
          ▼
DataContextBuilder           ← ~800-token context string
          │                     essential context (always included)
          │                     + top semantic search results
          │                     + alerts
          ▼
QwenModelService             ← Qwen2.5-3B-Instruct-Q4_K_M (llama.rn)
          │                     streaming inference
          ▼
RAGChatScreen                ← chat UI
```

---

## DataSummarizationService

**File:** `src/services/DataSummarizationService.ts`

Generates all chunks in parallel via `Promise.allSettled`. A failed chunk is silently dropped — the pipeline degrades gracefully.

### Chunk inventory

| Chunk | Data source | Content |
|-------|------------|---------|
| `profileChunk` | AsyncStorage (`user_profile`) | Name, age, major, university, goals |
| `weeklyBehavioralChunk` | SQLite `daily_features` | Step count, screen time, location patterns (7-day) |
| `sleepChunk` | SQLite `health_data` | Sleep hours, quality, consistency (7-day) |
| `activityChunk` | SQLite `activity_log` | Detected activity breakdown |
| `healthTrendsChunk` | SQLite `health_data` | Heart rate, HRV, calories, steps trends |
| `phoneUsageChunk` | SQLite `phone_usage` | Unlock count, total screen time |
| `topAppsChunk` | SQLite `phone_usage` | Most-used apps by category |
| `activityLogChunk` | SQLite `activity_log` | Raw activity timeline |
| `locationBehaviorChunk` | SQLite `daily_features` | Time at home/study/social/workout |
| `moodChunk` | SQLite `mood_entries` | Mood ratings and notes (7-day) |
| `phq4Chunk` | SQLite `phq4_assessments` | PHQ-4 scores, anxiety/depression subscales |
| `predictionChunk` | SQLite `predictions` | ML next-day PHQ-4 prediction |
| `breathingChunk` | SQLite `mindfulness_sessions` | Breathing sessions count, durations, patterns |
| `meditationChunk` | SQLite `mindfulness_sessions` | Meditation sessions, guided/unguided split |
| `mindfulWalkingChunk` | SQLite `mindfulness_sessions` | Walking sessions, steps, durations |
| `rewardsChunk` | `rewardsService.getRewardProfile()` | Level, tier, XP, gems, streak, multiplier, activity totals |
| `onboardingResponsesChunk` | AsyncStorage (`user_onboarding_responses`) | Wellness goals, preferences, stressors |
| `goalsChunk` | `goalsService.getGoals()` + `getTodayGoals()` | Active goals, categories, today's completion, top streaks |
| `achievementsQuestsChunk` | `rewardsService.getAchievements()` + `getQuests('all')` | Achievement progress, newly unlocked, near-completion, active quests |
| `derivedFeaturesChunk` | SQLite `derived_features` | Computed behavioral indicators |
| `standardJournalChunks(3)` | SQLite `journal_index` | Recent journal entries (up to 3) |
| `gratitudeJournalChunks(2)` | SQLite `journal_index` | Recent gratitude entries (up to 2) |
| `therapeuticJournalChunks(2)` | SQLite `journal_index` | Recent therapeutic journal entries (up to 2) |
| `advancedJournalChunks(2)` | SQLite `journal_index` | Recent advanced journal entries (up to 2) |

---

## RAGIndexManager

**File:** `src/services/RAGIndexManager.ts`

Manages when the vector index is rebuilt. Calls are debounced: multiple `queueRebuild()` calls within 30 seconds collapse into one rebuild.

### Rebuild triggers

Every screen that writes new data to SQLite calls `RAGIndexManager.queueRebuild()` so the index stays current:

| Screen / Service | Event |
|-----------------|-------|
| `PHQ4AssessmentScreen` | PHQ-4 submitted |
| `MeditationScreen` | Meditation session saved |
| `MindfulWalkingScreen` | Walking session saved |
| `BreathingExerciseScreen` | Breathing session indexed |
| `NewEntryJournalScreen` | Journal entry indexed |
| `GratitudeJournalScreen` | Gratitude entry saved |
| `TherapeuticJournalScreen` | Therapeutic entry saved |
| `AdvancedJournalScreen` | Advanced entry saved |
| `GoalsContext.checkIn()` | Goal check-in recorded |
| `App foreground` | `AppState` change to `'active'` |
| `Periodic` | Every 2 hours (background timer) |

### Adding a new rebuild trigger

```typescript
import RAGIndexManager from '../../services/RAGIndexManager';

// after any SQLite write:
RAGIndexManager.queueRebuild();
```

---

## OnDeviceRAGService

**File:** `src/services/onDeviceRAGService.ts`

Maintains an in-memory vector store of `{ id, embedding, content, type, tags }` entries.

- **Embedding model:** `Xenova/all-MiniLM-L6-v2` (384 dimensions)
- **Fallback:** TF-IDF (`SemanticEmbeddingService`)
- **Similarity:** cosine distance, threshold `0.12`
- **Max results returned:** 5 chunks per query

`addDocument()` can also be called directly (bypassing the full rebuild cycle) for immediate indexing of a new document — used by journal screens and `BreathingExerciseScreen`.

---

## DataContextBuilder

**File:** `src/services/DataContextBuilder.ts`

Assembles the final context string fed to Qwen. The budget is ~800 tokens.

### Context sections

1. **Essential context** (always included) — user profile, today's mood, recent PHQ-4, sleep last night, health snapshot, onboarding goals.
2. **Semantic search results** — top 5 chunks from `OnDeviceRAGService` matching the user's current query.
3. **Alerts** — urgent signals surfaced unconditionally (e.g., PHQ-4 in severe range, sleep < 5 h for 3+ nights, crisis-language detection).

### Alert conditions

| Alert | Condition |
|-------|-----------|
| High PHQ-4 | Total score ≥ 9 |
| Severe anxiety | Anxiety subscale ≥ 5 |
| Severe depression | Depression subscale ≥ 5 |
| Sleep deprivation | Avg sleep < 5 h over 3+ days |
| No recent activity | < 1 000 steps for 5+ consecutive days |

---

## QwenModelService

**File:** `src/services/qwenModelService.ts`

- **Model:** `Qwen2.5-3B-Instruct-Q4_K_M.gguf` (quantised, ~2 GB)
- **Runtime:** `llama.rn` (llama.cpp binding)
- **System prompt:** `src/config/vanaSystemPrompt.ts`
- **Warm-up:** `ensureModelReady()` is called once on `MainNavigator` mount so the first chat message loads instantly.

### Streaming

Responses stream token-by-token into the chat UI via an `onToken` callback, giving immediate feedback even on slower devices.

---

## Vana System Prompt

**File:** `src/config/vanaSystemPrompt.ts`

Instructs Vana to:
- Behave as a warm, empathetic college mental-health companion
- Reference user data from the RAG context naturally in conversation
- Mention Goals (streaks, completion) and Rewards (level, achievements) when contextually relevant
- Never diagnose; always recommend professional help for clinical concerns
- Recognise crisis language and provide crisis resources

---

## SemanticEmbeddingService

**File:** `src/services/semanticEmbeddingService.ts`

Provides embeddings in two tiers:

| Mode | Implementation | When used |
|------|---------------|-----------|
| Neural | `@xenova/transformers` MiniLM-L6-v2 | Model downloaded and ready |
| TF-IDF | Custom sparse vectors | Model not yet available |

The service switches automatically based on model availability. The neural mode produces significantly better retrieval quality.

---

## Extending the Pipeline

### Adding a new data chunk

1. Add a private `async xyzChunk(userId: string): Promise<string>` method to `DataSummarizationService`.
2. Call it in the `generateAllChunks()` parallel array.
3. Verify the method handles API/SQLite errors gracefully and returns an empty string on failure.

### Adding a new alert type

Add a condition in `DataContextBuilder.detectAlerts()`. Return a `string[]` of alert messages; they are prepended to the context unconditionally.

### Forcing an immediate rebuild

```typescript
RAGIndexManager.forceRebuild(); // skips debounce
```
