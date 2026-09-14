# Micro-Goals Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Person I Want to Become" micro-goals feature with a card-based template gallery, daily/weekly check-ins, playful notifications, and full gamification integration.

**Architecture:** New GoalsStack tab (replacing MLTest) with 4 screens, backed by Goal + GoalCheckIn MongoDB models, a GoalsContext for state, and a notification service. Rewards integration via existing `awardActivityReward` pipeline with `'goal'` added to valid types.

**Tech Stack:** React Native 0.80, TypeScript, React Navigation (native stack + bottom tabs), MongoDB/Mongoose, Express, notifee (new dependency, stubbed initially), Ionicons

**Spec:** `docs/superpowers/specs/2026-03-22-micro-goals-design.md`

**Note:** Notification support via `notifee` is stubbed in this plan. Install `@notifee/react-native` + pod install separately when ready to enable real notifications.

---

## File Map

### New Files

| File | Responsibility |
|------|---------------|
| `backend/src/models/Goal.js` | Goal schema (title, category, frequency, status, streaks) |
| `backend/src/models/GoalCheckIn.js` | Check-in schema (user, goal, date, rewards awarded) |
| `backend/src/controllers/goalController.js` | CRUD, check-in, uncheck, today, analytics endpoints |
| `backend/src/services/goalService.js` | Streak calculation, daily-goals-for-today logic |
| `backend/src/routes/goalRoutes.js` | Route definitions with auth middleware |
| `src/config/goalTemplates.ts` | Template card data (Social, Fitness, Academic, Mindfulness, Self-Care) |
| `src/services/goalsService.ts` | API client for goals endpoints |
| `src/contexts/GoalsContext.tsx` | Goals state provider (goals, checkIns, CRUD, stats) |
| `src/navigation/GoalsStackNavigator.tsx` | Stack navigator for goals screens |
| `src/screens/main/goals/GoalsHomeScreen.tsx` | Today's checklist with check-off buttons |
| `src/screens/main/goals/GoalSetupScreen.tsx` | Template gallery + custom goal form |
| `src/screens/main/goals/GoalDetailScreen.tsx` | Individual goal stats, calendar, edit/pause/archive |
| `src/screens/main/goals/GoalAnalyticsScreen.tsx` | Overall progress charts and trends |
| `src/components/goals/GoalCard.tsx` | Single goal row with check button + streak badge (inlines check-in button and streak badge) |
| `src/components/goals/GoalTemplateCard.tsx` | Template category card for setup gallery |
| `src/components/goals/DashboardGoalsWidget.tsx` | Compact widget for DashboardScreen |
| `src/services/GoalNotificationService.ts` | Local notification scheduling (morning/evening/nudge) |

### Modified Files

| File | Change |
|------|--------|
| `backend/src/app.js:23-34` | Import goalRoutes |
| `backend/src/app.js:194-207` | Mount `/api/goals` route |
| `backend/src/controllers/rewardsController.js:112` | Add `'goal'` to validActivityTypes |
| `src/types/navigation.ts:64-73` | Add `Goals` to MainTabParamList, add GoalsStackParamList |
| `src/navigation/MainNavigator.tsx:112-136` | Add Goals icon case, remove MLTest case |
| `src/navigation/MainNavigator.tsx:194-198` | Replace MLTest Tab.Screen with Goals |
| `src/screens/main/DashboardScreen.tsx` | Add DashboardGoalsWidget |

---

## Task 1: Backend — Goal Model

**Files:**
- Create: `backend/src/models/Goal.js`

- [ ] **Step 1: Create Goal schema**

```javascript
// backend/src/models/Goal.js
import mongoose from 'mongoose';

const goalSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
    index: true
  },
  title: {
    type: String,
    required: [true, 'Goal title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
    default: ''
  },
  category: {
    type: String,
    required: true,
    enum: {
      values: ['social', 'fitness', 'academic', 'mindfulness', 'self-care', 'custom'],
      message: '{VALUE} is not a valid category'
    }
  },
  frequency: {
    type: {
      type: String,
      required: true,
      enum: ['daily', 'weekly', 'custom']
    },
    days: {
      type: [Number],
      validate: {
        validator: function(v) {
          return v.every(d => d >= 0 && d <= 6);
        },
        message: 'Days must be between 0 (Sun) and 6 (Sat)'
      }
    }
  },
  reminderTime: {
    type: String,
    default: '08:00'
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'archived'],
    default: 'active',
    index: true
  },
  currentStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  longestStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  icon: {
    type: String,
    default: ''
  },
  color: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

goalSchema.index({ user: 1, status: 1 });

const Goal = mongoose.model('Goal', goalSchema);
export default Goal;
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/models/Goal.js
git commit -m "feat(goals): add Goal mongoose model"
```

---

## Task 2: Backend — GoalCheckIn Model

**Files:**
- Create: `backend/src/models/GoalCheckIn.js`

- [ ] **Step 1: Create GoalCheckIn schema**

```javascript
// backend/src/models/GoalCheckIn.js
import mongoose from 'mongoose';

const goalCheckInSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  goal: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Goal',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  note: {
    type: String,
    trim: true,
    maxlength: [500, 'Note cannot exceed 500 characters'],
    default: ''
  },
  gemsAwarded: {
    type: Number,
    default: 0,
    min: 0
  },
  xpAwarded: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

goalCheckInSchema.index({ user: 1, goal: 1, date: 1 }, { unique: true });
goalCheckInSchema.index({ goal: 1, date: -1 });

const GoalCheckIn = mongoose.model('GoalCheckIn', goalCheckInSchema);
export default GoalCheckIn;
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/models/GoalCheckIn.js
git commit -m "feat(goals): add GoalCheckIn mongoose model"
```

---

## Task 3: Backend — Goal Service

**Files:**
- Create: `backend/src/services/goalService.js`

- [ ] **Step 1: Create goal service with streak and today logic**

```javascript
// backend/src/services/goalService.js
import Goal from '../models/Goal.js';
import GoalCheckIn from '../models/GoalCheckIn.js';

const MAX_ACTIVE_GOALS = 20;

// Normalize a date to midnight UTC
function normalizeDate(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// Get the day of week (0=Sun, 6=Sat) for a date
function getDayOfWeek(date) {
  return new Date(date).getUTCDay();
}

// Check if a goal is scheduled for a given date
export function isGoalScheduledForDate(goal, date) {
  const freq = goal.frequency;
  if (freq.type === 'daily') return true;
  if (freq.type === 'weekly') return true; // weekly = any day in the week counts
  if (freq.type === 'custom') {
    return freq.days.includes(getDayOfWeek(date));
  }
  return false;
}

// Get today's goals for a user with check-in status
export async function getTodayGoals(userId) {
  const today = normalizeDate(new Date());
  const goals = await Goal.find({ user: userId, status: 'active' }).lean();

  const scheduledGoals = goals.filter(g => isGoalScheduledForDate(g, today));

  const checkIns = await GoalCheckIn.find({
    user: userId,
    goal: { $in: scheduledGoals.map(g => g._id) },
    date: today
  }).lean();

  const checkInMap = new Map(checkIns.map(c => [c.goal.toString(), c]));

  return scheduledGoals.map(g => ({
    ...g,
    completedToday: checkInMap.has(g._id.toString()),
    checkIn: checkInMap.get(g._id.toString()) || null
  }));
}

// Compute streak for a goal (scan at most 90 days back)
export async function computeStreak(goalId, frequency) {
  const today = normalizeDate(new Date());
  const ninetyDaysAgo = new Date(today);
  ninetyDaysAgo.setUTCDate(ninetyDaysAgo.getUTCDate() - 90);

  const checkIns = await GoalCheckIn.find({
    goal: goalId,
    date: { $gte: ninetyDaysAgo, $lte: today }
  }).sort({ date: -1 }).lean();

  const checkInDates = new Set(checkIns.map(c => normalizeDate(c.date).toISOString()));

  let streak = 0;
  let current = new Date(today);

  // If today has no check-in yet, start counting from yesterday
  // (user hasn't had a chance to check in today, shouldn't break streak)
  if (!checkInDates.has(normalizeDate(current).toISOString())) {
    current.setUTCDate(current.getUTCDate() - 1);
  }

  while (current >= ninetyDaysAgo) {
    const isScheduled = frequency.type === 'daily' ||
      (frequency.type === 'custom' && frequency.days.includes(getDayOfWeek(current))) ||
      frequency.type === 'weekly';

    if (isScheduled) {
      if (checkInDates.has(normalizeDate(current).toISOString())) {
        streak++;
      } else {
        break;
      }
    }
    // Skip non-scheduled days for custom frequency (don't break streak)
    current.setUTCDate(current.getUTCDate() - 1);
  }

  return streak;
}

// Update streak on Goal model after check-in
export async function updateGoalStreak(goalId) {
  const goal = await Goal.findById(goalId);
  if (!goal) return;

  const currentStreak = await computeStreak(goalId, goal.frequency);
  const longestStreak = Math.max(currentStreak, goal.longestStreak);

  await Goal.findByIdAndUpdate(goalId, { currentStreak, longestStreak });
  return { currentStreak, longestStreak };
}

// Check active goal count for soft cap
export async function getActiveGoalCount(userId) {
  return Goal.countDocuments({ user: userId, status: 'active' });
}

// Get analytics data
export async function getGoalAnalytics(userId) {
  const goals = await Goal.find({ user: userId }).lean();
  const activeGoals = goals.filter(g => g.status === 'active');

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);

  const checkIns = await GoalCheckIn.find({
    user: userId,
    date: { $gte: thirtyDaysAgo }
  }).lean();

  const categoryBreakdown = {};
  activeGoals.forEach(g => {
    categoryBreakdown[g.category] = (categoryBreakdown[g.category] || 0) + 1;
  });

  const bestStreak = Math.max(0, ...goals.map(g => g.longestStreak));
  const totalCheckIns = checkIns.length;

  return {
    totalGoals: goals.length,
    activeGoals: activeGoals.length,
    categoryBreakdown,
    bestStreak,
    totalCheckIns,
    last30Days: checkIns
  };
}

export { MAX_ACTIVE_GOALS };
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/services/goalService.js
git commit -m "feat(goals): add goal service with streak and analytics logic"
```

---

## Task 4: Backend — Goal Controller

**Files:**
- Create: `backend/src/controllers/goalController.js`

- [ ] **Step 1: Create controller with all endpoints**

```javascript
// backend/src/controllers/goalController.js
import Goal from '../models/Goal.js';
import GoalCheckIn from '../models/GoalCheckIn.js';
import {
  getTodayGoals,
  updateGoalStreak,
  getActiveGoalCount,
  getGoalAnalytics,
  MAX_ACTIVE_GOALS
} from '../services/goalService.js';

// Normalize date to midnight UTC
function normalizeDate(date) {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// GET /api/goals — list active goals
export const getGoals = async (req, res) => {
  try {
    const goals = await Goal.find({ user: req.user._id, status: 'active' })
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ success: true, data: goals });
  } catch (error) {
    console.error('Error fetching goals:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch goals' });
  }
};

// POST /api/goals — create new goal
export const createGoal = async (req, res) => {
  try {
    const activeCount = await getActiveGoalCount(req.user._id);
    if (activeCount >= MAX_ACTIVE_GOALS) {
      return res.status(400).json({
        success: false,
        message: `You have ${MAX_ACTIVE_GOALS} active goals — try pausing or archiving some before adding more.`
      });
    }

    const { title, description, category, frequency, reminderTime, icon, color } = req.body;
    const goal = await Goal.create({
      user: req.user._id,
      title,
      description,
      category,
      frequency,
      reminderTime,
      icon,
      color
    });

    res.status(201).json({ success: true, data: goal });
  } catch (error) {
    console.error('Error creating goal:', error);
    res.status(500).json({ success: false, message: 'Failed to create goal' });
  }
};

// GET /api/goals/today — today's goals with check-in status
export const getTodayGoalsHandler = async (req, res) => {
  try {
    const goals = await getTodayGoals(req.user._id);
    res.status(200).json({ success: true, data: goals });
  } catch (error) {
    console.error('Error fetching today goals:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch today goals' });
  }
};

// GET /api/goals/analytics — goal analytics
export const getGoalAnalyticsHandler = async (req, res) => {
  try {
    const analytics = await getGoalAnalytics(req.user._id);
    res.status(200).json({ success: true, data: analytics });
  } catch (error) {
    console.error('Error fetching goal analytics:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch analytics' });
  }
};

// GET /api/goals/:goalId — get goal detail
export const getGoalDetail = async (req, res) => {
  try {
    const goal = await Goal.findOne({ _id: req.params.goalId, user: req.user._id }).lean();
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found' });
    }

    const checkIns = await GoalCheckIn.find({ goal: goal._id })
      .sort({ date: -1 })
      .limit(90)
      .lean();

    res.status(200).json({ success: true, data: { ...goal, checkIns } });
  } catch (error) {
    console.error('Error fetching goal detail:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch goal detail' });
  }
};

// PATCH /api/goals/:goalId — update goal
export const updateGoal = async (req, res) => {
  try {
    const allowedFields = ['title', 'description', 'category', 'frequency', 'reminderTime', 'status', 'icon', 'color'];
    const updates = {};
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const goal = await Goal.findOneAndUpdate(
      { _id: req.params.goalId, user: req.user._id },
      updates,
      { new: true, runValidators: true }
    );

    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found' });
    }

    res.status(200).json({ success: true, data: goal });
  } catch (error) {
    console.error('Error updating goal:', error);
    res.status(500).json({ success: false, message: 'Failed to update goal' });
  }
};

// POST /api/goals/:goalId/checkin — complete goal for today
export const checkInGoal = async (req, res) => {
  try {
    const today = normalizeDate(new Date());
    const goal = await Goal.findOne({ _id: req.params.goalId, user: req.user._id });
    if (!goal) {
      return res.status(404).json({ success: false, message: 'Goal not found' });
    }
    if (goal.status !== 'active') {
      return res.status(400).json({ success: false, message: 'Goal is not active' });
    }

    // Check if already checked in
    const existing = await GoalCheckIn.findOne({ user: req.user._id, goal: goal._id, date: today });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Already checked in today' });
    }

    // Award rewards
    const baseGems = 5;
    const baseXP = 10;

    const checkIn = await GoalCheckIn.create({
      user: req.user._id,
      goal: goal._id,
      date: today,
      note: req.body.note || '',
      gemsAwarded: baseGems,
      xpAwarded: baseXP
    });

    // Update streak
    const streakData = await updateGoalStreak(goal._id);

    // Award via rewards pipeline
    try {
      const { awardActivityReward: awardReward } = await import('../utils/rewardHelpers.js');
      await awardReward(req.user._id, 'goal', checkIn._id.toString(), {
        customGems: baseGems,
        customXP: baseXP
      });
    } catch (rewardError) {
      console.error('Error awarding goal reward:', rewardError);
      // Don't fail the check-in if rewards fail
    }

    // Check if ALL goals completed today for bonus
    const todayGoals = await getTodayGoals(req.user._id);
    const allCompleted = todayGoals.length >= 3 && todayGoals.every(g => g.completedToday);

    if (allCompleted) {
      try {
        const { awardActivityReward: awardReward } = await import('../utils/rewardHelpers.js');
        await awardReward(req.user._id, 'goal', `all-goals-${today.toISOString()}`, {
          customGems: 15,
          customXP: 25
        });
      } catch (bonusError) {
        console.error('Error awarding all-goals bonus:', bonusError);
      }
    }

    res.status(201).json({
      success: true,
      data: {
        checkIn,
        streak: streakData,
        allCompleted,
        gemsAwarded: baseGems + (allCompleted ? 15 : 0),
        xpAwarded: baseXP + (allCompleted ? 25 : 0)
      }
    });
  } catch (error) {
    console.error('Error checking in goal:', error);
    res.status(500).json({ success: false, message: 'Failed to check in goal' });
  }
};

// DELETE /api/goals/:goalId/checkin — uncomplete goal for today
export const uncheckInGoal = async (req, res) => {
  try {
    const today = normalizeDate(new Date());
    const checkIn = await GoalCheckIn.findOneAndDelete({
      user: req.user._id,
      goal: req.params.goalId,
      date: today
    });

    if (!checkIn) {
      return res.status(404).json({ success: false, message: 'No check-in found for today' });
    }

    // Claw back rewards
    try {
      const UserRewards = (await import('../models/UserRewards.js')).default;
      await UserRewards.findOneAndUpdate(
        { user: req.user._id },
        {
          $inc: {
            gems: -(checkIn.gemsAwarded || 0),
            xp: -(checkIn.xpAwarded || 0),
            totalGemsEarned: -(checkIn.gemsAwarded || 0),
            totalXPEarned: -(checkIn.xpAwarded || 0)
          }
        }
      );
    } catch (clawbackError) {
      console.error('Error clawing back rewards:', clawbackError);
    }

    // Recalculate streak
    await updateGoalStreak(req.params.goalId);

    res.status(200).json({ success: true, message: 'Check-in removed' });
  } catch (error) {
    console.error('Error unchecking goal:', error);
    res.status(500).json({ success: false, message: 'Failed to uncheck goal' });
  }
};
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/controllers/goalController.js
git commit -m "feat(goals): add goal controller with CRUD and check-in endpoints"
```

---

## Task 5: Backend — Routes & Integration

**Files:**
- Create: `backend/src/routes/goalRoutes.js`
- Modify: `backend/src/app.js:23-34` (add import)
- Modify: `backend/src/app.js:194-207` (mount route)
- Modify: `backend/src/controllers/rewardsController.js:112` (add 'goal' to valid types)

- [ ] **Step 1: Create goal routes**

```javascript
// backend/src/routes/goalRoutes.js
import express from 'express';
import {
  getGoals,
  createGoal,
  getTodayGoalsHandler,
  getGoalAnalyticsHandler,
  getGoalDetail,
  updateGoal,
  checkInGoal,
  uncheckInGoal
} from '../controllers/goalController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();
router.use(protect);

// Static routes BEFORE parameterized routes
router.get('/today', getTodayGoalsHandler);
router.get('/analytics', getGoalAnalyticsHandler);

router.route('/')
  .get(getGoals)
  .post(createGoal);

router.route('/:goalId')
  .get(getGoalDetail)
  .put(updateGoal);

router.route('/:goalId/checkin')
  .post(checkInGoal)
  .delete(uncheckInGoal);

export default router;
```

- [ ] **Step 2: Mount routes in app.js**

In `backend/src/app.js`, add import at line ~34 (after `mlDataRoutes`):

```javascript
import goalRoutes from './routes/goalRoutes.js';
```

Add route mount at line ~207 (after `mlDataRoutes`):

```javascript
app.use('/api/goals', ensureDBConnection, goalRoutes);
```

- [ ] **Step 3: Add 'goal' to validActivityTypes**

In `backend/src/controllers/rewardsController.js:112`, change:

```javascript
const validActivityTypes = ['journal', 'breathing', 'assessment', 'chat', 'mood', 'mindfulness'];
```

to:

```javascript
const validActivityTypes = ['journal', 'breathing', 'assessment', 'chat', 'mood', 'mindfulness', 'goal'];
```

- [ ] **Step 4: Add 'goal' to rewardHelpers.js**

In `backend/src/utils/rewardHelpers.js`:

Add to `REWARD_CONFIG` (after the `mood` entry around line 36):
```javascript
goal: {
  baseGems: 5,
  baseXP: 10
},
```

Add to `activityCounterMap` (after the `mood` entry around line 110):
```javascript
goal: 'goalsCompleted'
```

This ensures the reward pipeline correctly processes goal check-ins, increments activity counters, and logs transactions properly.

- [ ] **Step 5: Commit**

```bash
git add backend/src/routes/goalRoutes.js backend/src/app.js backend/src/controllers/rewardsController.js backend/src/utils/rewardHelpers.js
git commit -m "feat(goals): add goal routes and integrate with rewards pipeline"
```

---

## Task 6: Backend — Streak Milestone Rewards & Achievement Seeds

**Files:**
- Modify: `backend/src/controllers/goalController.js` (checkInGoal function)

- [ ] **Step 1: Add streak milestone reward logic to checkInGoal**

In `backend/src/controllers/goalController.js`, after the `updateGoalStreak` call in `checkInGoal`, add streak milestone check:

```javascript
    // Check streak milestones for bonus rewards
    if (streakData) {
      const milestones = [
        { streak: 7, gems: 50, xp: 100 },
        { streak: 30, gems: 200, xp: 500 }
      ];
      for (const milestone of milestones) {
        if (streakData.currentStreak === milestone.streak) {
          try {
            const { awardActivityReward: awardReward } = await import('../utils/rewardHelpers.js');
            await awardReward(req.user._id, 'goal', `streak-${milestone.streak}-${goal._id}`, {
              customGems: milestone.gems,
              customXP: milestone.xp
            });
          } catch (milestoneError) {
            console.error(`Error awarding streak ${milestone.streak} milestone:`, milestoneError);
          }
        }
      }
    }
```

- [ ] **Step 2: Add goal achievement seed data**

Find the seed database file (`backend/src/utils/seedDatabase.js`) and add these goal achievements to the achievements seed array:

```javascript
// Goal-specific achievements
{ name: 'First Step', description: 'Complete your first goal', category: 'wellness', tier: 'bronze', gemsReward: 10, xpReward: 20, requirement: { type: 'count', activityType: 'goal', target: 1 }, icon: '👣', isActive: true, rarity: 'common' },
{ name: 'Goal Setter', description: 'Create 5 goals', category: 'wellness', tier: 'bronze', gemsReward: 25, xpReward: 50, requirement: { type: 'count', activityType: 'goal', target: 5 }, icon: '🎯', isActive: true, rarity: 'common' },
{ name: 'Consistent', description: '7-day streak on any goal', category: 'streak', tier: 'silver', gemsReward: 50, xpReward: 100, requirement: { type: 'streak', activityType: 'goal', target: 7 }, icon: '🔥', isActive: true, rarity: 'uncommon' },
{ name: 'Unstoppable', description: '30-day streak on any goal', category: 'streak', tier: 'gold', gemsReward: 200, xpReward: 500, requirement: { type: 'streak', activityType: 'goal', target: 30 }, icon: '⚡', isActive: true, rarity: 'rare' },
{ name: 'All-Rounder', description: 'Active goals in 3+ categories', category: 'wellness', tier: 'silver', gemsReward: 30, xpReward: 60, requirement: { type: 'milestone', activityType: 'goal', target: 3 }, icon: '🌈', isActive: true, rarity: 'uncommon' },
{ name: 'Perfect Day', description: 'Complete all goals in a single day (3+ goals)', category: 'wellness', tier: 'silver', gemsReward: 40, xpReward: 80, requirement: { type: 'milestone', activityType: 'goal', target: 1 }, icon: '⭐', isActive: true, rarity: 'uncommon' },
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/controllers/goalController.js backend/src/utils/seedDatabase.js
git commit -m "feat(goals): add streak milestone rewards and goal achievement seeds"
```

---

## Task 7: Frontend — Goal Templates Config

**Files:**
- Create: `src/config/goalTemplates.ts`

- [ ] **Step 1: Create template data**

```typescript
// src/config/goalTemplates.ts

export interface GoalTemplate {
  id: string;
  title: string;
  description: string;
  category: 'social' | 'fitness' | 'academic' | 'mindfulness' | 'self-care' | 'custom';
  icon: string;
  color: string;
  defaultFrequency: { type: 'daily' | 'weekly' | 'custom'; days?: number[] };
}

export interface GoalCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  gradient: string[];
  templates: GoalTemplate[];
}

export const GOAL_CATEGORIES: GoalCategory[] = [
  {
    id: 'social',
    name: 'Social',
    icon: '🤝',
    color: '#F59E0B',
    gradient: ['#F59E0B', '#D97706'],
    templates: [
      { id: 'social-1', title: 'Talk to someone new', description: 'Start a conversation with someone you don\'t usually talk to', category: 'social', icon: '🤝', color: '#F59E0B', defaultFrequency: { type: 'daily' } },
      { id: 'social-2', title: 'Call a friend', description: 'Reach out to a friend with a phone call', category: 'social', icon: '📞', color: '#F59E0B', defaultFrequency: { type: 'weekly' } },
      { id: 'social-3', title: 'Eat with someone', description: 'Share a meal with a friend or classmate', category: 'social', icon: '🍽️', color: '#F59E0B', defaultFrequency: { type: 'daily' } },
    ]
  },
  {
    id: 'fitness',
    name: 'Fitness',
    icon: '💪',
    color: '#EF4444',
    gradient: ['#EF4444', '#DC2626'],
    templates: [
      { id: 'fitness-1', title: 'Walk 10 minutes', description: 'Take a 10-minute walk outside', category: 'fitness', icon: '🚶', color: '#EF4444', defaultFrequency: { type: 'daily' } },
      { id: 'fitness-2', title: 'Do 10 pushups', description: 'Quick pushup set to build strength', category: 'fitness', icon: '💪', color: '#EF4444', defaultFrequency: { type: 'daily' } },
      { id: 'fitness-3', title: 'Stretch for 5 minutes', description: 'A gentle stretching routine', category: 'fitness', icon: '🧘', color: '#EF4444', defaultFrequency: { type: 'daily' } },
    ]
  },
  {
    id: 'academic',
    name: 'Academic',
    icon: '📚',
    color: '#3B82F6',
    gradient: ['#3B82F6', '#2563EB'],
    templates: [
      { id: 'academic-1', title: 'Study for 30 minutes', description: 'Focused study session without distractions', category: 'academic', icon: '📚', color: '#3B82F6', defaultFrequency: { type: 'daily' } },
      { id: 'academic-2', title: 'Read 10 pages', description: 'Read from a textbook or assigned reading', category: 'academic', icon: '📖', color: '#3B82F6', defaultFrequency: { type: 'daily' } },
      { id: 'academic-3', title: 'Review notes', description: 'Go over today\'s class notes', category: 'academic', icon: '📝', color: '#3B82F6', defaultFrequency: { type: 'custom', days: [1, 2, 3, 4, 5] } },
    ]
  },
  {
    id: 'mindfulness',
    name: 'Mindfulness',
    icon: '🧘',
    color: '#8B5CF6',
    gradient: ['#8B5CF6', '#7C3AED'],
    templates: [
      { id: 'mindfulness-1', title: 'Meditate 5 minutes', description: 'A short guided or silent meditation', category: 'mindfulness', icon: '🧘', color: '#8B5CF6', defaultFrequency: { type: 'daily' } },
      { id: 'mindfulness-2', title: 'Deep breathing exercise', description: '3 rounds of deep breathing', category: 'mindfulness', icon: '🌬️', color: '#8B5CF6', defaultFrequency: { type: 'daily' } },
      { id: 'mindfulness-3', title: 'Gratitude moment', description: 'Write down 3 things you\'re grateful for', category: 'mindfulness', icon: '🙏', color: '#8B5CF6', defaultFrequency: { type: 'daily' } },
    ]
  },
  {
    id: 'self-care',
    name: 'Self-Care',
    icon: '🌱',
    color: '#10B981',
    gradient: ['#10B981', '#059669'],
    templates: [
      { id: 'self-care-1', title: 'Drink 8 glasses of water', description: 'Stay hydrated throughout the day', category: 'self-care', icon: '💧', color: '#10B981', defaultFrequency: { type: 'daily' } },
      { id: 'self-care-2', title: 'Sleep by 11pm', description: 'Get to bed at a reasonable hour', category: 'self-care', icon: '😴', color: '#10B981', defaultFrequency: { type: 'daily' } },
      { id: 'self-care-3', title: 'No phone for 1 hour', description: 'Take a break from screens', category: 'self-care', icon: '📵', color: '#10B981', defaultFrequency: { type: 'daily' } },
    ]
  }
];

export const CUSTOM_CATEGORY = {
  id: 'custom',
  name: 'Custom',
  icon: '✏️',
  color: '#6B7280',
  gradient: ['#6B7280', '#4B5563'],
};

export const ANIMAL_NUDGE_MESSAGES = [
  { emoji: '🐻', message: "Hey bear-y important person! Your goals miss you today" },
  { emoji: '🐱', message: "Meow! Just a gentle paw-tap to check in on your goals" },
  { emoji: '🐶', message: "Your goals are waiting like a puppy at the door!" },
  { emoji: '🦊', message: "A little fox told me you have some goals to crush today" },
  { emoji: '🐼', message: "Panda-ring to your success... come check off your goals!" },
  { emoji: '🐰', message: "Hoppy reminder! Your goals are waiting for you" },
  { emoji: '🦉', message: "Owl be honest... your goals need some love today" },
];
```

- [ ] **Step 2: Commit**

```bash
git add src/config/goalTemplates.ts
git commit -m "feat(goals): add goal template categories and nudge messages config"
```

---

## Task 7: Frontend — Goals API Service

**Files:**
- Create: `src/services/goalsService.ts`

- [ ] **Step 1: Create goals API service**

```typescript
// src/services/goalsService.ts
import apiService from './apiService';

export interface GoalFrequency {
  type: 'daily' | 'weekly' | 'custom';
  days?: number[];
}

export interface Goal {
  _id: string;
  user: string;
  title: string;
  description: string;
  category: 'social' | 'fitness' | 'academic' | 'mindfulness' | 'self-care' | 'custom';
  frequency: GoalFrequency;
  reminderTime: string;
  status: 'active' | 'paused' | 'archived';
  currentStreak: number;
  longestStreak: number;
  icon: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoalCheckIn {
  _id: string;
  user: string;
  goal: string;
  date: string;
  note: string;
  gemsAwarded: number;
  xpAwarded: number;
}

export interface TodayGoal extends Goal {
  completedToday: boolean;
  checkIn: GoalCheckIn | null;
}

export interface GoalAnalytics {
  totalGoals: number;
  activeGoals: number;
  categoryBreakdown: Record<string, number>;
  bestStreak: number;
  totalCheckIns: number;
  last30Days: GoalCheckIn[];
}

export interface CheckInResult {
  checkIn: GoalCheckIn;
  streak: { currentStreak: number; longestStreak: number };
  allCompleted: boolean;
  gemsAwarded: number;
  xpAwarded: number;
}

class GoalsService {
  async getGoals(): Promise<Goal[]> {
    const response = await apiService.get('/goals');
    return response.data.data;
  }

  async createGoal(data: {
    title: string;
    description?: string;
    category: string;
    frequency: GoalFrequency;
    reminderTime?: string;
    icon?: string;
    color?: string;
  }): Promise<Goal> {
    const response = await apiService.post('/goals', data);
    return response.data.data;
  }

  async getTodayGoals(): Promise<TodayGoal[]> {
    const response = await apiService.get('/goals/today');
    return response.data.data;
  }

  async getGoalDetail(goalId: string): Promise<Goal & { checkIns: GoalCheckIn[] }> {
    const response = await apiService.get(`/goals/${goalId}`);
    return response.data.data;
  }

  async updateGoal(goalId: string, updates: Partial<Goal>): Promise<Goal> {
    const response = await apiService.put(`/goals/${goalId}`, updates);
    return response.data.data;
  }

  async checkIn(goalId: string, note?: string): Promise<CheckInResult> {
    const response = await apiService.post(`/goals/${goalId}/checkin`, { note });
    return response.data.data;
  }

  async uncheckIn(goalId: string): Promise<void> {
    await apiService.delete(`/goals/${goalId}/checkin`);
  }

  async getAnalytics(): Promise<GoalAnalytics> {
    const response = await apiService.get('/goals/analytics');
    return response.data.data;
  }
}

export const goalsService = new GoalsService();
```

- [ ] **Step 2: Commit**

```bash
git add src/services/goalsService.ts
git commit -m "feat(goals): add goals API service"
```

---

## Task 8: Frontend — Goals Context

**Files:**
- Create: `src/contexts/GoalsContext.tsx`

- [ ] **Step 1: Create GoalsContext provider**

```typescript
// src/contexts/GoalsContext.tsx
import React, { createContext, useContext, useState, useCallback } from 'react';
import { goalsService, Goal, TodayGoal, GoalFrequency, CheckInResult, GoalAnalytics } from '../services/goalsService';

interface GoalsContextType {
  goals: Goal[];
  todayGoals: TodayGoal[];
  loading: boolean;
  error: string | null;
  refreshGoals: () => Promise<void>;
  refreshTodayGoals: () => Promise<void>;
  createGoal: (data: {
    title: string;
    description?: string;
    category: string;
    frequency: GoalFrequency;
    reminderTime?: string;
    icon?: string;
    color?: string;
  }) => Promise<Goal>;
  updateGoal: (goalId: string, updates: Partial<Goal>) => Promise<Goal>;
  checkIn: (goalId: string, note?: string) => Promise<CheckInResult>;
  uncheckIn: (goalId: string) => Promise<void>;
  getAnalytics: () => Promise<GoalAnalytics>;
  todayProgress: { completed: number; total: number };
}

const GoalsContext = createContext<GoalsContextType | undefined>(undefined);

export const GoalsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [todayGoals, setTodayGoals] = useState<TodayGoal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshGoals = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await goalsService.getGoals();
      setGoals(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTodayGoals = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await goalsService.getTodayGoals();
      setTodayGoals(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load today goals');
    } finally {
      setLoading(false);
    }
  }, []);

  const createGoal = useCallback(async (data: Parameters<GoalsContextType['createGoal']>[0]) => {
    const goal = await goalsService.createGoal(data);
    setGoals(prev => [goal, ...prev]);
    return goal;
  }, []);

  const updateGoal = useCallback(async (goalId: string, updates: Partial<Goal>) => {
    const goal = await goalsService.updateGoal(goalId, updates);
    setGoals(prev => prev.map(g => g._id === goalId ? goal : g));
    return goal;
  }, []);

  const checkIn = useCallback(async (goalId: string, note?: string) => {
    const result = await goalsService.checkIn(goalId, note);
    setTodayGoals(prev => prev.map(g =>
      g._id === goalId ? { ...g, completedToday: true, checkIn: result.checkIn } : g
    ));
    return result;
  }, []);

  const uncheckIn = useCallback(async (goalId: string) => {
    await goalsService.uncheckIn(goalId);
    setTodayGoals(prev => prev.map(g =>
      g._id === goalId ? { ...g, completedToday: false, checkIn: null } : g
    ));
  }, []);

  const getAnalytics = useCallback(async () => {
    return goalsService.getAnalytics();
  }, []);

  const todayProgress = {
    completed: todayGoals.filter(g => g.completedToday).length,
    total: todayGoals.length
  };

  return (
    <GoalsContext.Provider value={{
      goals, todayGoals, loading, error,
      refreshGoals, refreshTodayGoals,
      createGoal, updateGoal, checkIn, uncheckIn,
      getAnalytics, todayProgress
    }}>
      {children}
    </GoalsContext.Provider>
  );
};

export const useGoals = () => {
  const context = useContext(GoalsContext);
  if (!context) {
    throw new Error('useGoals must be used within a GoalsProvider');
  }
  return context;
};
```

- [ ] **Step 2: Wrap GoalsProvider in the app**

Find where other providers are wrapped (likely `App.tsx` or a providers file) and add `<GoalsProvider>` alongside the existing `<RewardsProvider>`.

- [ ] **Step 3: Commit**

```bash
git add src/contexts/GoalsContext.tsx
git commit -m "feat(goals): add GoalsContext provider"
```

---

## Task 9: Frontend — Navigation Setup

**Files:**
- Create: `src/navigation/GoalsStackNavigator.tsx`
- Modify: `src/types/navigation.ts:64-73,72`
- Modify: `src/navigation/MainNavigator.tsx:112-136,194-198`

- [ ] **Step 1: Add GoalsStackParamList to navigation types**

In `src/types/navigation.ts`, add after RewardsStackParamList (line 81):

```typescript
export type GoalsStackParamList = {
  GoalsHome: undefined;
  GoalSetup: { templateId?: string };
  GoalDetail: { goalId: string };
  GoalAnalytics: undefined;
};
```

In `MainTabParamList` (line 64-73), replace `MLTest: undefined;` with `Goals: undefined;`:

```typescript
export type MainTabParamList = {
  Dashboard: undefined;
  RAGChat: undefined;
  Journal: undefined;
  Mindfulness: undefined;
  Profile: undefined;
  ActivityTracking: undefined;
  Rewards: undefined;
  Goals: undefined;
};
```

- [ ] **Step 2: Create GoalsStackNavigator**

```typescript
// src/navigation/GoalsStackNavigator.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GoalsStackParamList } from '../types/navigation';

import GoalsHomeScreen from '../screens/main/goals/GoalsHomeScreen';
import GoalSetupScreen from '../screens/main/goals/GoalSetupScreen';
import GoalDetailScreen from '../screens/main/goals/GoalDetailScreen';
import GoalAnalyticsScreen from '../screens/main/goals/GoalAnalyticsScreen';

const Stack = createNativeStackNavigator<GoalsStackParamList>();

const GoalsStackNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="GoalsHome" component={GoalsHomeScreen} />
      <Stack.Screen name="GoalSetup" component={GoalSetupScreen} />
      <Stack.Screen name="GoalDetail" component={GoalDetailScreen} />
      <Stack.Screen name="GoalAnalytics" component={GoalAnalyticsScreen} />
    </Stack.Navigator>
  );
};

export default GoalsStackNavigator;
```

- [ ] **Step 3: Update MainNavigator**

In `src/navigation/MainNavigator.tsx`:

Add import at top:
```typescript
import GoalsStackNavigator from './GoalsStackNavigator';
```

In the icon switch statement (lines 112-136), replace the `MLTest` case:
```typescript
case 'Goals':
  iconName = focused ? 'flag' : 'flag-outline';
  break;
```

Replace the MLTest Tab.Screen (lines 194-198):
```typescript
<Tab.Screen
  name="Goals"
  component={GoalsStackNavigator}
  options={{ tabBarLabel: 'Goals' }}
/>
```

- [ ] **Step 4: Commit**

```bash
git add src/types/navigation.ts src/navigation/GoalsStackNavigator.tsx src/navigation/MainNavigator.tsx
git commit -m "feat(goals): add Goals tab navigation replacing MLTest"
```

---

## Task 10: Frontend — GoalsHomeScreen

**Files:**
- Create: `src/screens/main/goals/GoalsHomeScreen.tsx`
- Create: `src/components/goals/GoalCard.tsx`

- [ ] **Step 1: Create GoalCard component**

```typescript
// src/components/goals/GoalCard.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { TodayGoal } from '../../services/goalsService';

interface GoalCardProps {
  goal: TodayGoal;
  onCheckIn: (goalId: string) => void;
  onUncheck: (goalId: string) => void;
  onPress: (goalId: string) => void;
}

const GoalCard: React.FC<GoalCardProps> = ({ goal, onCheckIn, onUncheck, onPress }) => {
  const { theme } = useTheme();
  const isDark = theme.isDark;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderLeftColor: goal.color || theme.colors.primary[500],
        }
      ]}
      onPress={() => onPress(goal._id)}
      activeOpacity={0.7}
    >
      <TouchableOpacity
        style={[
          styles.checkButton,
          goal.completedToday && styles.checkButtonCompleted,
          goal.completedToday && { backgroundColor: goal.color || theme.colors.primary[500] }
        ]}
        onPress={() => goal.completedToday ? onUncheck(goal._id) : onCheckIn(goal._id)}
      >
        {goal.completedToday && <Icon name="checkmark" size={16} color="#FFF" />}
      </TouchableOpacity>

      <View style={styles.content}>
        <Text style={[
          styles.title,
          { color: isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary },
          goal.completedToday && styles.titleCompleted
        ]}>
          {goal.icon} {goal.title}
        </Text>
        {goal.currentStreak > 0 && (
          <Text style={[styles.streak, { color: goal.color || theme.colors.primary[500] }]}>
            🔥 {goal.currentStreak} day streak
          </Text>
        )}
      </View>

      <Icon
        name="chevron-forward"
        size={20}
        color={isDark ? theme.colors.dark.text.tertiary : theme.colors.light.text.tertiary}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  checkButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkButtonCompleted: {
    borderWidth: 0,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  streak: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
});

export default GoalCard;
```

- [ ] **Step 2: Create GoalsHomeScreen**

```typescript
// src/screens/main/goals/GoalsHomeScreen.tsx
import React, { useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import GoalCard from '../../../components/goals/GoalCard';

const GoalsHomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const {
    todayGoals, loading, error,
    refreshTodayGoals, checkIn, uncheckIn, todayProgress
  } = useGoals();

  useFocusEffect(
    useCallback(() => {
      refreshTodayGoals();
    }, [refreshTodayGoals])
  );

  const handleCheckIn = async (goalId: string) => {
    try {
      await checkIn(goalId);
    } catch (err) {
      console.error('Check-in failed:', err);
    }
  };

  const handleUncheck = async (goalId: string) => {
    try {
      await uncheckIn(goalId);
    } catch (err) {
      console.error('Uncheck failed:', err);
    }
  };

  const todoGoals = todayGoals.filter(g => !g.completedToday);
  const doneGoals = todayGoals.filter(g => g.completedToday);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;

  return (
    <SafeScreen>
      <ScrollView
        style={[styles.container, { backgroundColor: bgColor }]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refreshTodayGoals} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>My Goals</Text>
            <Text style={[styles.headerSubtitle, { color: textSecondary }]}>
              {todayProgress.completed}/{todayProgress.total} completed today
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => navigation.navigate('GoalAnalytics')}
            >
              <Icon name="stats-chart-outline" size={24} color={textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.addButton, { backgroundColor: theme.colors.primary[500] }]}
              onPress={() => navigation.navigate('GoalSetup')}
            >
              <Icon name="add" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Progress Bar */}
        {todayGoals.length > 0 && (
          <View style={styles.progressContainer}>
            <View style={[styles.progressBar, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]}>
              <View style={[
                styles.progressFill,
                {
                  backgroundColor: theme.colors.primary[500],
                  width: `${todayProgress.total > 0 ? (todayProgress.completed / todayProgress.total) * 100 : 0}%`
                }
              ]} />
            </View>
          </View>
        )}

        {/* Empty State */}
        {!loading && todayGoals.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48 }}>🎯</Text>
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>Set your first goal</Text>
            <Text style={[styles.emptySubtitle, { color: textSecondary }]}>
              Small daily actions build the person you want to become
            </Text>
            <TouchableOpacity
              style={[styles.emptyButton, { backgroundColor: theme.colors.primary[500] }]}
              onPress={() => navigation.navigate('GoalSetup')}
            >
              <Text style={styles.emptyButtonText}>Get Started</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* To Do Section */}
        {todoGoals.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: textSecondary }]}>TO DO</Text>
            {todoGoals.map(goal => (
              <GoalCard
                key={goal._id}
                goal={goal}
                onCheckIn={handleCheckIn}
                onUncheck={handleUncheck}
                onPress={(id) => navigation.navigate('GoalDetail', { goalId: id })}
              />
            ))}
          </View>
        )}

        {/* Completed Section */}
        {doneGoals.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: textSecondary }]}>COMPLETED</Text>
            {doneGoals.map(goal => (
              <GoalCard
                key={goal._id}
                goal={goal}
                onCheckIn={handleCheckIn}
                onUncheck={handleUncheck}
                onPress={(id) => navigation.navigate('GoalDetail', { goalId: id })}
              />
            ))}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '700' },
  headerSubtitle: { fontSize: 14, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { padding: 8 },
  addButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  progressContainer: { marginBottom: 20 },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 20, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { fontSize: 14, textAlign: 'center', marginTop: 8, paddingHorizontal: 40 },
  emptyButton: { marginTop: 24, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
  emptyButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});

export default GoalsHomeScreen;
```

- [ ] **Step 3: Commit**

```bash
git add src/components/goals/GoalCard.tsx src/screens/main/goals/GoalsHomeScreen.tsx
git commit -m "feat(goals): add GoalsHomeScreen with today's checklist"
```

---

## Task 11: Frontend — GoalSetupScreen

**Files:**
- Create: `src/screens/main/goals/GoalSetupScreen.tsx`
- Create: `src/components/goals/GoalTemplateCard.tsx`

- [ ] **Step 1: Create GoalTemplateCard**

```typescript
// src/components/goals/GoalTemplateCard.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

interface GoalTemplateCardProps {
  name: string;
  icon: string;
  gradient: string[];
  onPress: () => void;
}

const GoalTemplateCard: React.FC<GoalTemplateCardProps> = ({ name, icon, gradient, onPress }) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={styles.wrapper}>
      <LinearGradient colors={gradient} style={styles.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={styles.name}>{name}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrapper: { width: '48%', marginBottom: 12 },
  card: { borderRadius: 16, padding: 20, alignItems: 'center', justifyContent: 'center', height: 120 },
  icon: { fontSize: 36, marginBottom: 8 },
  name: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});

export default GoalTemplateCard;
```

- [ ] **Step 2: Create GoalSetupScreen**

```typescript
// src/screens/main/goals/GoalSetupScreen.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import GoalTemplateCard from '../../../components/goals/GoalTemplateCard';
import { GOAL_CATEGORIES, CUSTOM_CATEGORY, GoalTemplate } from '../../../config/goalTemplates';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FREQUENCY_OPTIONS = ['daily', 'weekly', 'custom'] as const;

const GoalSetupScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { createGoal } = useGoals();

  const [step, setStep] = useState<'gallery' | 'form'>('gallery');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('custom');
  const [frequencyType, setFrequencyType] = useState<'daily' | 'weekly' | 'custom'>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [icon, setIcon] = useState('');
  const [color, setColor] = useState('');
  const [saving, setSaving] = useState(false);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  const selectTemplate = (template: GoalTemplate) => {
    setTitle(template.title);
    setDescription(template.description);
    setCategory(template.category);
    setFrequencyType(template.defaultFrequency.type);
    setSelectedDays(template.defaultFrequency.days || []);
    setIcon(template.icon);
    setColor(template.color);
    setStep('form');
  };

  const selectCustom = () => {
    setTitle('');
    setDescription('');
    setCategory('custom');
    setFrequencyType('daily');
    setSelectedDays([]);
    setIcon('🎯');
    setColor(CUSTOM_CATEGORY.color);
    setStep('form');
  };

  const toggleDay = (day: number) => {
    setSelectedDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a goal title.');
      return;
    }
    if (frequencyType === 'custom' && selectedDays.length === 0) {
      Alert.alert('Select days', 'Please select at least one day for your custom schedule.');
      return;
    }

    setSaving(true);
    try {
      await createGoal({
        title: title.trim(),
        description: description.trim(),
        category,
        frequency: {
          type: frequencyType,
          ...(frequencyType === 'custom' ? { days: selectedDays } : {})
        },
        icon,
        color
      });
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create goal');
    } finally {
      setSaving(false);
    }
  };

  // Gallery view
  if (step === 'gallery') {
    return (
      <SafeScreen>
        <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Icon name="arrow-back" size={24} color={textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>Choose a Goal</Text>
            <View style={{ width: 24 }} />
          </View>

          <Text style={[styles.subtitle, { color: textSecondary }]}>
            Pick a category or create your own
          </Text>

          <View style={styles.grid}>
            {GOAL_CATEGORIES.map(cat => (
              <GoalTemplateCard
                key={cat.id}
                name={cat.name}
                icon={cat.icon}
                gradient={cat.gradient}
                onPress={() => setSelectedCategory(cat.id)}
              />
            ))}
            <GoalTemplateCard
              name={CUSTOM_CATEGORY.name}
              icon={CUSTOM_CATEGORY.icon}
              gradient={CUSTOM_CATEGORY.gradient}
              onPress={selectCustom}
            />
          </View>

          {/* Category templates expand */}
          {selectedCategory && (
            <View style={styles.templateList}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>
                {GOAL_CATEGORIES.find(c => c.id === selectedCategory)?.name} Goals
              </Text>
              {GOAL_CATEGORIES.find(c => c.id === selectedCategory)?.templates.map(t => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.templateRow, { backgroundColor: surfaceColor }]}
                  onPress={() => selectTemplate(t)}
                >
                  <Text style={{ fontSize: 24, marginRight: 12 }}>{t.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.templateTitle, { color: textPrimary }]}>{t.title}</Text>
                    <Text style={[styles.templateDesc, { color: textSecondary }]}>{t.description}</Text>
                  </View>
                  <Icon name="chevron-forward" size={20} color={textSecondary} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      </SafeScreen>
    );
  }

  // Form view
  return (
    <SafeScreen>
      <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep('gallery')}>
            <Icon name="arrow-back" size={24} color={textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textPrimary }]}>Set Up Goal</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Title */}
        <Text style={[styles.label, { color: textSecondary }]}>Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: surfaceColor, color: textPrimary }]}
          value={title}
          onChangeText={setTitle}
          placeholder="What do you want to do?"
          placeholderTextColor={textSecondary}
          maxLength={100}
        />

        {/* Description */}
        <Text style={[styles.label, { color: textSecondary }]}>Description (optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea, { backgroundColor: surfaceColor, color: textPrimary }]}
          value={description}
          onChangeText={setDescription}
          placeholder="Why is this important to you?"
          placeholderTextColor={textSecondary}
          multiline
          maxLength={500}
        />

        {/* Frequency */}
        <Text style={[styles.label, { color: textSecondary }]}>How often?</Text>
        <View style={styles.frequencyRow}>
          {FREQUENCY_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.frequencyChip,
                { backgroundColor: surfaceColor },
                frequencyType === opt && { backgroundColor: theme.colors.primary[500] }
              ]}
              onPress={() => setFrequencyType(opt)}
            >
              <Text style={[
                styles.frequencyText,
                { color: textPrimary },
                frequencyType === opt && { color: '#FFF' }
              ]}>
                {opt.charAt(0).toUpperCase() + opt.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom days */}
        {frequencyType === 'custom' && (
          <View style={styles.daysRow}>
            {DAYS.map((day, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.dayChip,
                  { backgroundColor: surfaceColor },
                  selectedDays.includes(i) && { backgroundColor: theme.colors.primary[500] }
                ]}
                onPress={() => toggleDay(i)}
              >
                <Text style={[
                  styles.dayText,
                  { color: textPrimary },
                  selectedDays.includes(i) && { color: '#FFF' }
                ]}>
                  {day}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Save button */}
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: theme.colors.primary[500] }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'Creating...' : 'Create Goal'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 14, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  templateList: { marginTop: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12 },
  templateRow: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 8 },
  templateTitle: { fontSize: 16, fontWeight: '500' },
  templateDesc: { fontSize: 13, marginTop: 2 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 16 },
  input: { borderRadius: 12, padding: 14, fontSize: 16 },
  textArea: { height: 80, textAlignVertical: 'top' },
  frequencyRow: { flexDirection: 'row', gap: 8 },
  frequencyChip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  frequencyText: { fontSize: 14, fontWeight: '600' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  dayChip: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 12, fontWeight: '600' },
  saveButton: { marginTop: 32, paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  saveButtonText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});

export default GoalSetupScreen;
```

- [ ] **Step 3: Commit**

```bash
git add src/components/goals/GoalTemplateCard.tsx src/screens/main/goals/GoalSetupScreen.tsx
git commit -m "feat(goals): add GoalSetupScreen with template gallery and form"
```

---

## Task 12: Frontend — GoalDetailScreen

**Files:**
- Create: `src/screens/main/goals/GoalDetailScreen.tsx`

- [ ] **Step 1: Create GoalDetailScreen**

```typescript
// src/screens/main/goals/GoalDetailScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import { goalsService, Goal, GoalCheckIn } from '../../../services/goalsService';

const GoalDetailScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { goalId } = route.params;
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { updateGoal } = useGoals();

  const [goal, setGoal] = useState<(Goal & { checkIns: GoalCheckIn[] }) | null>(null);
  const [loading, setLoading] = useState(true);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  useEffect(() => {
    loadGoal();
  }, [goalId]);

  const loadGoal = async () => {
    try {
      setLoading(true);
      const data = await goalsService.getGoalDetail(goalId);
      setGoal(data);
    } catch (err) {
      console.error('Failed to load goal:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (status: 'active' | 'paused' | 'archived') => {
    const labels = { active: 'Resume', paused: 'Pause', archived: 'Archive' };
    Alert.alert(
      `${labels[status]} Goal?`,
      status === 'archived'
        ? 'This will permanently hide the goal. You can\'t undo this.'
        : status === 'paused'
          ? 'Your streak will be frozen while paused.'
          : 'Your goal will be active again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: labels[status],
          style: status === 'archived' ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await updateGoal(goalId, { status });
              navigation.goBack();
            } catch (err) {
              Alert.alert('Error', 'Failed to update goal');
            }
          }
        }
      ]
    );
  };

  if (loading || !goal) {
    return (
      <SafeScreen>
        <View style={[styles.container, { backgroundColor: bgColor, justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={{ color: textSecondary }}>Loading...</Text>
        </View>
      </SafeScreen>
    );
  }

  const completedDates = new Set(goal.checkIns.map(c => new Date(c.date).toDateString()));
  const totalGems = goal.checkIns.reduce((sum, c) => sum + (c.gemsAwarded || 0), 0);
  const totalXP = goal.checkIns.reduce((sum, c) => sum + (c.xpAwarded || 0), 0);

  return (
    <SafeScreen>
      <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color={textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textPrimary }]}>Goal Detail</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Goal Info */}
        <View style={[styles.card, { backgroundColor: surfaceColor }]}>
          <Text style={{ fontSize: 36, textAlign: 'center' }}>{goal.icon}</Text>
          <Text style={[styles.goalTitle, { color: textPrimary }]}>{goal.title}</Text>
          {goal.description ? (
            <Text style={[styles.goalDesc, { color: textSecondary }]}>{goal.description}</Text>
          ) : null}
          <View style={[styles.statusBadge, {
            backgroundColor: goal.status === 'active' ? '#10B98120' : goal.status === 'paused' ? '#F59E0B20' : '#6B728020'
          }]}>
            <Text style={{
              color: goal.status === 'active' ? '#10B981' : goal.status === 'paused' ? '#F59E0B' : '#6B7280',
              fontWeight: '600', fontSize: 12
            }}>
              {goal.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>🔥 {goal.currentStreak}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Current Streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>⭐ {goal.longestStreak}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Best Streak</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>💎 {totalGems}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Gems Earned</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>✨ {totalXP}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>XP Earned</Text>
          </View>
        </View>

        {/* Recent Check-ins */}
        <View style={[styles.card, { backgroundColor: surfaceColor }]}>
          <Text style={[styles.cardTitle, { color: textPrimary }]}>Recent Activity</Text>
          <Text style={[styles.cardSubtitle, { color: textSecondary }]}>
            {goal.checkIns.length} check-ins total
          </Text>
          {goal.checkIns.slice(0, 7).map((ci, i) => (
            <View key={ci._id} style={styles.checkInRow}>
              <Text style={{ color: '#10B981', fontSize: 16 }}>✓</Text>
              <Text style={[styles.checkInDate, { color: textPrimary }]}>
                {new Date(ci.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </Text>
              <Text style={[styles.checkInReward, { color: textSecondary }]}>
                +{ci.gemsAwarded}💎 +{ci.xpAwarded}✨
              </Text>
            </View>
          ))}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {goal.status === 'active' && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#F59E0B20' }]}
              onPress={() => handleStatusChange('paused')}
            >
              <Icon name="pause-circle-outline" size={20} color="#F59E0B" />
              <Text style={[styles.actionText, { color: '#F59E0B' }]}>Pause Goal</Text>
            </TouchableOpacity>
          )}
          {goal.status === 'paused' && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#10B98120' }]}
              onPress={() => handleStatusChange('active')}
            >
              <Icon name="play-circle-outline" size={20} color="#10B981" />
              <Text style={[styles.actionText, { color: '#10B981' }]}>Resume Goal</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: '#EF444420' }]}
            onPress={() => handleStatusChange('archived')}
          >
            <Icon name="archive-outline" size={20} color="#EF4444" />
            <Text style={[styles.actionText, { color: '#EF4444' }]}>Archive Goal</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  card: { borderRadius: 16, padding: 20, marginBottom: 16 },
  goalTitle: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  goalDesc: { fontSize: 14, textAlign: 'center', marginTop: 4 },
  statusBadge: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginTop: 12 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  statCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 4 },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  cardSubtitle: { fontSize: 13, marginTop: 2, marginBottom: 12 },
  checkInRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 8 },
  checkInDate: { flex: 1, fontSize: 14 },
  checkInReward: { fontSize: 12 },
  actions: { gap: 8, marginTop: 8 },
  actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 12, gap: 8 },
  actionText: { fontSize: 15, fontWeight: '600' },
});

export default GoalDetailScreen;
```

- [ ] **Step 2: Commit**

```bash
git add src/screens/main/goals/GoalDetailScreen.tsx
git commit -m "feat(goals): add GoalDetailScreen with stats and actions"
```

---

## Task 13: Frontend — GoalAnalyticsScreen

**Files:**
- Create: `src/screens/main/goals/GoalAnalyticsScreen.tsx`

- [ ] **Step 1: Create GoalAnalyticsScreen**

```typescript
// src/screens/main/goals/GoalAnalyticsScreen.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import { GoalAnalytics } from '../../../services/goalsService';

const CATEGORY_LABELS: Record<string, string> = {
  social: '🤝 Social',
  fitness: '💪 Fitness',
  academic: '📚 Academic',
  mindfulness: '🧘 Mindfulness',
  'self-care': '🌱 Self-Care',
  custom: '✏️ Custom',
};

const GoalAnalyticsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { getAnalytics } = useGoals();
  const [analytics, setAnalytics] = useState<GoalAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      const data = await getAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !analytics) {
    return (
      <SafeScreen>
        <View style={[styles.container, { backgroundColor: bgColor, justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={{ color: textSecondary }}>Loading analytics...</Text>
        </View>
      </SafeScreen>
    );
  }

  if (analytics.totalCheckIns === 0) {
    return (
      <SafeScreen>
        <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Icon name="arrow-back" size={24} color={textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>Analytics</Text>
            <View style={{ width: 24 }} />
          </View>
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48 }}>📊</Text>
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>No data yet</Text>
            <Text style={[styles.emptySubtitle, { color: textSecondary }]}>
              Complete some goals to see your stats here
            </Text>
          </View>
        </ScrollView>
      </SafeScreen>
    );
  }

  return (
    <SafeScreen>
      <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color={textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textPrimary }]}>Analytics</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Overview stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: theme.colors.primary[500] }]}>{analytics.activeGoals}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Active Goals</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: '#F59E0B' }]}>🔥 {analytics.bestStreak}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Best Streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: '#10B981' }]}>{analytics.totalCheckIns}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Check-ins (30d)</Text>
          </View>
        </View>

        {/* Category breakdown */}
        <View style={[styles.card, { backgroundColor: surfaceColor }]}>
          <Text style={[styles.cardTitle, { color: textPrimary }]}>Goals by Category</Text>
          {Object.entries(analytics.categoryBreakdown).map(([cat, count]) => (
            <View key={cat} style={styles.categoryRow}>
              <Text style={[styles.categoryLabel, { color: textPrimary }]}>
                {CATEGORY_LABELS[cat] || cat}
              </Text>
              <View style={styles.categoryBarContainer}>
                <View style={[styles.categoryBar, {
                  backgroundColor: theme.colors.primary[500],
                  width: `${(count / analytics.activeGoals) * 100}%`
                }]} />
              </View>
              <Text style={[styles.categoryCount, { color: textSecondary }]}>{count}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { fontSize: 11, marginTop: 4, textAlign: 'center' },
  card: { borderRadius: 16, padding: 20, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 16 },
  categoryRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  categoryLabel: { width: 120, fontSize: 14 },
  categoryBarContainer: { flex: 1, height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, marginHorizontal: 8, overflow: 'hidden' },
  categoryBar: { height: '100%', borderRadius: 4 },
  categoryCount: { width: 24, textAlign: 'right', fontSize: 14, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 20, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { fontSize: 14, textAlign: 'center', marginTop: 8 },
});

export default GoalAnalyticsScreen;
```

- [ ] **Step 2: Commit**

```bash
git add src/screens/main/goals/GoalAnalyticsScreen.tsx
git commit -m "feat(goals): add GoalAnalyticsScreen with category breakdown"
```

---

## Task 14: Frontend — Dashboard Goals Widget

**Files:**
- Create: `src/components/goals/DashboardGoalsWidget.tsx`
- Modify: `src/screens/main/DashboardScreen.tsx`

- [ ] **Step 1: Create DashboardGoalsWidget**

```typescript
// src/components/goals/DashboardGoalsWidget.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { useGoals } from '../../contexts/GoalsContext';

const DashboardGoalsWidget: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { todayGoals, todayProgress } = useGoals();

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  // No goals — show CTA
  if (todayGoals.length === 0) {
    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: surfaceColor }]}
        onPress={() => navigation.navigate('Goals', { screen: 'GoalSetup' })}
      >
        <Text style={{ fontSize: 28 }}>🎯</Text>
        <View style={styles.content}>
          <Text style={[styles.title, { color: textPrimary }]}>Set your first micro-goal</Text>
          <Text style={[styles.subtitle, { color: textSecondary }]}>Small actions, big changes</Text>
        </View>
        <Icon name="chevron-forward" size={20} color={textSecondary} />
      </TouchableOpacity>
    );
  }

  const pct = todayProgress.total > 0
    ? Math.round((todayProgress.completed / todayProgress.total) * 100)
    : 0;

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: surfaceColor }]}
      onPress={() => navigation.navigate('Goals', { screen: 'GoalsHome' })}
    >
      <Text style={{ fontSize: 28 }}>🎯</Text>
      <View style={styles.content}>
        <Text style={[styles.title, { color: textPrimary }]}>
          {todayProgress.completed}/{todayProgress.total} goals done
        </Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, {
            backgroundColor: theme.colors.primary[500],
            width: `${pct}%`
          }]} />
        </View>
      </View>
      <Icon name="chevron-forward" size={20} color={textSecondary} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 12 },
  content: { flex: 1, marginLeft: 12 },
  title: { fontSize: 15, fontWeight: '600' },
  subtitle: { fontSize: 13, marginTop: 2 },
  progressBar: { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, marginTop: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
});

export default DashboardGoalsWidget;
```

- [ ] **Step 2: Add widget to DashboardScreen**

In `src/screens/main/DashboardScreen.tsx`:

Add import:
```typescript
import DashboardGoalsWidget from '../../components/goals/DashboardGoalsWidget';
```

Add the `<DashboardGoalsWidget />` component after the existing quick-action cards section in the ScrollView.

- [ ] **Step 3: Commit**

```bash
git add src/components/goals/DashboardGoalsWidget.tsx src/screens/main/DashboardScreen.tsx
git commit -m "feat(goals): add dashboard goals widget"
```

---

## Task 15: Frontend — Notification Service (Stub)

**Files:**
- Create: `src/services/GoalNotificationService.ts`

Note: This is a stub that logs to console. Full notification support requires installing `notifee` and native linking, which is a separate setup task.

- [ ] **Step 1: Create notification service stub**

```typescript
// src/services/GoalNotificationService.ts
import { ANIMAL_NUDGE_MESSAGES } from '../config/goalTemplates';

// Stub notification service
// TODO: Replace console.log calls with actual notifee calls after installing:
//   npm install @notifee/react-native
//   cd ios && pod install

class GoalNotificationService {
  async scheduleReminders(goalCount: number, reminderTime: string = '08:00') {
    console.log(`[GoalNotifications] Would schedule morning reminder at ${reminderTime} for ${goalCount} goals`);
    // TODO: Use notifee to schedule local notification
  }

  async scheduleEveningNudge(incompleteCount: number) {
    if (incompleteCount === 0) return;
    console.log(`[GoalNotifications] Would schedule evening nudge for ${incompleteCount} incomplete goals`);
    // TODO: Use notifee to schedule evening notification
  }

  async sendInactivityNudge() {
    const nudge = ANIMAL_NUDGE_MESSAGES[Math.floor(Math.random() * ANIMAL_NUDGE_MESSAGES.length)];
    console.log(`[GoalNotifications] Would send nudge: ${nudge.emoji} ${nudge.message}`);
    // TODO: Use notifee to trigger notification with nudge.emoji + nudge.message
  }

  async cancelAll() {
    console.log('[GoalNotifications] Would cancel all scheduled notifications');
    // TODO: Use notifee to cancel all
  }
}

export const goalNotificationService = new GoalNotificationService();
```

- [ ] **Step 2: Commit**

```bash
git add src/services/GoalNotificationService.ts
git commit -m "feat(goals): add notification service stub (notifee integration pending)"
```

---

## Task 16: Integration — Wire GoalsProvider & Verify

**Files:**
- Modify: App provider tree (wherever RewardsProvider is wrapped)

- [ ] **Step 1: Find and update provider tree**

Search for where `<RewardsProvider>` is rendered. Add `<GoalsProvider>` adjacent to it:

```typescript
import { GoalsProvider } from './contexts/GoalsContext';
```

Wrap alongside existing providers:
```typescript
<GoalsProvider>
  {/* existing children */}
</GoalsProvider>
```

- [ ] **Step 2: Verify the app compiles**

```bash
cd /Users/priyanshu/Desktop/RA/Projects/MentalHealth_App && npx react-native start --reset-cache
```

Open the app in simulator and verify:
- Goals tab appears (with flag icon) where MLTest was
- GoalsHomeScreen shows empty state with "Set your first goal"
- Tapping "Get Started" navigates to GoalSetupScreen with template gallery
- Dashboard shows the "Set your first micro-goal" widget

- [ ] **Step 3: Commit**

```bash
git add src/contexts/GoalsContext.tsx src/App.tsx
git commit -m "feat(goals): wire GoalsProvider and complete initial integration"
```

---

## Task 17: End-to-End Verification

- [ ] **Step 1: Test goal creation flow**

1. Open Goals tab → tap "+" or "Get Started"
2. Select a template category (e.g., Fitness)
3. Tap "Walk 10 minutes" template
4. Verify form is pre-filled
5. Tap "Create Goal"
6. Verify redirected to GoalsHomeScreen with goal in "TO DO" list

- [ ] **Step 2: Test check-in flow**

1. On GoalsHomeScreen, tap the check circle on a goal
2. Verify it moves to "COMPLETED" section
3. Verify streak badge appears/updates
4. Verify gems/XP awarded (check rewards profile)

- [ ] **Step 3: Test goal detail + lifecycle**

1. Tap a goal card → GoalDetailScreen
2. Verify stats (streak, gems, XP)
3. Tap "Pause Goal" → confirm → verify it disappears from GoalsHome
4. Verify "Archive Goal" works similarly

- [ ] **Step 4: Test dashboard widget**

1. Navigate to Dashboard
2. Verify "Today's Goals" widget shows correct count
3. Tap widget → navigates to GoalsHome

- [ ] **Step 5: Commit if any fixes needed**

```bash
git add src/ backend/src/
git commit -m "fix(goals): address integration issues from e2e testing"
```
