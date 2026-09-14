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

    // Update streak
    const streakData = await updateGoalStreak(goal._id);

    // Award via rewards pipeline
    let gemsEarned = baseGems;
    let xpEarned = baseXP;
    try {
      const { awardActivityReward: awardReward } = await import('../utils/rewardHelpers.js');
      const rewardResult = await awardReward(req.user._id, 'goal', `checkin-${goal._id}-${today.toISOString()}`, {
        customGems: baseGems,
        customXP: baseXP
      });
      if (rewardResult) {
        gemsEarned = rewardResult.gemsEarned || baseGems;
        xpEarned = rewardResult.xpEarned || baseXP;
      }
    } catch (rewardError) {
      console.error('Error awarding goal reward:', rewardError);
    }

    // Store actual multiplied amounts for accurate clawback
    const checkIn = await GoalCheckIn.create({
      user: req.user._id,
      goal: goal._id,
      date: today,
      note: req.body.note || '',
      gemsAwarded: gemsEarned,
      xpAwarded: xpEarned
    });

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
        gemsAwarded: gemsEarned + (allCompleted ? 15 : 0),
        xpAwarded: xpEarned + (allCompleted ? 25 : 0)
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
