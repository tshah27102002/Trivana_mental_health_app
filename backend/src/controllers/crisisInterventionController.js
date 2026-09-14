import CrisisIntervention from '../models/CrisisIntervention.js';
import asyncHandler from '../utils/asyncHandler.js';
import { validationResult } from 'express-validator';
import { randomUUID } from 'crypto';

// @desc    Create crisis intervention
// @route   POST /api/crisis-interventions
// @access  Private
const createCrisisIntervention = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const {
    detectionSource,
    severityLevel,
    crisisType,
    triggers = [],
    riskFactors = [],
    protectiveFactors = [],
    immediateActions = [],
    metadata = {}
  } = req.body;

  const userId = req.user.id;
  const crisisId = randomUUID();

  try {
    const intervention = await CrisisIntervention.create({
      userId,
      crisisId,
      detectionSource,
      severityLevel,
      crisisType,
      triggers,
      riskFactors,
      protectiveFactors,
      immediateActions,
      metadata: {
        deviceInfo: req.headers['user-agent'] || 'unknown',
        systemVersion: '1.0.0',
        ...metadata
      }
    });

    console.log(`🚨 Crisis intervention created: ${severityLevel} ${crisisType} for user ${userId}`);

    res.status(201).json({
      success: true,
      data: {
        intervention: intervention.toJSON()
      },
      message: 'Crisis intervention created successfully'
    });

  } catch (error) {
    console.error('Error creating crisis intervention:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create crisis intervention'
    });
  }
});

// @desc    Update crisis intervention
// @route   PUT /api/crisis-interventions/:crisisId
// @access  Private
const updateCrisisIntervention = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { crisisId } = req.params;
  
  const {
    immediateActions,
    safetyPlan,
    followUp,
    resourcesProvided,
    resolution,
    communications,
    qualityReview
  } = req.body;

  try {
    const updateData = {};
    
    // Only update provided fields
    if (immediateActions) updateData.immediateActions = immediateActions;
    if (safetyPlan) updateData.safetyPlan = safetyPlan;
    if (followUp) updateData.followUp = followUp;
    if (resourcesProvided) updateData.resourcesProvided = resourcesProvided;
    if (resolution) updateData.resolution = resolution;
    if (communications) updateData.$push = { communications: { $each: communications } };
    if (qualityReview) updateData.qualityReview = qualityReview;

    const intervention = await CrisisIntervention.findOneAndUpdate(
      { crisisId, userId },
      updateData,
      { new: true, runValidators: true }
    );

    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Crisis intervention not found'
      });
    }

    res.json({
      success: true,
      data: { intervention: intervention.toJSON() },
      message: 'Crisis intervention updated successfully'
    });

  } catch (error) {
    console.error('Error updating crisis intervention:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update crisis intervention'
    });
  }
});

// @desc    Get crisis interventions
// @route   GET /api/crisis-interventions
// @access  Private
const getCrisisInterventions = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    page = 1,
    limit = 10,
    severityLevel,
    crisisType,
    status,
    dateFrom,
    dateTo,
    sortBy = 'detectionTimestamp',
    sortOrder = 'desc'
  } = req.query;

  try {
    // Build query
    const query = { userId };
    
    if (severityLevel) {
      query.severityLevel = severityLevel;
    }
    
    if (crisisType) {
      query.crisisType = crisisType;
    }
    
    if (status) {
      query['resolution.status'] = status;
    }
    
    if (dateFrom || dateTo) {
      query.detectionTimestamp = {};
      if (dateFrom) query.detectionTimestamp.$gte = new Date(dateFrom);
      if (dateTo) query.detectionTimestamp.$lte = new Date(dateTo);
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query with pagination
    const skip = (page - 1) * parseInt(limit);
    const interventions = await CrisisIntervention.find(query)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .select('-communications -qualityReview') // Exclude sensitive fields
      .lean();

    // Get total count for pagination
    const total = await CrisisIntervention.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        interventions,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalInterventions: total,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
          limit: parseInt(limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching crisis interventions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch crisis interventions'
    });
  }
});

// @desc    Get single crisis intervention
// @route   GET /api/crisis-interventions/:crisisId
// @access  Private
const getCrisisInterventionById = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { crisisId } = req.params;

  try {
    const intervention = await CrisisIntervention.findOne({ crisisId, userId })
      .select('-qualityReview') // Exclude internal review data
      .lean();

    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Crisis intervention not found'
      });
    }

    res.json({
      success: true,
      data: { intervention }
    });

  } catch (error) {
    console.error('Error fetching crisis intervention:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch crisis intervention'
    });
  }
});

// @desc    Update safety plan
// @route   PUT /api/crisis-interventions/:crisisId/safety-plan
// @access  Private
const updateSafetyPlan = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { crisisId } = req.params;
  const safetyPlanData = req.body;

  try {
    const intervention = await CrisisIntervention.findOne({ crisisId, userId });

    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Crisis intervention not found'
      });
    }

    intervention.safetyPlan = {
      ...intervention.safetyPlan,
      ...safetyPlanData,
      lastUpdated: new Date()
    };

    await intervention.save();

    res.json({
      success: true,
      data: { safetyPlan: intervention.safetyPlan },
      message: 'Safety plan updated successfully'
    });

  } catch (error) {
    console.error('Error updating safety plan:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update safety plan'
    });
  }
});

// @desc    Add immediate action
// @route   POST /api/crisis-interventions/:crisisId/actions
// @access  Private
const addImmediateAction = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { crisisId } = req.params;
  const { action, completed = false, effectiveness, notes } = req.body;

  try {
    const intervention = await CrisisIntervention.findOne({ crisisId, userId });

    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Crisis intervention not found'
      });
    }

    intervention.immediateActions.push({
      action,
      completed,
      effectiveness,
      notes,
      timestamp: new Date()
    });

    await intervention.save();

    res.json({
      success: true,
      data: { 
        action: intervention.immediateActions[intervention.immediateActions.length - 1] 
      },
      message: 'Immediate action added successfully'
    });

  } catch (error) {
    console.error('Error adding immediate action:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add immediate action'
    });
  }
});

// @desc    Add resource
// @route   POST /api/crisis-interventions/:crisisId/resources
// @access  Private
const addResource = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { crisisId } = req.params;
  const { type, name, contactInfo, description, urgency } = req.body;

  try {
    const intervention = await CrisisIntervention.findOne({ crisisId, userId });

    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Crisis intervention not found'
      });
    }

    intervention.resourcesProvided.push({
      type,
      name,
      contactInfo,
      description,
      urgency
    });

    await intervention.save();

    res.json({
      success: true,
      data: { 
        resource: intervention.resourcesProvided[intervention.resourcesProvided.length - 1] 
      },
      message: 'Resource added successfully'
    });

  } catch (error) {
    console.error('Error adding resource:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add resource'
    });
  }
});

// @desc    Get crisis analytics
// @route   GET /api/crisis-interventions/analytics
// @access  Private (Admin only - should add admin middleware)
const getCrisisAnalytics = asyncHandler(async (req, res) => {
  const { timeframe = 30 } = req.query;

  try {
    const analytics = await CrisisIntervention.getCrisisAnalytics(timeframe);

    res.json({
      success: true,
      data: {
        analytics,
        timeframe: parseInt(timeframe)
      }
    });

  } catch (error) {
    console.error('Error getting crisis analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get crisis analytics'
    });
  }
});

// @desc    Get user crisis history
// @route   GET /api/crisis-interventions/history
// @access  Private
const getUserCrisisHistory = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { limit = 10 } = req.query;

  try {
    const history = await CrisisIntervention.getUserCrisisHistory(userId, limit);

    res.json({
      success: true,
      data: {
        history,
        totalCount: history.length
      }
    });

  } catch (error) {
    console.error('Error getting user crisis history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get crisis history'
    });
  }
});

// @desc    Update action effectiveness
// @route   PUT /api/crisis-interventions/:crisisId/actions/:actionIndex
// @access  Private
const updateActionEffectiveness = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { crisisId, actionIndex } = req.params;
  const { completed, effectiveness, notes } = req.body;

  try {
    const intervention = await CrisisIntervention.findOne({ crisisId, userId });

    if (!intervention) {
      return res.status(404).json({
        success: false,
        message: 'Crisis intervention not found'
      });
    }

    const index = parseInt(actionIndex);
    if (!intervention.immediateActions[index]) {
      return res.status(404).json({
        success: false,
        message: 'Action not found'
      });
    }

    // Update action
    if (completed !== undefined) intervention.immediateActions[index].completed = completed;
    if (effectiveness !== undefined) intervention.immediateActions[index].effectiveness = effectiveness;
    if (notes !== undefined) intervention.immediateActions[index].notes = notes;

    await intervention.save();

    res.json({
      success: true,
      data: { action: intervention.immediateActions[index] },
      message: 'Action effectiveness updated successfully'
    });

  } catch (error) {
    console.error('Error updating action effectiveness:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update action effectiveness'
    });
  }
});

export {
  createCrisisIntervention,
  updateCrisisIntervention,
  getCrisisInterventions,
  getCrisisInterventionById,
  updateSafetyPlan,
  addImmediateAction,
  addResource,
  getCrisisAnalytics,
  getUserCrisisHistory,
  updateActionEffectiveness
};