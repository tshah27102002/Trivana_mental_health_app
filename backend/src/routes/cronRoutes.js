import express from 'express';
import { QuestService } from '../services/questService.js';
import { StreakService } from '../services/streakService.js';
import { LeaderboardService } from '../services/leaderboardService.js';
import logger from '../config/logger.js';

const router = express.Router();

/**
 * Verify cron requests
 * Vercel sends Authorization header with CRON_SECRET
 * For local testing, you can skip this by setting SKIP_CRON_AUTH=true in .env
 */
const verifyCronRequest = (req, res, next) => {
  // Skip auth in development if SKIP_CRON_AUTH is set
  if (process.env.SKIP_CRON_AUTH === 'true') {
    logger.warn('⚠️  Cron auth skipped (development mode)');
    return next();
  }

  const authHeader = req.headers.authorization;
  const expectedAuth = `Bearer ${process.env.CRON_SECRET}`;

  if (!process.env.CRON_SECRET) {
    logger.error('❌ CRON_SECRET not configured');
    return res.status(500).json({
      success: false,
      error: 'Cron secret not configured'
    });
  }

  if (authHeader !== expectedAuth) {
    logger.warn('⚠️  Unauthorized cron request attempt');
    return res.status(401).json({
      success: false,
      error: 'Unauthorized'
    });
  }

  next();
};

router.use(verifyCronRequest);

/**
 * @desc    Generate daily quests
 * @route   GET /api/cron/daily-quests
 * @schedule 0 0 * * * (Midnight daily)
 */
router.get('/daily-quests', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Starting daily quest generation...');

    const newQuests = await QuestService.generateDailyQuests();

    logger.info(`✅ [CRON] Generated ${newQuests.length} daily quests`);

    // Cleanup expired quests
    const cleanup = await QuestService.cleanupExpiredQuests();
    logger.info(`🗑️  [CRON] Cleaned up ${cleanup.cleanedCount} expired quests`);

    res.json({
      success: true,
      message: `Generated ${newQuests.length} daily quests, cleaned up ${cleanup.cleanedCount} expired quests`,
      data: {
        newQuests: newQuests.length,
        cleanedUp: cleanup.cleanedCount
      }
    });
  } catch (error) {
    logger.error(`❌ [CRON] Daily quest generation failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Generate weekly quests
 * @route   GET /api/cron/weekly-quests
 * @schedule 0 0 * * 1 (Monday midnight)
 */
router.get('/weekly-quests', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Starting weekly quest generation...');

    const newQuests = await QuestService.generateWeeklyQuests();

    logger.info(`✅ [CRON] Generated ${newQuests.length} weekly quests`);

    res.json({
      success: true,
      message: `Generated ${newQuests.length} weekly quests`,
      data: {
        newQuests: newQuests.length
      }
    });
  } catch (error) {
    logger.error(`❌ [CRON] Weekly quest generation failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Update stale leaderboards
 * @route   GET /api/cron/update-leaderboards
 * @schedule 0/15 * * * * (Every 15 minutes)
 */
router.get('/update-leaderboards', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Starting leaderboard update...');

    const result = await LeaderboardService.updateStaleLeaderboards();

    logger.info(`✅ [CRON] Updated ${result.updated}/${result.totalStale} leaderboards`);

    res.json({
      success: true,
      message: `Updated ${result.updated} leaderboards`,
      data: result
    });
  } catch (error) {
    logger.error(`❌ [CRON] Leaderboard update failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Check and reset broken streaks
 * @route   GET /api/cron/check-streaks
 * @schedule 0 1 * * * (1 AM daily)
 */
router.get('/check-streaks', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Starting streak check...');

    const result = await StreakService.resetBrokenStreaks();

    logger.info(`✅ [CRON] Reset ${result.resetCount} broken streaks`);

    res.json({
      success: true,
      message: result.message,
      data: {
        resetCount: result.resetCount
      }
    });
  } catch (error) {
    logger.error(`❌ [CRON] Streak check failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Reset daily leaderboards
 * @route   GET /api/cron/reset-daily-leaderboard
 * @schedule 0 0 * * * (Midnight daily)
 */
router.get('/reset-daily-leaderboard', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Resetting daily leaderboards...');

    const result = await LeaderboardService.resetPeriodLeaderboards('daily');

    logger.info(`✅ [CRON] Reset ${result.deletedCount} daily leaderboards`);

    res.json({
      success: true,
      message: `Reset ${result.deletedCount} daily leaderboards`,
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    logger.error(`❌ [CRON] Daily leaderboard reset failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Reset weekly leaderboards
 * @route   GET /api/cron/reset-weekly-leaderboard
 * @schedule 0 0 * * 1 (Monday midnight)
 */
router.get('/reset-weekly-leaderboard', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Resetting weekly leaderboards...');

    const result = await LeaderboardService.resetPeriodLeaderboards('weekly');

    logger.info(`✅ [CRON] Reset ${result.deletedCount} weekly leaderboards`);

    res.json({
      success: true,
      message: `Reset ${result.deletedCount} weekly leaderboards`,
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    logger.error(`❌ [CRON] Weekly leaderboard reset failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Reset monthly leaderboards
 * @route   GET /api/cron/reset-monthly-leaderboard
 * @schedule 0 0 1 * * (1st of month midnight)
 */
router.get('/reset-monthly-leaderboard', async (req, res) => {
  try {
    logger.info('🔄 [CRON] Resetting monthly leaderboards...');

    const result = await LeaderboardService.resetPeriodLeaderboards('monthly');

    logger.info(`✅ [CRON] Reset ${result.deletedCount} monthly leaderboards`);

    res.json({
      success: true,
      message: `Reset ${result.deletedCount} monthly leaderboards`,
      data: {
        deletedCount: result.deletedCount
      }
    });
  } catch (error) {
    logger.error(`❌ [CRON] Monthly leaderboard reset failed: ${error.message}`);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * @desc    Get cron job status (for monitoring)
 * @route   GET /api/cron/status
 * @access  Public (no auth required for status check)
 */
router.get('/status', (req, res) => {
  res.json({
    success: true,
    message: 'Cron endpoints are active',
    endpoints: {
      dailyQuests: '/api/cron/daily-quests',
      weeklyQuests: '/api/cron/weekly-quests',
      updateLeaderboards: '/api/cron/update-leaderboards',
      checkStreaks: '/api/cron/check-streaks',
      resetDailyLeaderboard: '/api/cron/reset-daily-leaderboard',
      resetWeeklyLeaderboard: '/api/cron/reset-weekly-leaderboard',
      resetMonthlyLeaderboard: '/api/cron/reset-monthly-leaderboard'
    },
    note: 'All endpoints require Authorization header with CRON_SECRET (except /status)'
  });
});

export default router;
