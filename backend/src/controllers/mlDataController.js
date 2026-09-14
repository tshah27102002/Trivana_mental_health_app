import MLFeatureData from '../models/MLFeatureData.js';
import mongoose from 'mongoose';
import { body, param, validationResult } from 'express-validator';
import { normalizeIncomingMLFeatures } from '../utils/normalizeMlFeatures.js';

function normalizeIncomingFeaturePayload(payload, { source } = {}) {
  return normalizeIncomingMLFeatures(payload, { source });
}

/**
 * Submit ML features for a day
 * @route POST /api/ml-data/submit
 *
 * Why upsert:
 * - Mobile uploads are retried (offline, background limits, flaky networks).
 * - Using (user, day) as a unique semantic key makes uploads idempotent and safe to re-send.
 * - It also allows the client to "improve" a day's feature row later (better collection quality).
 */
export const submitMLFeatures = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    // Auth middleware (`protect`) populates req.user. We never trust the client to send user ids.
    const userId = req.user.id;
    // Normalize the payload so the backend can accept slightly different client shapes
    // (e.g. `day` vs `date`, platform flags, or older field names).
    const featureData = normalizeIncomingFeaturePayload(req.body || {}, { source: 'single' });

    if (!featureData.day) {
      return res.status(400).json({ success: false, message: 'Missing required field: day/date' });
    }
    if (typeof featureData.is_ios !== 'number') {
      return res.status(400).json({ success: false, message: 'Missing required field: is_ios/platform' });
    }

    // findOneAndUpdate with { upsert: true } ensures a single doc per user per day.
    const doc = await MLFeatureData.findOneAndUpdate(
      { user: userId, day: featureData.day },
      { $set: { user: userId, ...featureData } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'ML features upserted successfully',
      data: doc
    });

  } catch (error) {
    console.error('Error submitting ML features:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while submitting ML features',
      error: error.message
    });
  }
};

/**
 * Batch submit ML features
 * @route POST /api/ml-data/submit-batch
 *
 * Why bulkWrite (unordered):
 * - Batch uploads are an efficiency optimization (fewer HTTP requests).
 * - `ordered: false` ensures one bad day doesn't prevent other days from being stored.
 * - We still validate minimum required fields per item so we can report partial failures.
 */
export const submitBatchMLFeatures = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    // Always bind writes to the authenticated user.
    const userId = req.user.id;
    const { features } = req.body; // Array of feature objects

    if (!Array.isArray(features) || features.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Features must be a non-empty array'
      });
    }

    const ops = [];
    const results = { upserted: 0, failed: 0, errors: [] };

    for (const item of features) {
      // Normalize each item independently so one odd payload doesn't break the entire batch.
      const normalized = normalizeIncomingFeaturePayload(item || {}, { source: 'batch' });

      if (!normalized.day) {
        results.failed++;
        results.errors.push({ day: item?.day || item?.date || 'unknown', error: 'Missing required field: day/date' });
        continue;
      }
      if (typeof normalized.is_ios !== 'number') {
        results.failed++;
        results.errors.push({ day: normalized.day, error: 'Missing required field: is_ios/platform' });
        continue;
      }

      ops.push({
        updateOne: {
          filter: { user: userId, day: normalized.day },
          update: { $set: { user: userId, ...normalized } },
          upsert: true
        }
      });
    }

    if (ops.length > 0) {
      // `ordered: false` means MongoDB will continue even if one operation fails.
      // This matches how mobile batch sync behaves: partial success is better than "all or nothing".
      const bulk = await MLFeatureData.bulkWrite(ops, { ordered: false });
      results.upserted = (bulk.upsertedCount || 0) + (bulk.modifiedCount || 0) + (bulk.matchedCount || 0);
    }

    res.status(200).json({
      success: true,
      message: `Processed ${features.length} feature sets`,
      results
    });

  } catch (error) {
    console.error('Error submitting batch ML features:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while submitting batch ML features',
      error: error.message
    });
  }
};

/**
 * Get user's ML feature history
 * @route GET /api/ml-data/history
 */
export const getMLFeatureHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { days = 30, startDate, endDate } = req.query;

    const query = startDate && endDate
      ? { user: userId, day: { $gte: startDate, $lte: endDate } }
      : { user: userId };

    const features = await MLFeatureData.find(query)
      .sort({ day: -1 })
      .limit(parseInt(days))
      .lean();

    res.status(200).json({
      success: true,
      count: features.length,
      data: features
    });

  } catch (error) {
    console.error('Error getting ML feature history:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving ML features',
      error: error.message
    });
  }
};

/**
 * Get ML features for a specific day
 * @route GET /api/ml-data/day/:day
 */
export const getMLFeaturesForDay = async (req, res) => {
  try {
    const userId = req.user.id;
    const { day } = req.params;

    const features = await MLFeatureData.findOne({
      user: userId,
      day
    }).lean();

    if (!features) {
      return res.status(404).json({
        success: false,
        message: `No ML features found for day ${day}`
      });
    }

    res.status(200).json({
      success: true,
      data: features
    });

  } catch (error) {
    console.error('Error getting ML features for day:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving ML features',
      error: error.message
    });
  }
};

/**
 * Export user's ML data to CSV
 * @route GET /api/ml-data/export/csv
 */
export const exportUserDataCSV = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    const query = startDate && endDate
      ? { user: userId, day: { $gte: startDate, $lte: endDate } }
      : { user: userId };

    const features = await MLFeatureData.find(query)
      .sort({ day: 1 })
      .select('-_id -user -createdAt -updatedAt -__v')
      .lean();

    if (features.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No data available for export'
      });
    }

    // Generate CSV
    const featureKeys = Object.keys(features[0]).filter(k =>
      !['missing_features', 'phq4_prediction', 'collection_quality'].includes(k)
    );

    let csv = featureKeys.join(',') + '\n';

    for (const row of features) {
      const values = featureKeys.map(key => row[key] || 0);
      csv += values.join(',') + '\n';
    }

    // Set headers for CSV download
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=ml-features-${userId}-${Date.now()}.csv`);

    res.status(200).send(csv);

  } catch (error) {
    console.error('Error exporting ML data:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while exporting ML data',
      error: error.message
    });
  }
};

/**
 * Get user statistics
 * @route GET /api/ml-data/statistics
 */
export const getMLDataStatistics = async (req, res) => {
  try {
    const userId = req.user.id;

    const stats = await MLFeatureData.aggregate([
      { $match: { user: mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          totalDays: { $sum: 1 },
          avgActivityMinutes: {
            $avg: {
              $add: ['$act_on_bike_ep_0', '$act_on_foot_ep_0', '$act_running_ep_0', '$act_walking_ep_0']
            }
          },
          avgSleepDuration: { $avg: '$sleep_duration' },
          avgScreenTime: { $avg: '$unlock_duration_ep_0' },
          avgCallDuration: {
            $avg: { $add: ['$call_in_duration_ep_0', '$call_out_duration_ep_0'] }
          },
          avgQuality: { $avg: '$collection_quality' }
        }
      }
    ]);

    if (stats.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No data available for statistics'
      });
    }

    res.status(200).json({
      success: true,
      statistics: stats[0]
    });

  } catch (error) {
    console.error('Error getting ML data statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while calculating statistics',
      error: error.message
    });
  }
};

/**
 * Delete ML data for a specific day
 * @route DELETE /api/ml-data/day/:day
 */
export const deleteMLDataForDay = async (req, res) => {
  try {
    const userId = req.user.id;
    const { day } = req.params;

    const result = await MLFeatureData.findOneAndDelete({
      user: userId,
      day
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: `No ML data found for day ${day}`
      });
    }

    res.status(200).json({
      success: true,
      message: `ML data deleted for day ${day}`
    });

  } catch (error) {
    console.error('Error deleting ML data:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting ML data',
      error: error.message
    });
  }
};

/**
 * Get ML features for a date range (mobile route compatibility)
 * @route GET /api/ml-data/features/range?startDate=YYYYMMDD&endDate=YYYYMMDD
 */
export const getMLFeaturesRange = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'startDate and endDate are required'
      });
    }

    const features = await MLFeatureData.find({
      user: userId,
      day: { $gte: String(startDate), $lte: String(endDate) }
    })
      .sort({ day: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: features.length,
      data: features
    });
  } catch (error) {
    console.error('Error getting ML features range:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving ML features range',
      error: error.message
    });
  }
};

/**
 * Get user's ML predictions/insights (mobile route compatibility)
 * @route GET /api/ml-data/predictions?date=YYYYMMDD
 */
export const getMLPredictions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { date } = req.query;

    const query = { user: userId };
    if (date) query.day = String(date);

    const rows = await MLFeatureData.find(query)
      .select('day phq4_prediction collection_quality')
      .sort({ day: -1 })
      .limit(date ? 1 : 30)
      .lean();

    res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Error getting ML predictions:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving ML predictions',
      error: error.message
    });
  }
};

/**
 * ML data API health check (mobile route compatibility)
 * @route GET /api/ml-data/health
 */
export const mlDataHealth = async (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'ML data API is healthy',
    timestamp: new Date().toISOString()
  });
};

// Validation middleware
export const validateSubmitMLFeatures = [
  body('day')
    .optional()
    .isString()
    .matches(/^\d{8}$/)
    .withMessage('Day must be in YYYYMMDD format'),
  body('date')
    .optional()
    .isString()
    .matches(/^\d{8}$/)
    .withMessage('Date must be in YYYYMMDD format'),
  body().custom(value => {
    // Require at least one of {day, date}
    if (!value?.day && !value?.date) {
      throw new Error('Either day or date is required');
    }
    return true;
  }),
  body('is_ios')
    .optional()
    .isInt({ min: 0, max: 1 })
    .withMessage('is_ios must be 0 or 1'),
  body('platform')
    .optional()
    .isIn(['ios', 'android'])
    .withMessage('platform must be ios or android'),
  body('collection_quality').optional().isFloat({ min: 0, max: 1 }),
  // Activity features
  body('act_on_bike_ep_0').optional().isNumeric(),
  body('act_on_foot_ep_0').optional().isNumeric(),
  body('act_running_ep_0').optional().isNumeric(),
  body('act_still_ep_0').optional().isNumeric(),
  body('act_walking_ep_0').optional().isNumeric(),
  // Other features are optional and will use default values
];

export const validateBatchSubmit = [
  body('features').isArray({ min: 1 }).withMessage('Features must be a non-empty array'),
  body('features.*').custom(f => {
    const day = f?.day || f?.date;
    if (!day || typeof day !== 'string' || !/^\d{8}$/.test(day)) {
      throw new Error('Each feature must include day or date in YYYYMMDD format');
    }
    return true;
  }),
];

export const validateDayParam = [
  param('day').isString().matches(/^\d{8}$/).withMessage('Day must be in YYYYMMDD format'),
];
