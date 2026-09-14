/* eslint-disable no-case-declarations */
import mongoose from 'mongoose';

const achievementSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Achievement name is required'],
    unique: true,
    trim: true,
    maxlength: [100, 'Achievement name cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Achievement description is required'],
    trim: true,
    maxlength: [500, 'Achievement description cannot exceed 500 characters']
  },

  // Categorization
  category: {
    type: String,
    required: [true, 'Achievement category is required'],
    enum: {
      values: ['wellness', 'journaling', 'mindfulness', 'assessment', 'streak', 'special'],
      message: '{VALUE} is not a valid achievement category'
    },
    index: true
  },
  tier: {
    type: String,
    required: [true, 'Achievement tier is required'],
    enum: {
      values: ['bronze', 'silver', 'gold', 'platinum', 'diamond'],
      message: '{VALUE} is not a valid achievement tier'
    },
    index: true
  },

  // Rewards
  gemsReward: {
    type: Number,
    required: [true, 'Gems reward is required'],
    min: [0, 'Gems reward cannot be negative'],
    max: [10000, 'Gems reward cannot exceed 10,000']
  },
  xpReward: {
    type: Number,
    required: [true, 'XP reward is required'],
    min: [0, 'XP reward cannot be negative'],
    max: [50000, 'XP reward cannot exceed 50,000']
  },

  // Visual
  icon: {
    type: String,
    required: [true, 'Achievement icon is required'],
    default: 'trophy'
  },
  color: {
    type: String,
    default: '#6366F1',
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Invalid hex color format']
  },

  // Requirements
  requirement: {
    type: {
      type: String,
      required: true,
      enum: ['count', 'streak', 'milestone', 'timed', 'special']
    },
    activityType: {
      type: String,
      enum: ['journal', 'breathing', 'assessment', 'chat', 'mood', 'any', null]
    },
    target: {
      type: Number,
      min: 1
    },
    timeframe: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'all-time', null]
    },
    condition: {
      type: mongoose.Schema.Types.Mixed // For custom conditions
    }
  },

  // Limited time events
  isLimitedTime: {
    type: Boolean,
    default: false
  },
  startDate: {
    type: Date,
    default: null
  },
  endDate: {
    type: Date,
    default: null
  },

  // Metadata
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  isSecret: {
    type: Boolean,
    default: false
  },
  order: {
    type: Number,
    default: 0
  },

  // Statistics
  totalUnlocks: {
    type: Number,
    default: 0,
    min: 0
  },
  rarity: {
    type: String,
    enum: ['common', 'uncommon', 'rare', 'epic', 'legendary'],
    default: 'common'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
achievementSchema.index({ category: 1, tier: 1 });
achievementSchema.index({ isActive: 1, isLimitedTime: 1 });
achievementSchema.index({ endDate: 1 }); // For limited time events
achievementSchema.index({ 'requirement.type': 1, 'requirement.activityType': 1 });

// Virtual: Unlock percentage (how many users have this)
achievementSchema.virtual('unlockPercentage').get(function() {
  return this.totalUnlocks;
});

// Virtual: Is currently active (for limited time achievements)
achievementSchema.virtual('isCurrentlyActive').get(function() {
  if (!this.isLimitedTime) return this.isActive;

  const now = new Date();
  if (this.startDate && now < this.startDate) return false;
  if (this.endDate && now > this.endDate) return false;

  return this.isActive;
});

// Virtual: Tier color
achievementSchema.virtual('tierColor').get(function() {
  const colors = {
    bronze: '#CD7F32',
    silver: '#C0C0C0',
    gold: '#FFD700',
    platinum: '#E5E4E2',
    diamond: '#B9F2FF'
  };
  return colors[this.tier] || '#6B7280';
});

// Method: Check if achievement requirement is met
achievementSchema.methods.checkRequirement = function(userStats) {
  const req = this.requirement;

  switch (req.type) {
    case 'count':
      if (!req.activityType || !req.target) return false;
      const activityCount = userStats[`${req.activityType}Count`] || 0;
      return activityCount >= req.target;

    case 'streak':
      if (!req.target) return false;
      return userStats.currentStreak >= req.target;

    case 'milestone':
      if (!req.condition || !req.target) return false;
      const metric = userStats[req.condition.metric] || 0;
      return metric >= req.target;

    case 'special':
      // Custom logic handled in achievement service
      return false;

    default:
      return false;
  }
};

// Static method: Get active achievements by category
achievementSchema.statics.getActiveByCategory = async function(category) {
  const query = { isActive: true };
  if (category && category !== 'all') {
    query.category = category;
  }

  return await this.find(query).sort({ order: 1, tier: 1 });
};

// Static method: Get limited time achievements
achievementSchema.statics.getLimitedTimeActive = async function() {
  const now = new Date();
  return await this.find({
    isLimitedTime: true,
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now }
  }).sort({ endDate: 1 });
};

// Static method: Get achievements by tier
achievementSchema.statics.getByTier = async function(tier) {
  return await this.find({
    tier,
    isActive: true
  }).sort({ order: 1 });
};

// Static method: Get rarity distribution
achievementSchema.statics.getRarityDistribution = async function() {
  return await this.aggregate([
    {
      $match: { isActive: true }
    },
    {
      $group: {
        _id: '$rarity',
        count: { $sum: 1 },
        avgUnlocks: { $avg: '$totalUnlocks' }
      }
    },
    {
      $sort: { avgUnlocks: -1 }
    }
  ]);
};

// Pre-save validation
achievementSchema.pre('save', function(next) {
  // Validate limited time dates
  if (this.isLimitedTime) {
    if (!this.startDate || !this.endDate) {
      return next(new Error('Limited time achievements must have start and end dates'));
    }
    if (this.endDate <= this.startDate) {
      return next(new Error('End date must be after start date'));
    }
  }

  // Auto-set rarity based on tier and requirements
  if (this.isNew && !this.rarity) {
    if (this.tier === 'diamond' || this.requirement.target >= 500) {
      this.rarity = 'legendary';
    } else if (this.tier === 'platinum' || this.requirement.target >= 100) {
      this.rarity = 'epic';
    } else if (this.tier === 'gold') {
      this.rarity = 'rare';
    } else if (this.tier === 'silver') {
      this.rarity = 'uncommon';
    } else {
      this.rarity = 'common';
    }
  }

  next();
});

export default mongoose.model('Achievement', achievementSchema);
