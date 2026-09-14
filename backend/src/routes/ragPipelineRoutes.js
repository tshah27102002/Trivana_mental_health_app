import express from 'express';
import { protect } from '../middleware/auth.js';
import RAGPipelineService from '../services/ragPipeline/RAGPipelineService.js';
import WellnessContextService from '../services/wellnessContextService.js';

const router = express.Router();
router.use(protect);

/**
 * POST /api/rag/index/day/:day
 * Build/update RAG docs for a single day.
 */
router.post('/index/day/:day', async (req, res) => {
  try {
    const userId = req.user.id;
    const { day } = req.params;
    const svc = new RAGPipelineService();
    const result = await svc.upsertDocsForDay(userId, day);
    res.status(200).json({ success: true, result });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to index day' });
  }
});

/**
 * POST /api/rag/index/backfill?days=30
 * Build/update RAG docs for the last N days.
 */
router.post('/index/backfill', async (req, res) => {
  try {
    const userId = req.user.id;
    const days = Math.max(1, Math.min(180, parseInt(String(req.query.days || '30'), 10)));
    const svc = new RAGPipelineService();
    const result = await svc.backfillDocs(userId, { days });
    res.status(200).json({ success: true, result });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to backfill index' });
  }
});

/**
 * GET /api/rag/search?q=...&docTypes=daily_features,forecast&startDay=YYYYMMDD&endDay=YYYYMMDD
 * Retrieval endpoint (text-search fallback).
 */
router.get('/search', async (req, res) => {
  try {
    const userId = req.user.id;
    const q = String(req.query.q || '');
    const docTypes = req.query.docTypes
      ? String(req.query.docTypes).split(',').map(s => s.trim()).filter(Boolean)
      : undefined;
    const startDay = req.query.startDay ? String(req.query.startDay) : undefined;
    const endDay = req.query.endDay ? String(req.query.endDay) : undefined;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : undefined;

    const svc = new RAGPipelineService();
    const results = await svc.search(userId, q, { docTypes, startDay, endDay, limit });
    res.status(200).json({ success: true, count: results.length, data: results });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Search failed' });
  }
});

/**
 * POST /api/rag/wellness-context/generate?windowDays=7
 * Generates + stores a bounded WellnessContext summary for the authenticated user.
 */
router.post('/wellness-context/generate', async (req, res) => {
  try {
    const userId = req.user.id;
    const windowDays = req.query.windowDays ? parseInt(String(req.query.windowDays), 10) : 7;
    const svc = new WellnessContextService();
    const result = await svc.generateAndStore(userId, { windowDays });
    if (!result) {
      return res.status(404).json({ success: false, message: 'No ML data available' });
    }
    return res.status(200).json({ success: true, data: result.context });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Failed to generate wellness context' });
  }
});

/**
 * GET /api/rag/wellness-context/latest
 * Returns the latest stored WellnessContext for the authenticated user.
 */
router.get('/wellness-context/latest', async (req, res) => {
  try {
    const userId = req.user.id;
    const svc = new WellnessContextService();
    const latest = await svc.getLatest(userId);
    if (!latest) return res.status(404).json({ success: false, message: 'No wellness context found' });
    return res.status(200).json({ success: true, data: latest.context });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Failed to fetch wellness context' });
  }
});

export default router;

