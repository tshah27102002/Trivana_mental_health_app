import WellnessContext from '../models/WellnessContext.js';

function normalizeIncomingContext(body) {
  // Accept either:
  // 1) internal storage shape: { startDay, endDay, context, generatedAt }
  // 2) tool-output JSON shape: { dateRange: { startDate, endDate }, ... }
  if (body?.startDay && body?.endDay && body?.context) {
    return {
      startDay: String(body.startDay),
      endDay: String(body.endDay),
      context: body.context,
      generatedAt: body.generatedAt ? new Date(body.generatedAt) : new Date(),
    };
  }

  const startDay = body?.dateRange?.startDate;
  const endDay = body?.dateRange?.endDate;
  if (startDay && endDay) {
    return {
      startDay: String(startDay),
      endDay: String(endDay),
      context: body,
      generatedAt: new Date(),
    };
  }

  return null;
}

/**
 * Get latest stored WellnessContext for current user
 * @route GET /api/ml-data/wellness-context/latest
 */
export const getLatestWellnessContext = async (req, res) => {
  try {
    const userId = req.user.id;

    const latest = await WellnessContext.findOne({ user: userId })
      .sort({ endDay: -1, createdAt: -1 })
      .lean();

    if (!latest) {
      return res.status(404).json({
        success: false,
        message: 'No wellness context available yet'
      });
    }

    res.status(200).json({ success: true, data: latest });
  } catch (error) {
    console.error('Error getting latest wellness context:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while retrieving wellness context',
      error: error.message
    });
  }
};

/**
 * Upsert WellnessContext (pipeline writes here; not used by mobile app)
 * @route PUT /api/ml-data/wellness-context
 */
export const upsertWellnessContext = async (req, res) => {
  try {
    const userId = req.user.id;
    const normalized = normalizeIncomingContext(req.body);
    if (!normalized) {
      return res.status(400).json({
        success: false,
        message: 'Either {startDay,endDay,context} or {dateRange:{startDate,endDate},...} is required'
      });
    }

    const doc = await WellnessContext.findOneAndUpdate(
      { user: userId, endDay: normalized.endDay },
      { $set: { user: userId, ...normalized } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({ success: true, data: doc });
  } catch (error) {
    console.error('Error upserting wellness context:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while writing wellness context',
      error: error.message
    });
  }
};

