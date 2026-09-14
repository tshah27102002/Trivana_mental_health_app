# "Person I Want to Become" Micro-Goals Feature — Design Spec

## Overview

A goal-setting feature for the Trivana mental health app that helps teens and college students explore identity and build confidence through small, actionable daily/weekly tasks. Users set micro-goals via a card-based template gallery, check them off daily, earn rewards, and receive playful notifications to stay on track.

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Goal input | Template cards (A/B) + free-form custom | Quick to start, flexible for power users |
| Active goal limit | Unlimited (soft cap: 20 active) | Let users decide, but guard against abuse |
| Frequency | Flexible (daily, weekly, custom days) | Supports varied goal types |
| Notifications | Morning overview + evening nudge, customizable times | Not overwhelming, actionable |
| Inactivity nudges | Playful animal emoji messages | Engaging for teen audience |
| Rewards | Full integration (Gems, XP, Streaks, Achievements) | Leverages existing gamification system |
| Goal setup UI | Card-based gallery with custom option | Visual, approachable, low friction |
| Architecture | Standalone GoalsStack (new tab, replaces MLTest) | Follows existing app patterns, clean separation |

## Prerequisites & New Dependencies

- **`notifee`** (or `react-native-push-notification`): Required for local push notifications. Not currently in the project. Must be installed and linked for both iOS and Android before notification features work.
- **Rewards pipeline update**: The existing `rewardsController.js` has a hardcoded `validActivityTypes` allowlist that does not include `'goal'`. This must be updated (see Section 3).

---

## 1. Screens & Navigation

### GoalsStackNavigator (new bottom tab, replaces MLTest)

| Screen | Purpose |
|--------|---------|
| **GoalsHomeScreen** | Today's checklist — active goals grouped by "To Do" / "Completed Today". Quick-check buttons to mark done. Streak counter at top. |
| **GoalSetupScreen** | Card gallery of templates (Social, Fitness, Academic, Mindfulness, Self-Care, Custom). Tapping a template pre-fills a form: title, description, frequency picker (Daily / Weekly / Custom days), reminder time picker. "Custom" card opens a blank form. |
| **GoalDetailScreen** | Individual goal — completion history calendar, streak count, total Gems/XP earned, edit/pause/delete options. |
| **GoalAnalyticsScreen** | Overall progress — completion rate trends, best streaks, category breakdown chart. |

### Screen States

Each screen must handle these states:

| State | GoalsHomeScreen | GoalSetupScreen | GoalDetailScreen | GoalAnalyticsScreen |
|-------|----------------|-----------------|------------------|---------------------|
| **Empty** | "Set your first goal" CTA card with illustration | N/A (always shows templates) | N/A (requires goalId) | "Complete some goals to see your stats" message |
| **Loading** | Skeleton checklist cards | Skeleton template cards | Skeleton detail view | Skeleton charts |
| **Error** | "Couldn't load goals" with retry button | Toast on save failure | "Couldn't load goal" with retry | "Couldn't load analytics" with retry |
| **Populated** | Grouped checklist with check buttons | Template gallery grid | Calendar + stats + actions | Charts + trends |

### Dashboard Integration

A compact "Today's Goals" widget card on DashboardScreen:
- **Has goals**: Shows "X of Y goals done today" with a mini progress bar, tap navigates to GoalsHomeScreen
- **No goals yet**: Shows "Set your first micro-goal" CTA card, tap navigates to GoalSetupScreen
- Positioned after the existing quick-action cards

### Navigation Types

```typescript
type GoalsStackParamList = {
  GoalsHome: undefined;
  GoalSetup: { templateId?: string };
  GoalDetail: { goalId: string };
  GoalAnalytics: undefined;
};
```

---

## 2. Data Model

### Goal (MongoDB)

| Field | Type | Purpose |
|-------|------|---------|
| `user` | ObjectId (ref User) | Owner |
| `title` | String, required | "Talk to one new person" |
| `description` | String | Optional details |
| `category` | Enum: social, fitness, academic, mindfulness, self-care, custom | Goal category |
| `frequency` | Object: `{ type: 'daily' \| 'weekly' \| 'custom', days?: [0-6] }` | Custom days stores array like `[1,3,5]` for Mon/Wed/Fri |
| `reminderTime` | String | "08:00" — morning reminder time |
| `status` | Enum: active, paused, archived | Goal lifecycle |
| `currentStreak` | Number | Consecutive completions (updated on check-in) |
| `longestStreak` | Number | All-time best streak |
| `icon` | String | Emoji or icon name from template |
| `color` | String | Category color |
| `createdAt` | Date | Creation timestamp |
| `updatedAt` | Date | Last modified |

### GoalCheckIn (MongoDB)

| Field | Type | Purpose |
|-------|------|---------|
| `user` | ObjectId (ref User) | Owner |
| `goal` | ObjectId (ref Goal) | Which goal |
| `date` | Date | Check-in date (normalized to midnight) |
| `note` | String | Optional reflection |
| `gemsAwarded` | Number | Gems earned for this check-in |
| `xpAwarded` | Number | XP earned |

A check-in record existing = goal was completed for that date. Unchecking deletes the record and claws back the Gems/XP awarded.

### Indexes

- `GoalCheckIn: { user, goal, date }` — unique compound, prevents double check-ins
- `GoalCheckIn: { goal, date }` — descending, for streak computation
- `Goal: { user, status }` — fast lookup of active goals

### Streak Calculation

Persisted on the `Goal` model as `currentStreak` and `longestStreak`. Updated at write-time on each check-in/uncheck:
- **Check-in**: Compute streak from recent GoalCheckIn records (scan at most 90 days back), update `currentStreak`. Update `longestStreak` if current exceeds it.
- **Uncheck**: Recompute `currentStreak` from remaining records.

### Goal Lifecycle

| Status | Behavior |
|--------|----------|
| **active** | Appears on GoalsHomeScreen, notifications fire, streaks count |
| **paused** | Hidden from GoalsHomeScreen, notifications stop, streak is frozen (not broken). Resuming continues from where they left off. |
| **archived** | Permanently hidden, notifications stop, streak data preserved for analytics. Cannot be resumed. |

### Soft Cap

Maximum 20 active goals per user. Creating a 21st returns a friendly error: "You have 20 active goals — try pausing or archiving some before adding more." Enforced server-side on `POST /api/goals`.

---

## 3. Rewards Integration

### Required Changes to Existing Code

- **`backend/src/controllers/rewardsController.js`**: Add `'goal'` to `validActivityTypes` array
- **Frontend reward types**: Add `'goal'` to the activity type union in the rewards service/context

### Check-In Rewards

| Action | Gems | XP |
|--------|------|-----|
| Complete a single goal | +5 | +10 |
| Complete ALL goals for the day (minimum 3 active) | +15 bonus | +25 bonus |
| 7-day streak on a goal | +50 | +100 |
| 30-day streak on a goal | +200 | +500 |

### Goal-Specific Achievements

| Achievement | Trigger | Tier |
|-------------|---------|------|
| "First Step" | Complete first goal ever | Bronze |
| "Goal Setter" | Create 5 goals | Bronze |
| "Consistent" | 7-day streak on any goal | Silver |
| "Unstoppable" | 30-day streak on any goal | Gold |
| "All-Rounder" | Active goals in 3+ categories | Silver |
| "Perfect Day" | Complete all goals in a single day (3+ active goals) | Silver |

### Reward Flow

GoalCheckIn created → `goalController` → calls `rewardsController.awardActivityReward()` with `activityType: 'goal'` → streak check → achievement check → response with Gems/XP earned.

### Uncheck Behavior

When a user unchecks a goal: delete the GoalCheckIn record, deduct the `gemsAwarded` and `xpAwarded` that were recorded on that check-in from the user's rewards balance.

---

## 4. Notifications

### Scheduled Reminders (Local, on-device)

- **Morning** (default 8:00 AM, user-configurable): "Good morning! You have 3 goals today — let's get started!"
- **Evening** (default 8:00 PM, user-configurable): Only fires if incomplete goals remain. "You still have 2 goals left today — you got this!"

Scheduled locally using `notifee` (preferred) or `react-native-push-notification`. Notification times stored per-user in app settings (AsyncStorage), not per-goal.

### Playful Inactivity Nudges

Triggers when user hasn't opened the app OR hasn't completed any goals by evening. Rotates through messages:

- "Hey bear-y important person! Your goals miss you today" 🐻
- "Meow! Just a gentle paw-tap to check in on your goals" 🐱
- "Your goals are waiting like a puppy at the door!" 🐶
- "A little fox told me you have some goals to crush today" 🦊
- "Panda-ring to your success... come check off your goals!" 🐼
- "Hoppy reminder! Your goals are waiting for you" 🐰
- "Owl be honest... your goals need some love today" 🦉

Evening nudge checks if any `GoalCheckIn` exists for today — if not, fires a random animal message. User can toggle nudges on/off in goal settings.

---

## 5. Goal Templates (Frontend Config)

Pre-built template cards stored in a frontend config file (`src/config/goalTemplates.ts`), no API call needed:

| Category | Icon | Example Templates |
|----------|------|-------------------|
| **Social** | 🤝 | "Talk to someone new", "Call a friend", "Eat with someone" |
| **Fitness** | 💪 | "Walk 10 min", "Do 10 pushups", "Stretch for 5 min" |
| **Academic** | 📚 | "Study for 30 min", "Read 10 pages", "Review notes" |
| **Mindfulness** | 🧘 | "Meditate 5 min", "Deep breathing exercise", "Gratitude moment" |
| **Self-Care** | 🌱 | "Drink 8 glasses of water", "Sleep by 11pm", "No phone for 1 hour" |
| **Custom** | ✏️ | Blank form — user writes their own |

Each template pre-fills title + category + suggested daily frequency. User can edit everything before saving.

---

## 6. API Routes

All routes require existing auth middleware (`protect`/`requireAuth`), following the pattern in existing route files (e.g., `rewardsRoutes.js`).

```
GET    /api/goals                    — List user's active goals (paginated, max 20)
POST   /api/goals                    — Create new goal (enforces 20 active cap)
GET    /api/goals/:goalId            — Get goal details + streak info
PATCH  /api/goals/:goalId            — Update goal (edit/pause/archive)

POST   /api/goals/:goalId/checkin    — Complete goal for today (creates GoalCheckIn)
DELETE /api/goals/:goalId/checkin    — Uncomplete goal for today (deletes GoalCheckIn, claws back rewards)
GET    /api/goals/today              — Today's goals with check-in status
GET    /api/goals/analytics          — Completion rates, streaks, category stats
```

Note: No `DELETE /api/goals/:goalId` — archiving is handled via `PATCH` with `{ status: 'archived' }`.

---

## 7. Frontend Services & Context

### GoalsContext (React Context)

- `goals: Goal[]` — active goals
- `todayCheckIns: GoalCheckIn[]` — today's status
- `createGoal(data)`, `updateGoal(id, data)`, `archiveGoal(id)`
- `checkIn(goalId)`, `uncheckIn(goalId)`
- `refreshGoals()` — called on screen focus
- `stats: { totalStreak, completionRate, todayProgress }`

### goalsService.ts (API client)

Thin wrapper around API routes, follows existing service patterns (e.g., `journalService.ts`).

### GoalNotificationService.ts

- `scheduleReminders(goals)` — sets up morning/evening local notifications
- `scheduleInactivityNudge()` — evening check for app open / goal completion
- `cancelAll()` — cleanup on logout
- Uses `notifee` for local scheduling

---

## 8. File Structure

### Frontend (new files)

```
src/
  navigation/GoalsStackNavigator.tsx
  contexts/GoalsContext.tsx
  screens/main/goals/
    GoalsHomeScreen.tsx
    GoalSetupScreen.tsx
    GoalDetailScreen.tsx
    GoalAnalyticsScreen.tsx
  components/goals/
    GoalCard.tsx
    GoalTemplateCard.tsx
    GoalCheckInButton.tsx
    GoalStreakBadge.tsx
    DashboardGoalsWidget.tsx
  services/goalsService.ts
  services/GoalNotificationService.ts
  config/goalTemplates.ts
```

### Backend (new files)

```
backend/src/
  models/Goal.js
  models/GoalCheckIn.js
  controllers/goalController.js
  services/goalService.js
  routes/goalRoutes.js
```

### Modified files

```
src/navigation/MainNavigator.tsx              — add Goals tab, remove MLTest
src/types/navigation.ts                       — add GoalsStackParamList
src/screens/main/DashboardScreen.tsx           — add Today's Goals widget
backend/src/routes/index.js                   — register goalRoutes
backend/src/controllers/rewardsController.js  — add 'goal' to validActivityTypes
backend/src/models/Achievement.js             — add goal-specific achievements (seed data)
```
