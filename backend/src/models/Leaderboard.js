/* eslint-disable no-console */
import mongoose from 'mongoose';

const leaderboardSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: [true, 'Leaderboard type is required'],
      enum: {
        values: ['global', 'campus', 'friends'],
        message: '{VALUE} is not a valid leaderboard type',
      },
      index: true,
    },
    period: {
      type: String,
      required: [true, 'Leaderboard period is required'],
      enum: {
        values: ['daily', 'weekly', 'monthly', 'all-time'],
        message: '{VALUE} is not a valid leaderboard period',
      },
      index: true,
    },
    campus: {
      type: String,
      default: null,
      index: true, // Only used for campus leaderboards
    },

    // Rankings (top 100)
    rankings: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        username: {
          type: String,
          required: true,
        },
        xp: {
          type: Number,
          required: true,
          min: 0,
        },
        level: {
          type: Number,
          required: true,
          min: 1,
        },
        rank: {
          type: Number,
          required: true,
          min: 1,
        },
        avatar: {
          type: String,
          default: 'default',
        },
        campus: {
          type: String,
        },
        previousRank: {
          type: Number,
          min: 1,
        },
        change: {
          type: String,
          enum: ['up', 'down', 'same', 'new'],
          default: 'new',
        },
      },
    ],

    // Metadata
    lastUpdated: {
      type: Date,
      default: Date.now,
      index: true,
    },
    nextUpdate: {
      type: Date,
      required: true,
    },
    totalParticipants: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound indexes for efficient queries
leaderboardSchema.index({ type: 1, period: 1, campus: 1 }, { unique: true, sparse: true });
leaderboardSchema.index({ lastUpdated: -1 });

// Virtual: Top 3 users (podium)
leaderboardSchema.virtual('podium').get(function () {
  return this.rankings.slice(0, 3);
});

// Virtual: Is stale (needs update)
leaderboardSchema.virtual('isStale').get(function () {
  return new Date() >= this.nextUpdate;
});

// Method: Get user's rank
leaderboardSchema.methods.getUserRank = function (userId) {
  const ranking = this.rankings.find((r) => r.userId.toString() === userId.toString());
  return ranking ? ranking.rank : null;
};

// Method: Get users around a specific rank
leaderboardSchema.methods.getRankingsAround = function (rank, range = 5) {
  const start = Math.max(0, rank - range - 1);
  const end = Math.min(this.rankings.length, rank + range);
  return this.rankings.slice(start, end);
};

// Static method: Get or create leaderboard
leaderboardSchema.statics.getOrCreate = async function (type, period, campus = null) {
  const query = { type, period };
  if (campus) query.campus = campus;

  let leaderboard = await this.findOne(query);

  if (!leaderboard) {
    const now = new Date();
    const nextUpdate = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes

    leaderboard = await this.create({
      type,
      period,
      campus,
      rankings: [],
      nextUpdate,
      totalParticipants: 0,
    });
  }

  return leaderboard;
};

// Static method: Update all stale leaderboards
leaderboardSchema.statics.updateStaleLeaderboards = async function () {
  const staleLeaderboards = await this.find({
    nextUpdate: { $lte: new Date() },
  });

  console.log(`🔄 Found ${staleLeaderboards.length} stale leaderboards to update`);

  for (const leaderboard of staleLeaderboards) {
    try {
      // Trigger update via LeaderboardService
      console.log(`Updating leaderboard: ${leaderboard.type} - ${leaderboard.period}`);
      // Note: Actual update logic is in LeaderboardService
      leaderboard.nextUpdate = new Date(Date.now() + 15 * 60 * 1000);
      await leaderboard.save();
    } catch (error) {
      console.error(`Error updating leaderboard ${leaderboard._id}:`, error);
    }
  }

  return staleLeaderboards.length;
};

// Static method: Get all active campuses
leaderboardSchema.statics.getActiveCampuses = async function () {
  return await this.distinct('campus', {
    type: 'campus',
    campus: { $ne: null },
  });
};

export default mongoose.model('Leaderboard', leaderboardSchema);
