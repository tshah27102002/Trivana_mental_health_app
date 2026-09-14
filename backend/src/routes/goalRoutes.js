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
