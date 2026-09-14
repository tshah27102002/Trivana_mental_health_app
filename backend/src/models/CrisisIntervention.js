import mongoose from 'mongoose';

const crisisInterventionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Crisis identification
  crisisId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Detection details
  detectionSource: {
    type: String,
    required: true,
    enum: ['chat_analysis', 'user_report', 'assessment_score', 'behavioral_pattern', 'manual_flag']
  },
  
  detectionTimestamp: {
    type: Date,
    required: true,
    default: Date.now
  },
  
  // Crisis level and type
  severityLevel: {
    type: String,
    required: true,
    enum: ['low', 'medium', 'high', 'emergency'],
    index: true
  },
  
  crisisType: {
    type: String,
    required: true,
    enum: [
      'suicidal_ideation',
      'self_harm',
      'substance_abuse',
      'eating_disorder',
      'domestic_violence',
      'sexual_assault',
      'panic_attack',
      'psychotic_episode',
      'severe_depression',
      'severe_anxiety',
      'academic_crisis',
      'relationship_crisis',
      'other'
    ]
  },
  
  // Trigger information
  triggers: [{
    type: String,
    source: {
      type: String,
      enum: ['user_message', 'assessment_response', 'behavioral_data', 'reported']
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Risk assessment
  riskFactors: [{
    factor: {
      type: String,
      enum: [
        'previous_attempts',
        'family_history',
        'social_isolation',
        'substance_use',
        'mental_illness',
        'recent_loss',
        'academic_pressure',
        'financial_stress',
        'relationship_problems',
        'bullying',
        'trauma_history'
      ]
    },
    present: {
      type: Boolean,
      default: false
    },
    severity: {
      type: String,
      enum: ['mild', 'moderate', 'severe']
    }
  }],
  
  protectiveFactors: [{
    factor: {
      type: String,
      enum: [
        'social_support',
        'coping_skills',
        'religious_beliefs',
        'future_goals',
        'treatment_engagement',
        'family_support',
        'pet_responsibility',
        'creative_outlets',
        'physical_health',
        'academic_success'
      ]
    },
    strength: {
      type: String,
      enum: ['weak', 'moderate', 'strong']
    }
  }],
  
  // Immediate response
  immediateActions: [{
    action: {
      type: String,
      enum: [
        'safety_planning',
        'emergency_contacts',
        'crisis_hotline',
        'breathing_exercise',
        'grounding_technique',
        'distraction_activity',
        'professional_referral',
        'emergency_services',
        'support_person_contact'
      ]
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    completed: {
      type: Boolean,
      default: false
    },
    effectiveness: {
      type: Number,
      min: 1,
      max: 10
    },
    notes: String
  }],
  
  // Safety planning
  safetyPlan: {
    warningSignsRecognized: [String],
    copingStrategies: [String],
    socialSupports: [{
      name: String,
      relationship: String,
      contactInfo: String,
      available247: {
        type: Boolean,
        default: false
      }
    }],
    professionalContacts: [{
      name: String,
      role: String,
      contactInfo: String,
      emergencyContact: {
        type: Boolean,
        default: false
      }
    }],
    environmentSafety: [{
      area: String,
      safetyMeasures: [String],
      completed: {
        type: Boolean,
        default: false
      }
    }],
    reasonsToLive: [String],
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  
  // Follow-up tracking
  followUp: {
    required: {
      type: Boolean,
      default: true
    },
    schedule: [{
      plannedDate: Date,
      actualDate: Date,
      method: {
        type: String,
        enum: ['phone', 'email', 'in_app', 'in_person']
      },
      completed: {
        type: Boolean,
        default: false
      },
      outcome: String,
      nextAction: String
    }],
    escalationRequired: {
      type: Boolean,
      default: false
    },
    escalationReason: String
  },
  
  // Resource provision
  resourcesProvided: [{
    type: {
      type: String,
      enum: ['hotline', 'website', 'app', 'professional', 'support_group', 'educational']
    },
    name: String,
    contactInfo: String,
    description: String,
    urgency: {
      type: String,
      enum: ['immediate', 'within_24h', 'within_week', 'ongoing']
    },
    accessed: {
      type: Boolean,
      default: false
    },
    helpful: {
      type: Number,
      min: 1,
      max: 10
    }
  }],
  
  // Crisis resolution
  resolution: {
    status: {
      type: String,
      enum: ['ongoing', 'stabilized', 'referred', 'escalated', 'resolved'],
      default: 'ongoing'
    },
    resolvedAt: Date,
    outcome: String,
    lessonsLearned: [String],
    preventionStrategies: [String]
  },
  
  // Communication log
  communications: [{
    timestamp: {
      type: Date,
      default: Date.now
    },
    type: {
      type: String,
      enum: ['user_message', 'system_response', 'professional_contact', 'family_contact']
    },
    content: String,
    responseTime: Number, // in seconds
    urgencyLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'emergency']
    }
  }],
  
  // Quality assurance
  qualityReview: {
    reviewed: {
      type: Boolean,
      default: false
    },
    reviewedBy: String,
    reviewDate: Date,
    appropriateResponse: {
      type: Boolean,
      default: true
    },
    improvementAreas: [String],
    rating: {
      type: Number,
      min: 1,
      max: 10
    }
  },
  
  // Legal and ethical considerations
  consent: {
    informedConsentGiven: {
      type: Boolean,
      default: false
    },
    confidentialityExplained: {
      type: Boolean,
      default: false
    },
    limitsToConfidentiality: {
      type: Boolean,
      default: false
    },
    mandatoryReportingTriggered: {
      type: Boolean,
      default: false
    }
  },
  
  // Metadata
  metadata: {
    sessionId: String, // Reference to associated chat/therapy session
    deviceInfo: String,
    location: String,
    responseTime: Number, // Time from detection to first intervention
    totalDuration: Number, // Total time spent on crisis intervention
    staffInvolved: [String],
    systemVersion: String
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for efficient queries
crisisInterventionSchema.index({ userId: 1, detectionTimestamp: -1 });
crisisInterventionSchema.index({ severityLevel: 1, detectionTimestamp: -1 });
crisisInterventionSchema.index({ crisisType: 1, detectionTimestamp: -1 });
crisisInterventionSchema.index({ 'resolution.status': 1 });
crisisInterventionSchema.index({ 'followUp.required': 1, 'followUp.escalationRequired': 1 });

// Virtual for crisis duration
crisisInterventionSchema.virtual('crisisDuration').get(function() {
  if (this.resolution.resolvedAt && this.detectionTimestamp) {
    return Math.round((this.resolution.resolvedAt - this.detectionTimestamp) / (1000 * 60)); // in minutes
  }
  return null;
});

// Virtual for response time quality
crisisInterventionSchema.virtual('responseQuality').get(function() {
  const responseTime = this.metadata?.responseTime || 0;
  
  // Response time targets based on severity
  const targets = {
    emergency: 60, // 1 minute
    high: 300,     // 5 minutes
    medium: 900,   // 15 minutes
    low: 1800      // 30 minutes
  };
  
  const target = targets[this.severityLevel] || targets.low;
  
  if (responseTime <= target) return 'excellent';
  if (responseTime <= target * 1.5) return 'good';
  if (responseTime <= target * 2) return 'acceptable';
  return 'needs_improvement';
});

// Pre-save middleware
crisisInterventionSchema.pre('save', function(next) {
  // Update metadata response time if not set
  if (!this.metadata.responseTime && this.immediateActions.length > 0) {
    const firstAction = this.immediateActions[0];
    this.metadata.responseTime = Math.round(
      (firstAction.timestamp - this.detectionTimestamp) / 1000
    );
  }
  
  // Calculate total duration if resolved
  if (this.resolution.resolvedAt && !this.metadata.totalDuration) {
    this.metadata.totalDuration = Math.round(
      (this.resolution.resolvedAt - this.detectionTimestamp) / 1000
    );
  }
  
  next();
});

// Static method to get crisis analytics
crisisInterventionSchema.statics.getCrisisAnalytics = async function(timeframe = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - timeframe);
  
  const analytics = await this.aggregate([
    {
      $match: {
        detectionTimestamp: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: null,
        totalCrises: { $sum: 1 },
        bySeverity: {
          $push: {
            severity: '$severityLevel',
            type: '$crisisType'
          }
        },
        avgResponseTime: { $avg: '$metadata.responseTime' },
        avgResolutionTime: { $avg: '$metadata.totalDuration' },
        resolutionRates: {
          $push: '$resolution.status'
        }
      }
    }
  ]);
  
  return analytics[0] || {
    totalCrises: 0,
    bySeverity: [],
    avgResponseTime: 0,
    avgResolutionTime: 0,
    resolutionRates: []
  };
};

// Static method to get user crisis history
crisisInterventionSchema.statics.getUserCrisisHistory = async function(userId, limit = 10) {
  return await this.find({ userId })
    .sort({ detectionTimestamp: -1 })
    .limit(limit)
    .select('-communications -qualityReview');
};

// Static method to identify high-risk users
crisisInterventionSchema.statics.getHighRiskUsers = async function(timeframe = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - timeframe);
  
  return await this.aggregate([
    {
      $match: {
        detectionTimestamp: { $gte: startDate },
        severityLevel: { $in: ['high', 'emergency'] }
      }
    },
    {
      $group: {
        _id: '$userId',
        crisisCount: { $sum: 1 },
        latestCrisis: { $max: '$detectionTimestamp' },
        severityLevels: { $push: '$severityLevel' },
        crisisTypes: { $push: '$crisisType' }
      }
    },
    {
      $match: {
        crisisCount: { $gte: 2 } // Users with 2+ high-severity crises
      }
    },
    {
      $sort: { crisisCount: -1, latestCrisis: -1 }
    }
  ]);
};

export default mongoose.model('CrisisIntervention', crisisInterventionSchema);