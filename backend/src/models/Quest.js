import mongoose from 'mongoose';

const questSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Quest name is required'],
    trim: true,
    maxlength: [100, 'Quest name cannot exceed 100 characters']
  },
  
  description: {
    type: String,
    required: [true, 'Quest description is required'],
    trim: true,
    maxlength: [500, 'Quest description cannot exceed 500 characters']
  },

  // Quest details
  type: {
    type: String,
    required: [true, 'Quest type is required'],
    enum: {
      values: ['daily', 'weekly', 'monthly', 'special'],
      message: '{VALUE} is not a valid quest type'
    },
    index: true
  },
  category: {
    type: String,
    enum: ['breathing', 'journal', 'social', 'assessment', 'mood', 'mixed', 'any'],
    default: 'any'
  },

  // Requirements
  requirement: {
    activityType: {
      type: String,
      enum: ['breathing', 'journal', 'assessment', 'chat', 'mood', 'any']
    },
    count: {
      type: Number,
      required: true,
      min: 1
    },
    condition: {
      type: mongoose.Schema.Types.Mixed // Additional conditions (e.g., min duration)
    }
  },

  // Rewards
  gemsReward: {
    type: Number,
    required: [true, 'Gems reward is required'],
    min: 0
  },
  xpReward: {
    type: Number,
    required: [true, 'XP reward is required'],
    min: 0
  },
  bonusReward: {
    type: String, // Optional extra reward (badge, theme, etc.)
    default: null
  },

  // Scheduling
  startDate: {
    type: Date,
    required: true,
    index: true
  },
  endDate: {
    type: Date,
    required: true,
    index: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },

  // Progress tracking
  completedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  totalCompletions: {
    type: Number,
    default: 0,
    min: 0
  },

  // Visual
  icon: {
    type: String,
    default: 'checkmark-circle-outline'
  },
  color: {
    type: String,
    default: '#6366F1',
    match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Invalid hex color format']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
questSchema.index({ type: 1, isActive: 1, startDate: 1, endDate: 1 });
questSchema.index({ startDate: 1, endDate: 1 });
questSchema.index({ endDate: 1 }); // For cleanup

// Virtual: Is currently active
questSchema.virtual('isCurrentlyActive').get(function() {
  if (!this.isActive) return false;

  const now = new Date();
  return now >= this.startDate && now <= this.endDate;
});

// Virtual: Completion rate
questSchema.virtual('completionRate').get(function() {
  // This would need total active user count
  return this.totalCompletions;
});

// Virtual: Time remaining
questSchema.virtual('timeRemaining').get(function() {
  const now = new Date();
  if (now >= this.endDate) return 0;

  const diff = this.endDate - now;
  const hours = Math.floor(diff / (1000 * 60 * 60));

  return {
    milliseconds: diff,
    hours,
    minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  };
});

// Method: Check if user has completed quest
questSchema.methods.isCompletedBy = function(userId) {
  return this.completedBy.some(
    id => id.toString() === userId.toString()
  );
};

// Method: Mark quest as completed by user
questSchema.methods.markCompleted = async function(userId) {
  if (!this.isCompletedBy(userId)) {
    this.completedBy.push(userId);
    this.totalCompletions += 1;
    await this.save();
    return true;
  }
  return false;
};

// Static method: Get active quests by type
questSchema.statics.getActiveByType = async function(type) {
  const now = new Date();

  return await this.find({
    type,
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now }
  }).sort({ startDate: -1 });
};

// Static method: Get today's daily quests
questSchema.statics.getTodaysDaily = async function() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  return await this.find({
    type: 'daily',
    isActive: true,
    startDate: { $gte: startOfDay, $lte: endOfDay }
  }).sort({ createdAt: -1 });
};

// Static method: Get this week's weekly quests
questSchema.statics.getThisWeeksWeekly = async function() {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6); // Saturday
  endOfWeek.setHours(23, 59, 59, 999);

  return await this.find({
    type: 'weekly',
    isActive: true,
    startDate: { $gte: startOfWeek, $lte: endOfWeek }
  }).sort({ createdAt: -1 });
};

// Static method: Check user's quest progress
questSchema.statics.checkUserProgress = async function(userId, activityType) {
  const Activity = mongoose.model('Activity');
  const Journal = mongoose.model('Journal');
  const now = new Date();

  // Get active quests
  const activeQuests = await this.find({
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now }
  });

  const completedQuests = [];

  for (const quest of activeQuests) {
    // Skip if already completed by this user
    if (quest.isCompletedBy(userId)) continue;

    // Check if requirement is met
    const req = quest.requirement;
    let count = 0;

    if (req.activityType === 'any' || req.activityType === activityType) {
      // Count activities within quest timeframe
      const query = {
        user: new mongoose.Types.ObjectId(userId),
        createdAt: { $gte: quest.startDate, $lte: quest.endDate }
      };

      if (req.activityType !== 'any') {
        if (req.activityType === 'journal') {
          count = await Journal.countDocuments(query);
        } else {
          query.type = req.activityType;
          count = await Activity.countDocuments({ ...query, completed: true });
        }
      } else {
        // Count all activities
        const activityCount = await Activity.countDocuments({ ...query, completed: true });
        const journalCount = await Journal.countDocuments(query);
        count = activityCount + journalCount;
      }

      if (count >= req.count) {
        await quest.markCompleted(userId);
        completedQuests.push(quest);
      }
    }
  }

  return completedQuests;
};

// Static method: Cleanup expired quests
questSchema.statics.cleanupExpired = async function() {
  const now = new Date();

  const result = await this.updateMany(
    {
      endDate: { $lt: now },
      isActive: true
    },
    {
      $set: { isActive: false }
    }
  );

  return {
    deactivatedCount: result.modifiedCount,
    message: `Deactivated ${result.modifiedCount} expired quests`
  };
};

// Pre-save validation
questSchema.pre('save', function(next) {
  if (this.endDate <= this.startDate) {
    return next(new Error('End date must be after start date'));
  }
  next();
});

export default mongoose.model('Quest', questSchema);
