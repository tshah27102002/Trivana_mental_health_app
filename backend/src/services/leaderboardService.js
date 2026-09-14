import Leaderboard from '../models/Leaderboard.js';
import UserRewards from '../models/UserRewards.js';
import User from '../models/User.js';
import moment from 'moment';

/**
 * LeaderboardService - Manages leaderboard rankings and competition
 */
export class LeaderboardService {
  /**
   * Update a specific leaderboard (global or campus)
   * @param {string} type - Leaderboard type ('global', 'campus')
   * @param {string} period - Time period ('daily', 'weekly', 'monthly', 'all-time')
   * @param {string} campus - Campus name (for campus leaderboards)
   * @returns {Promise<Object>} Updated leaderboard
   */
  static async updateLeaderboard(type, period, campus = null) {
    try {
      console.log(`🔄 Updating ${type} ${period} leaderboard${campus ? ` for ${campus}` : ''}`);

      // Get or create leaderboard
      let leaderboard = await Leaderboard.getOrCreate(type, period, campus);

      // Store previous rankings for change detection
      const previousRankings = new Map(
        leaderboard.rankings.map((r) => [r.userId.toString(), r.rank])
      );

      // Build date filter based on period
      const dateFilter = this.getDateFilter(period);

      // Build base query
      const baseQuery = {
        isActive: true,
        showOnLeaderboard: true
      };

      if (type === 'campus' && campus) {
        baseQuery.campus = campus;
      }

      // Get user rewards with user info
      let rankings;

      if (period === 'all-time') {
        // For all-time, use total XP earned
        rankings = await UserRewards.find()
          .populate({
            path: 'user',
            match: baseQuery,
            select: 'firstName lastName campus'
          })
          .sort({ xp: -1 })
          .limit(100)
          .lean();
      } else {
        // For time-based periods, we need to aggregate XP from transactions
        // This is a simplified approach - in production, you'd track period-specific XP
        rankings = await UserRewards.find()
          .populate({
            path: 'user',
            match: baseQuery,
            select: 'firstName lastName campus'
          })
          .sort({ xp: -1 })
          .limit(100)
          .lean();
      }

      // Filter out users who don't match criteria (populate match doesn't fully filter)
      rankings = rankings.filter((r) => r.user != null);

      // Build rankings array
      const newRankings = rankings.map((reward, index) => {
        const userId = reward.user._id.toString();
        const previousRank = previousRankings.get(userId);

        let change = 'new';
        if (previousRank !== undefined) {
          const rankDiff = previousRank - (index + 1);
          if (rankDiff > 0) change = 'up';
          else if (rankDiff < 0) change = 'down';
          else change = 'same';
        }

        return {
          userId: reward.user._id,
          username: `${reward.user.firstName} ${reward.user.lastName}`,
          xp: reward.xp,
          level: reward.level,
          rank: index + 1,
          campus: reward.user.campus,
          previousRank,
          change
        };
      });

      // Update leaderboard
      leaderboard.rankings = newRankings;
      leaderboard.totalParticipants = newRankings.length;
      leaderboard.lastUpdated = new Date();
      leaderboard.nextUpdate = this.getNextUpdateTime(period);

      await leaderboard.save();

      console.log(
        `✅ Updated ${type} ${period} leaderboard: ${newRankings.length} participants`
      );

      return leaderboard;
    } catch (error) {
      console.error('Error updating leaderboard:', error);
      throw error;
    }
  }

  /**
   * Get date filter for period-based queries
   * @param {string} period - Time period
   * @returns {Date} Start date for filter
   */
  static getDateFilter(period) {
    const now = moment();

    switch (period) {
      case 'daily':
        return now.startOf('day').toDate();
      case 'weekly':
        return now.startOf('week').toDate();
      case 'monthly':
        return now.startOf('month').toDate();
      case 'all-time':
        return null; // No filter
      default:
        return null;
    }
  }

  /**
   * Get next update time for leaderboard
   * @param {string} period - Time period
   * @returns {Date} Next update time
   */
  static getNextUpdateTime(period) {
    const now = moment();

    switch (period) {
      case 'daily':
        return now.add(15, 'minutes').toDate(); // Update every 15 minutes
      case 'weekly':
        return now.add(30, 'minutes').toDate(); // Update every 30 minutes
      case 'monthly':
        return now.add(1, 'hour').toDate(); // Update every hour
      case 'all-time':
        return now.add(1, 'hour').toDate(); // Update every hour
      default:
        return now.add(15, 'minutes').toDate();
    }
  }

  /**
   * Get leaderboard for user
   * @param {string} userId - User ID
   * @param {string} type - Leaderboard type
   * @param {string} period - Time period
   * @returns {Promise<Object>} Leaderboard with user's rank
   */
  static async getLeaderboard(userId, type, period) {
    try {
      const user = await User.findById(userId);

      if (!user) {
        throw new Error('User not found');
      }

      // Get campus if needed
      const campus = type === 'campus' ? user.campus : null;

      // Get or update leaderboard if stale
      let leaderboard = await Leaderboard.findOne({
        type,
        period,
        ...(campus && { campus })
      });

      if (!leaderboard || leaderboard.isStale) {
        leaderboard = await this.updateLeaderboard(type, period, campus);
      }

      // Find user's rank
      const userRank = leaderboard.getUserRank(userId);

      // Get top 100
      const topRankings = leaderboard.rankings.slice(0, 100);

      // Get rankings around user (if not in top 100)
      let userContext = null;
      if (userRank && userRank > 100) {
        userContext = leaderboard.getRankingsAround(userRank, 2);
      }

      return {
        type,
        period,
        campus,
        topRankings,
        userRank,
        userContext,
        totalParticipants: leaderboard.totalParticipants,
        lastUpdated: leaderboard.lastUpdated,
        nextUpdate: leaderboard.nextUpdate
      };
    } catch (error) {
      console.error('Error getting leaderboard:', error);
      throw error;
    }
  }

  /**
   * Get friends leaderboard for user
   * @deprecated Friends feature removed per professor requirement
   * @param {string} userId - User ID
   * @param {string} period - Time period
   * @returns {Promise<Object>} Empty friends leaderboard
   */
  static async getFriendsLeaderboard(userId, period) {
    // Friends feature removed - return empty leaderboard
    return {
      type: 'friends',
      period: 'all-time',
      rankings: [],
      userRank: null,
      totalParticipants: 0,
      lastUpdated: new Date(),
      message: 'Friends feature is not available'
    };
  }

  /**
   * Update all stale leaderboards (for cron jobs)
   */
  static async updateStaleLeaderboards() {
    try {
      const staleLeaderboards = await Leaderboard.find({
        nextUpdate: { $lte: new Date() }
      });

      console.log(`🔄 Found ${staleLeaderboards.length} stale leaderboards`);

      let updateCount = 0;

      for (const leaderboard of staleLeaderboards) {
        try {
          await this.updateLeaderboard(
            leaderboard.type,
            leaderboard.period,
            leaderboard.campus
          );
          updateCount++;
        } catch (error) {
          console.error(
            `Error updating leaderboard ${leaderboard._id}:`,
            error
          );
        }
      }

      console.log(`✅ Updated ${updateCount}/${staleLeaderboards.length} leaderboards`);

      return {
        totalStale: staleLeaderboards.length,
        updated: updateCount,
        failed: staleLeaderboards.length - updateCount
      };
    } catch (error) {
      console.error('Error updating stale leaderboards:', error);
      throw error;
    }
  }

  /**
   * Reset period-based leaderboards (daily, weekly, monthly)
   * Called by cron jobs at period boundaries
   */
  static async resetPeriodLeaderboards(period) {
    try {
      console.log(`🔄 Resetting ${period} leaderboards`);

      // Archive old leaderboards (optional - for historical data)
      // In production, you might want to save these to a separate collection

      // Delete period leaderboards
      const result = await Leaderboard.deleteMany({ period });

      console.log(`✅ Reset ${result.deletedCount} ${period} leaderboards`);

      return {
        period,
        deletedCount: result.deletedCount
      };
    } catch (error) {
      console.error('Error resetting period leaderboards:', error);
      throw error;
    }
  }

  /**
   * Get user's rank across all leaderboard types
   * @param {string} userId - User ID
   * @returns {Promise<Object>} User's ranks
   */
  static async getUserRanks(userId) {
    try {
      const user = await User.findById(userId);
      const rewards = await UserRewards.findOne({ user: userId });

      if (!user || !rewards) {
        throw new Error('User or rewards not found');
      }

      const ranks = {};

      // Global leaderboards
      for (const period of ['daily', 'weekly', 'monthly', 'all-time']) {
        const leaderboard = await Leaderboard.findOne({
          type: 'global',
          period
        });

        if (leaderboard) {
          ranks[`global_${period}`] = leaderboard.getUserRank(userId);
        }
      }

      // Campus leaderboard (if user has campus)
      if (user.campus) {
        for (const period of ['weekly', 'all-time']) {
          const leaderboard = await Leaderboard.findOne({
            type: 'campus',
            period,
            campus: user.campus
          });

          if (leaderboard) {
            ranks[`campus_${period}`] = leaderboard.getUserRank(userId);
          }
        }
      }

      // Friends rank
      const friendsLeaderboard = await this.getFriendsLeaderboard(
        userId,
        'all-time'
      );
      ranks.friends = friendsLeaderboard.userRank;

      return {
        userId,
        username: `${user.firstName} ${user.lastName}`,
        level: rewards.level,
        xp: rewards.xp,
        ranks
      };
    } catch (error) {
      console.error('Error getting user ranks:', error);
      throw error;
    }
  }

  /**
   * Get leaderboard statistics
   */
  static async getLeaderboardStatistics() {
    try {
      const totalLeaderboards = await Leaderboard.countDocuments();

      const byType = await Leaderboard.aggregate([
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            avgParticipants: { $avg: '$totalParticipants' }
          }
        }
      ]);

      const byPeriod = await Leaderboard.aggregate([
        {
          $group: {
            _id: '$period',
            count: { $sum: 1 },
            avgParticipants: { $avg: '$totalParticipants' }
          }
        }
      ]);

      // Get active campuses
      const activeCampuses = await Leaderboard.getActiveCampuses();

      // Get top performers from global all-time leaderboard
      const globalAllTime = await Leaderboard.findOne({
        type: 'global',
        period: 'all-time'
      });

      const topPerformers = globalAllTime
        ? globalAllTime.rankings.slice(0, 10)
        : [];

      return {
        totalLeaderboards,
        byType,
        byPeriod,
        activeCampuses: activeCampuses.length,
        topPerformers
      };
    } catch (error) {
      console.error('Error getting leaderboard statistics:', error);
      throw error;
    }
  }

  /**
   * Initialize default leaderboards
   * Called during app setup
   */
  static async initializeLeaderboards() {
    try {
      console.log('🚀 Initializing default leaderboards...');

      const types = ['global'];
      const periods = ['daily', 'weekly', 'monthly', 'all-time'];

      let createdCount = 0;

      for (const type of types) {
        for (const period of periods) {
          const exists = await Leaderboard.findOne({ type, period });

          if (!exists) {
            await this.updateLeaderboard(type, period);
            createdCount++;
          }
        }
      }

      console.log(`✅ Initialized ${createdCount} leaderboards`);

      return {
        message: `Initialized ${createdCount} leaderboards`,
        createdCount
      };
    } catch (error) {
      console.error('Error initializing leaderboards:', error);
      throw error;
    }
  }

  /**
   * Update campus leaderboards for a specific campus
   * @param {string} campus - Campus name
   */
  static async updateCampusLeaderboards(campus) {
    try {
      console.log(`🔄 Updating campus leaderboards for ${campus}`);

      const periods = ['weekly', 'all-time'];

      for (const period of periods) {
        await this.updateLeaderboard('campus', period, campus);
      }

      console.log(`✅ Updated campus leaderboards for ${campus}`);

      return { campus, message: 'Campus leaderboards updated' };
    } catch (error) {
      console.error('Error updating campus leaderboards:', error);
      throw error;
    }
  }
}

export default LeaderboardService;
