import mongoose from 'mongoose';

const userRewardsSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required'],
    unique: true,
    index: true
  },

  // Currencies
  gems: {
    type: Number,
    default: 0,
    min: 0
  },
  xp: {
    type: Number,
    default: 0,
    min: 0
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
    max: 50
  },
  tier: {
    type: String,
    enum: ['Seedling', 'Sprout', 'Bloom', 'Tree', 'Forest', 'Sage'],
    default: 'Seedling'
  },

  // Streaks
  currentStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  longestStreak: {
    type: Number,
    default: 0,
    min: 0
  },
  lastLoginDate: {
    type: Date,
    default: null
  },
  streakFreezeUsed: {
    type: Number,
    default: 0,
    min: 0,
    max: 1 // Allow 1 streak freeze per week
  },

  // Achievements
  achievements: [{
    achievementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Achievement',
      required: true
    },
    unlockedAt: {
      type: Date,
      default: Date.now
    },
    viewed: {
      type: Boolean,
      default: false
    }
  }],

  // Unlockables
  unlockedThemes: [{
    type: String,
    default: []
  }],
  unlockedAvatars: [{
    type: String,
    default: []
  }],
  unlockedFeatures: [{
    type: String,
    default: []
  }],
  activeTheme: {
    type: String,
    default: 'default'
  },
  activeAvatar: {
    type: String,
    default: 'default'
  },

  // Leaderboards
  leaderboardRank: {
    type: Number,
    default: null,
    min: 1
  },
  campusRank: {
    type: Number,
    default: null,
    min: 1
  },
  campus: {
    type: String,
    default: null,
    index: true
  },

  // Quests
  dailyQuestsCompleted: [{
    questId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quest',
      required: true
    },
    completedAt: {
      type: Date,
      default: Date.now
    },
    gemsEarned: {
      type: Number,
      default: 0
    },
    xpEarned: {
      type: Number,
      default: 0
    },
    claimed: {
      type: Boolean,
      default: false
    },
    claimedAt: {
      type: Date,
      default: null
    }
  }],
  weeklyQuestsCompleted: [{
    questId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quest',
      required: true
    },
    completedAt: {
      type: Date,
      default: Date.now
    },
    gemsEarned: {
      type: Number,
      default: 0
    },
    xpEarned: {
      type: Number,
      default: 0
    },
    claimed: {
      type: Boolean,
      default: false
    },
    claimedAt: {
      type: Date,
      default: null
    }
  }],
  lastDailyQuestReset: {
    type: Date,
    default: null
  },
  lastWeeklyQuestReset: {
    type: Date,
    default: null
  },

  // Statistics
  totalGemsEarned: {
    type: Number,
    default: 0,
    min: 0
  },
  totalGemsSpent: {
    type: Number,
    default: 0,
    min: 0
  },
  totalXPEarned: {
    type: Number,
    default: 0,
    min: 0
  },
  activitiesCompleted: {
    type: Number,
    default: 0,
    min: 0
  },

  // Activity Tracking - Individual counts
  journalEntries: {
    type: Number,
    default: 0,
    min: 0
  },
  breathingExercises: {
    type: Number,
    default: 0,
    min: 0
  },
  assessmentsCompleted: {
    type: Number,
    default: 0,
    min: 0
  },
  chatSessions: {
    type: Number,
    default: 0,
    min: 0
  },
  moodLogs: {
    type: Number,
    default: 0,
    min: 0
  },
  goalsCompleted: {
    type: Number,
    default: 0,
    min: 0
  },

  // Preferences
  showOnLeaderboard: {
    type: Boolean,
    default: true
  },
  notificationsEnabled: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual: Total XP needed to reach current level (cumulative from level 1)
userRewardsSchema.virtual('totalXPForCurrentLevel').get(function() {
  let totalXP = 0;
  for (let level = 1; level < this.level; level++) {
    totalXP += Math.floor(100 * Math.pow(level, 1.5));
  }
  return totalXP;
});

// Virtual: XP needed for next level (just the next level requirement)
userRewardsSchema.virtual('xpForNextLevel').get(function() {
  if (this.level >= 50) return 0; // Max level
  return Math.floor(100 * Math.pow(this.level, 1.5));
});

// Virtual: Current XP progress percentage towards next level
userRewardsSchema.virtual('xpProgress').get(function() {
  if (this.level >= 50) return 100; // Max level

  // Calculate total XP earned up to current level
  const xpAtCurrentLevel = this.totalXPForCurrentLevel;

  // XP progress within current level
  const currentLevelProgress = this.xp - xpAtCurrentLevel;

  // XP needed to complete current level
  const xpNeededForNextLevel = this.xpForNextLevel;

  // Calculate percentage
  const percentage = (currentLevelProgress / xpNeededForNextLevel) * 100;

  return Math.min(100, Math.max(0, percentage));
});

// Virtual: Streak multiplier based on current streak
userRewardsSchema.virtual('streakMultiplier').get(function() {
  if (this.currentStreak >= 365) return 6.0; // 500% bonus
  if (this.currentStreak >= 100) return 3.0; // 200% bonus
  if (this.currentStreak >= 60) return 2.5;  // 150% bonus
  if (this.currentStreak >= 30) return 2.0;  // 100% bonus
  if (this.currentStreak >= 14) return 1.5;  // 50% bonus
  if (this.currentStreak >= 7) return 1.25;  // 25% bonus
  if (this.currentStreak >= 3) return 1.1;   // 10% bonus
  return 1.0; // No bonus
});

// Virtual: Achievement count
userRewardsSchema.virtual('achievementCount').get(function() {
  return this.achievements.length;
});

// Virtual: Unviewed achievement count
userRewardsSchema.virtual('unviewedAchievementCount').get(function() {
  return this.achievements.filter(a => !a.viewed).length;
});

// Indexes for performance
userRewardsSchema.index({ user: 1 }, { unique: true });
userRewardsSchema.index({ xp: -1 }); // For global leaderboard
userRewardsSchema.index({ campus: 1, xp: -1 }); // For campus leaderboard
userRewardsSchema.index({ lastLoginDate: 1 }); // For streak calculation
userRewardsSchema.index({ level: -1 }); // For level distribution analytics

// Method: Check if user has unlocked an achievement
userRewardsSchema.methods.hasAchievement = function(achievementId) {
  return this.achievements.some(
    a => a.achievementId.toString() === achievementId.toString()
  );
};

// Method: Get tier from level
userRewardsSchema.methods.getTierFromLevel = function(level) {
  if (level >= 50) return 'Sage';
  if (level >= 41) return 'Forest';
  if (level >= 31) return 'Tree';
  if (level >= 21) return 'Bloom';
  if (level >= 11) return 'Sprout';
  return 'Seedling';
};

// Method: Calculate total XP needed to reach a specific level
userRewardsSchema.statics.calculateTotalXPForLevel = function(targetLevel) {
  let totalXP = 0;
  for (let level = 1; level < targetLevel; level++) {
    totalXP += Math.floor(100 * Math.pow(level, 1.5));
  }
  return totalXP;
};

// Pre-save hook: Update tier when level changes
userRewardsSchema.pre('save', function(next) {
  if (this.isModified('level')) {
    this.tier = this.getTierFromLevel(this.level);
  }
  next();
});

// Static method: Get level distribution
userRewardsSchema.statics.getLevelDistribution = async function() {
  return await this.aggregate([
    {
      $group: {
        _id: '$tier',
        count: { $sum: 1 },
        avgLevel: { $avg: '$level' },
        avgXP: { $avg: '$xp' }
      }
    },
    {
      $sort: { avgLevel: 1 }
    }
  ]);
};

// Static method: Get top performers
userRewardsSchema.statics.getTopPerformers = async function(limit = 100) {
  return await this.find({ showOnLeaderboard: true })
    .sort({ xp: -1 })
    .limit(limit)
    .populate('user', 'firstName lastName email campus')
    .lean();
};

export default mongoose.model('UserRewards', userRewardsSchema);
