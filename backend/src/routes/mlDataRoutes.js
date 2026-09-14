import express from 'express';
import {
  submitMLFeatures,
  submitBatchMLFeatures,
  getMLFeatureHistory,
  getMLFeaturesForDay,
  getMLFeaturesRange,
  exportUserDataCSV,
  getMLDataStatistics,
  getMLPredictions,
  deleteMLDataForDay,
  mlDataHealth,
  validateSubmitMLFeatures,
  validateBatchSubmit,
  validateDayParam
} from '../controllers/mlDataController.js';
import { getLatestWellnessContext, upsertWellnessContext } from '../controllers/wellnessContextController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// All ML data routes require authentication.
// Rationale: ML feature rows are sensitive behavioral/health-adjacent signals, and (user, day) is the natural key.
router.use(protect);

/**
 * Canonical backend routes.
 * These are the stable contracts the mobile app should prefer (see `src/services/mlDataAPI.ts`).
 *
 * We also keep a set of "compatibility routes" below because earlier app builds used `/features/*`.
 * Keeping them avoids breaking older APKs / staged rollouts, and the controller logic is shared.
 */
router.post('/submit', validateSubmitMLFeatures, submitMLFeatures);

router.post('/submit-batch', validateBatchSubmit, submitBatchMLFeatures);

router.get('/history', getMLFeatureHistory);

router.get('/day/:day', validateDayParam, getMLFeaturesForDay);

router.get('/export/csv', exportUserDataCSV);

router.get('/statistics', getMLDataStatistics);

router.delete('/day/:day', validateDayParam, deleteMLDataForDay);

// ---- Mobile app compatibility routes (mlDataAPI.ts) ----
// These routes exist because some older client versions called `/features/*`.
// They are intentionally wired to the SAME controller functions as the canonical routes.
// This means behavior stays consistent no matter which path the client hits.
// POST /api/ml-data/features
router.post('/features', validateSubmitMLFeatures, submitMLFeatures);
// POST /api/ml-data/features/batch { features: [...] }
router.post('/features/batch', validateBatchSubmit, submitBatchMLFeatures);

// GET /api/ml-data/features/:date
router.get('/features/:day', validateDayParam, getMLFeaturesForDay);
// DELETE /api/ml-data/features/:date
router.delete('/features/:day', validateDayParam, deleteMLDataForDay);

// GET /api/ml-data/features/range?startDate=YYYYMMDD&endDate=YYYYMMDD
router.get('/features/range', getMLFeaturesRange);

// GET /api/ml-data/stats
router.get('/stats', getMLDataStatistics);

// GET /api/ml-data/health
router.get('/health', mlDataHealth);

// GET /api/ml-data/predictions?date=YYYYMMDD
router.get('/predictions', getMLPredictions);

// ---- WellnessContext (RAG tool-summary contract) ----
router.get('/wellness-context/latest', getLatestWellnessContext);
router.put('/wellness-context', upsertWellnessContext);

export default router;
