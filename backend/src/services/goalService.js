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

// Get ISO week number for a date
function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

// Check if a goal is scheduled for a given date
export function isGoalScheduledForDate(goal, date) {
  const freq = goal.frequency;
  if (freq.type === 'daily') return true;
  if (freq.type === 'weekly') {
    // Weekly goals show every day but only need one check-in per week
    return true;
  }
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

  // Weekly goals: count consecutive weeks with at least one check-in
  if (frequency.type === 'weekly') {
    // Group check-ins by ISO week
    const weekSet = new Set();
    checkIns.forEach(c => {
      const d = new Date(c.date);
      const yearWeek = `${d.getUTCFullYear()}-W${getISOWeek(d)}`;
      weekSet.add(yearWeek);
    });

    let streak = 0;
    let current = new Date(today);
    const currentWeek = `${current.getUTCFullYear()}-W${getISOWeek(current)}`;

    // If current week has no check-in, start from previous week
    if (!weekSet.has(currentWeek)) {
      current.setUTCDate(current.getUTCDate() - 7);
    }

    while (current >= ninetyDaysAgo) {
      const week = `${current.getUTCFullYear()}-W${getISOWeek(current)}`;
      if (weekSet.has(week)) {
        streak++;
        current.setUTCDate(current.getUTCDate() - 7);
      } else {
        break;
      }
    }
    return streak;
  }

  // Daily and custom frequency: count consecutive scheduled days
  let streak = 0;
  let current = new Date(today);

  // If today has no check-in yet, start counting from yesterday
  if (!checkInDates.has(normalizeDate(current).toISOString())) {
    current.setUTCDate(current.getUTCDate() - 1);
  }

  while (current >= ninetyDaysAgo) {
    const isScheduled = frequency.type === 'daily' ||
      (frequency.type === 'custom' && frequency.days.includes(getDayOfWeek(current)));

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
