import express from 'express';
import { protect } from '../middleware/auth.js';
import VanaWellnessToolService from '../services/vanaWellnessToolService.js';

const router = express.Router();
router.use(protect);

/**
 * POST /api/vana/tools/wellness-context
 * Body: { intent?: string, query?: string, startDay?: string, endDay?: string }
 *
 * Returns:
 * - context: structured WellnessContext JSON (tool output)
 * - citations: small set of supporting docs (for grounding / explainability)
 */
router.post('/wellness-context', async (req, res) => {
  try {
    const userId = req.user.id;
    const { intent, query, startDay, endDay } = req.body || {};
    const svc = new VanaWellnessToolService();
    const result = await svc.getWellnessContext(userId, { intent, query, startDay, endDay });
    if (!result) {
      return res.status(404).json({ success: false, message: 'No wellness context available' });
    }
    return res.status(200).json({ success: true, ...result });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Tool call failed' });
  }
});

export default router;

