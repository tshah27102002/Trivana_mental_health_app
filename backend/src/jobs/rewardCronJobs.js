import cron from 'node-cron';
import StreakService from '../services/streakService.js';
import LeaderboardService from '../services/leaderboardService.js';
import QuestService from '../services/questService.js';
import Transaction from '../models/Transaction.js';

/**
 * Reward System Cron Jobs
 * Automated tasks for maintaining the reward system
 */

/**
 * Update leaderboards every 15 minutes
 * Keeps rankings fresh without overloading the server
 */
export const updateLeaderboardsJob = cron.schedule('*/15 * * * *', async () => {
  try {
    console.log('⏰ [CRON] Starting leaderboard update...');

    const result = await LeaderboardService.updateStaleLeaderboards();

    console.log(
      `✅ [CRON] Leaderboard update complete: ${result.updated}/${result.totalStale} updated`
    );
  } catch (error) {
    console.error('❌ [CRON] Leaderboard update failed:', error);
  }
}, {
  scheduled: false // Don't start automatically, will be started manually
});

/**
 * Reset daily quests at midnight
 * Generates 3 new random quests each day
 */
export const resetDailyQuestsJob = cron.schedule('0 0 * * *', async () => {
  try {
    console.log('⏰ [CRON] Starting daily quest reset...');

    // Generate new daily quests
    const newQuests = await QuestService.generateDailyQuests();

    console.log(`✅ [CRON] Generated ${newQuests.length} daily quests`);

    // Cleanup expired quests
    const cleanup = await QuestService.cleanupExpiredQuests();

    console.log(`🗑️  [CRON] Cleaned up ${cleanup.cleanedCount} expired quests`);
  } catch (error) {
    console.error('❌ [CRON] Daily quest reset failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC' // Use UTC to avoid timezone issues
});

/**
 * Reset weekly quests every Monday at midnight
 * Generates 4 new weekly quests
 */
export const resetWeeklyQuestsJob = cron.schedule('0 0 * * 1', async () => {
  try {
    console.log('⏰ [CRON] Starting weekly quest reset...');

    const newQuests = await QuestService.generateWeeklyQuests();

    console.log(`✅ [CRON] Generated ${newQuests.length} weekly quests`);
  } catch (error) {
    console.error('❌ [CRON] Weekly quest reset failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Check and reset broken streaks at 1 AM daily
 * Users who haven't logged in for 2+ days lose their streak
 */
export const checkStreaksJob = cron.schedule('0 1 * * *', async () => {
  try {
    console.log('⏰ [CRON] Starting streak check...');

    const result = await StreakService.resetBrokenStreaks();

    console.log(
      `✅ [CRON] Streak check complete: ${result.brokensStreaks} streaks broken, ${result.totalActive} active streaks`
    );
  } catch (error) {
    console.error('❌ [CRON] Streak check failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Reset daily leaderboards at midnight
 * Archives old data and starts fresh
 */
export const resetDailyLeaderboardJob = cron.schedule('0 0 * * *', async () => {
  try {
    console.log('⏰ [CRON] Resetting daily leaderboards...');

    const result = await LeaderboardService.resetPeriodLeaderboards('daily');

    console.log(`✅ [CRON] Reset ${result.deletedCount} daily leaderboards`);
  } catch (error) {
    console.error('❌ [CRON] Daily leaderboard reset failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Reset weekly leaderboards every Monday at midnight
 */
export const resetWeeklyLeaderboardJob = cron.schedule('0 0 * * 1', async () => {
  try {
    console.log('⏰ [CRON] Resetting weekly leaderboards...');

    const result = await LeaderboardService.resetPeriodLeaderboards('weekly');

    console.log(`✅ [CRON] Reset ${result.deletedCount} weekly leaderboards`);
  } catch (error) {
    console.error('❌ [CRON] Weekly leaderboard reset failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Reset monthly leaderboards on the 1st of each month at midnight
 */
export const resetMonthlyLeaderboardJob = cron.schedule('0 0 1 * *', async () => {
  try {
    console.log('⏰ [CRON] Resetting monthly leaderboards...');

    const result = await LeaderboardService.resetPeriodLeaderboards('monthly');

    console.log(`✅ [CRON] Reset ${result.deletedCount} monthly leaderboards`);
  } catch (error) {
    console.error('❌ [CRON] Monthly leaderboard reset failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Cleanup old transactions (keep last 6 months)
 * Runs on the 1st of each month at 2 AM
 */
export const cleanupOldTransactionsJob = cron.schedule('0 2 1 * *', async () => {
  try {
    console.log('⏰ [CRON] Starting transaction cleanup...');

    const result = await Transaction.cleanupOldTransactions();

    console.log(`✅ [CRON] Cleaned up ${result.deletedCount} old transactions`);
  } catch (error) {
    console.error('❌ [CRON] Transaction cleanup failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Get streak statistics (for monitoring)
 * Runs every day at 3 AM
 */
export const streakStatisticsJob = cron.schedule('0 3 * * *', async () => {
  try {
    console.log('⏰ [CRON] Generating streak statistics...');

    const stats = await StreakService.getStreakStatistics();

    console.log('📊 [CRON] Streak Statistics:');
    console.log(`   - Total Active Streaks: ${stats.totalActiveStreaks}`);
    console.log(`   - Average Streak: ${stats.averageStreak.toFixed(2)} days`);
    console.log(`   - Longest Active Streak: ${stats.longestActiveStreak} days`);
    console.log(`   - 7+ Day Streaks: ${stats.streaksOver7Days}`);
    console.log(`   - 30+ Day Streaks: ${stats.streaksOver30Days}`);
    console.log(`   - 100+ Day Streaks: ${stats.streaksOver100Days}`);
    console.log(`   - 365+ Day Streaks: ${stats.streaksOver365Days}`);
  } catch (error) {
    console.error('❌ [CRON] Streak statistics failed:', error);
  }
}, {
  scheduled: false,
  timezone: 'UTC'
});

/**
 * Initialize leaderboards (run once on server start)
 * Creates default global leaderboards if they don't exist
 */
export const initializeLeaderboards = async () => {
  try {
    console.log('🚀 [INIT] Initializing leaderboards...');

    const result = await LeaderboardService.initializeLeaderboards();

    console.log(`✅ [INIT] ${result.message}`);
  } catch (error) {
    console.error('❌ [INIT] Leaderboard initialization failed:', error);
  }
};

/**
 * Initialize quests (run once on server start)
 * Generates initial daily and weekly quests if none exist
 */
export const initializeQuests = async () => {
  try {
    console.log('🚀 [INIT] Initializing quests...');

    // Generate daily quests if none exist
    const dailyQuests = await QuestService.generateDailyQuests();
    console.log(`✅ [INIT] Generated ${dailyQuests.length} daily quests`);

    // Generate weekly quests if none exist
    const weeklyQuests = await QuestService.generateWeeklyQuests();
    console.log(`✅ [INIT] Generated ${weeklyQuests.length} weekly quests`);
  } catch (error) {
    console.error('❌ [INIT] Quest initialization failed:', error);
  }
};

/**
 * Start all cron jobs
 */
export const startAllCronJobs = () => {
  console.log('🚀 Starting all reward system cron jobs...\n');

  // Start jobs
  updateLeaderboardsJob.start();
  console.log('✅ Leaderboard update job started (every 15 minutes)');

  resetDailyQuestsJob.start();
  console.log('✅ Daily quest reset job started (midnight daily)');

  resetWeeklyQuestsJob.start();
  console.log('✅ Weekly quest reset job started (Monday midnight)');

  checkStreaksJob.start();
  console.log('✅ Streak check job started (1 AM daily)');

  resetDailyLeaderboardJob.start();
  console.log('✅ Daily leaderboard reset job started (midnight daily)');

  resetWeeklyLeaderboardJob.start();
  console.log('✅ Weekly leaderboard reset job started (Monday midnight)');

  resetMonthlyLeaderboardJob.start();
  console.log('✅ Monthly leaderboard reset job started (1st of month)');

  cleanupOldTransactionsJob.start();
  console.log('✅ Transaction cleanup job started (1st of month, 2 AM)');

  streakStatisticsJob.start();
  console.log('✅ Streak statistics job started (3 AM daily)');

  console.log('\n🎉 All cron jobs started successfully!\n');
};

/**
 * Stop all cron jobs (for graceful shutdown)
 */
export const stopAllCronJobs = () => {
  console.log('🛑 Stopping all reward system cron jobs...\n');

  updateLeaderboardsJob.stop();
  resetDailyQuestsJob.stop();
  resetWeeklyQuestsJob.stop();
  checkStreaksJob.stop();
  resetDailyLeaderboardJob.stop();
  resetWeeklyLeaderboardJob.stop();
  resetMonthlyLeaderboardJob.stop();
  cleanupOldTransactionsJob.stop();
  streakStatisticsJob.stop();

  console.log('✅ All cron jobs stopped\n');
};

/**
 * Get cron job statuses
 */
export const getCronJobStatuses = () => {
  return {
    updateLeaderboards: updateLeaderboardsJob.getStatus(),
    resetDailyQuests: resetDailyQuestsJob.getStatus(),
    resetWeeklyQuests: resetWeeklyQuestsJob.getStatus(),
    checkStreaks: checkStreaksJob.getStatus(),
    resetDailyLeaderboard: resetDailyLeaderboardJob.getStatus(),
    resetWeeklyLeaderboard: resetWeeklyLeaderboardJob.getStatus(),
    resetMonthlyLeaderboard: resetMonthlyLeaderboardJob.getStatus(),
    cleanupOldTransactions: cleanupOldTransactionsJob.getStatus(),
    streakStatistics: streakStatisticsJob.getStatus()
  };
};

export default {
  updateLeaderboardsJob,
  resetDailyQuestsJob,
  resetWeeklyQuestsJob,
  checkStreaksJob,
  resetDailyLeaderboardJob,
  resetWeeklyLeaderboardJob,
  resetMonthlyLeaderboardJob,
  cleanupOldTransactionsJob,
  streakStatisticsJob,
  initializeLeaderboards,
  initializeQuests,
  startAllCronJobs,
  stopAllCronJobs,
  getCronJobStatuses
};
