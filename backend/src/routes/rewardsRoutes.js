import express from 'express';
import {
  getRewardProfile,
  awardActivityReward,
  getAchievements,
  markAchievementsViewed,
  getLeaderboard,
  getUserRanks,
  getQuests,
  claimQuestReward,
  getTransactions,
  getActivityHistory,
  updatePrivacySettings,
  getTodayCompletedActivities
} from '../controllers/rewardsController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// All routes are protected (require authentication)
router.use(protect);

// Profile & Overview
router.get('/profile', getRewardProfile);
router.get('/transactions', getTransactions);
router.get('/activity-history', getActivityHistory);
router.get('/today-completed', getTodayCompletedActivities);
router.put('/privacy', updatePrivacySettings);

// Reward Awarding (Internal - called by other controllers)
router.post('/award', awardActivityReward);

// Achievements
router.get('/achievements', getAchievements);
router.post('/achievements/viewed', markAchievementsViewed);

// Leaderboards
router.get('/leaderboard/:type/:period', getLeaderboard);
router.get('/ranks', getUserRanks);

// Quests
router.get('/quests', getQuests);
router.post('/quests/:questId/claim', claimQuestReward);

export default router;
