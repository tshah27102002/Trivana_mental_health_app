import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required'],
    index: true
  },

  // Transaction details
  type: {
    type: String,
    required: [true, 'Transaction type is required'],
    enum: {
      values: ['earn', 'spend', 'refund', 'bonus', 'penalty', 'quest_complete'],
      message: '{VALUE} is not a valid transaction type'
    },
    index: true
  },
  currency: {
    type: String,
    required: [true, 'Currency is required'],
    enum: {
      values: ['gems', 'xp', 'both', 'none'],
      message: '{VALUE} is not a valid currency type'
    }
  },

  // Amounts
  gemsAmount: {
    type: Number,
    default: 0
  },
  xpAmount: {
    type: Number,
    default: 0
  },

  // Context
  reason: {
    type: String,
    required: [true, 'Transaction reason is required'],
    trim: true,
    maxlength: [500, 'Reason cannot exceed 500 characters']
  },
  activityType: {
    type: String,
    enum: ['breathing', 'mindfulness', 'journal', 'assessment', 'chat', 'mood', 'achievement', 'quest', 'purchase', 'bonus', 'other', null],
    index: true
  },
  activityId: {
    type: mongoose.Schema.Types.Mixed, // Can be ObjectId or String (for mood logs)
    refPath: 'activityModel'
  },
  activityModel: {
    type: String,
    enum: ['Activity', 'Journal', 'BreathingExercise', 'StressAssessment', 'ChatSession', 'Achievement', 'Quest', 'MoodLog', null]
  },

  // Multipliers
  streakMultiplier: {
    type: Number,
    default: 1,
    min: 1
  },
  eventMultiplier: {
    type: Number,
    default: 1,
    min: 1
  },
  totalMultiplier: {
    type: Number,
    default: 1,
    min: 1
  },

  // Store purchases (for 'spend' type)
  itemPurchased: {
    type: String,
    trim: true
  },
  itemType: {
    type: String,
    enum: ['theme', 'avatar', 'feature', 'voucher', null]
  },

  // Balances after transaction (for auditing)
  gemsBalance: {
    type: Number,
    min: 0
  },
  xpBalance: {
    type: Number,
    min: 0
  },
  levelAfter: {
    type: Number,
    min: 1
  },

  // Additional metadata
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ activityType: 1, createdAt: -1 });
transactionSchema.index({ type: 1, currency: 1 });
transactionSchema.index({ createdAt: -1 }); // For cleanup jobs

// Virtual: Total reward value (for analytics)
transactionSchema.virtual('totalRewardValue').get(function () {
  return this.gemsAmount + (this.xpAmount * 0.1); // 1 XP = 0.1 gems equivalent
});

// Virtual: Is recent (within last 24 hours)
transactionSchema.virtual('isRecent').get(function () {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return this.createdAt >= oneDayAgo;
});

// Static method: Get user's recent transactions
transactionSchema.statics.getUserRecentTransactions = async function (userId, limit = 50) {
  return await this.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
};

// Static method: Get user's transaction summary
transactionSchema.statics.getUserSummary = async function (userId, startDate, endDate) {
  const match = { user: new mongoose.Types.ObjectId(userId) };

  if (startDate) match.createdAt = { $gte: startDate };
  if (endDate) match.createdAt = { ...match.createdAt, $lte: endDate };

  const summary = await this.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$type',
        totalGems: { $sum: '$gemsAmount' },
        totalXP: { $sum: '$xpAmount' },
        count: { $sum: 1 }
      }
    }
  ]);

  return summary;
};

// Static method: Get top earners by activity type
transactionSchema.statics.getTopEarnersByActivity = async function (activityType, limit = 10) {
  return await this.aggregate([
    {
      $match: {
        activityType,
        type: 'earn'
      }
    },
    {
      $group: {
        _id: '$user',
        totalGems: { $sum: '$gemsAmount' },
        totalXP: { $sum: '$xpAmount' },
        count: { $sum: 1 }
      }
    },
    { $sort: { totalXP: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'userInfo'
      }
    },
    { $unwind: '$userInfo' }
  ]);
};

// Static method: Cleanup old transactions (older than 1 year)
transactionSchema.statics.cleanupOldTransactions = async function () {
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  const result = await this.deleteMany({
    createdAt: { $lt: oneYearAgo }
  });

  return {
    deletedCount: result.deletedCount,
    message: `Deleted ${result.deletedCount} old transactions`
  };
};

// Pre-save: Calculate total multiplier
transactionSchema.pre('save', function (next) {
  if (this.isNew) {
    this.totalMultiplier = this.streakMultiplier * this.eventMultiplier;

    // Apply multipliers to amounts if this is an 'earn' transaction
    if (this.type === 'earn' && this.totalMultiplier > 1) {
      const originalGems = this.gemsAmount / this.totalMultiplier;
      const originalXP = this.xpAmount / this.totalMultiplier;

      this.gemsAmount = Math.floor(originalGems * this.totalMultiplier);
      this.xpAmount = Math.floor(originalXP * this.totalMultiplier);
    }
  }

  next();
});

// Post-save: Log to console for debugging (remove in production)
transactionSchema.post('save', function (doc) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`💰 Transaction logged: ${doc.type} | ${doc.gemsAmount} gems, ${doc.xpAmount} XP | ${doc.reason}`);
  }
});

export default mongoose.model('Transaction', transactionSchema);
