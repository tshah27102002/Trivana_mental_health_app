import AsyncStorage from '@react-native-async-storage/async-storage';
import { toastService } from './toastService';

export interface PointsEntry {
  id: string;
  points: number;
  activity: string;
  category: 'mood' | 'breathing' | 'journal' | 'streak' | 'weekly' | 'achievement' | 'bonus';
  timestamp: Date;
  description: string;
  multiplier?: number;
}

export interface UserStats {
  totalPoints: number;
  level: number;
  levelProgress: number;
  currentStreak: number;
  weeklyPoints: number;
  monthlyPoints: number;
  pointsToNextLevel: number;
  rank: string;
}

export interface WeeklyReward {
  week: number;
  pointsRequired: number;
  bonusPoints: number;
  claimed: boolean;
  claimedAt?: Date;
}

class PointsService {
  private storageKey = 'user_points';
  private streakKey = 'user_streak';
  private weeklyRewardsKey = 'weekly_rewards';
  private lastActivityKey = 'last_activity_date';
  private dailyActivitiesKey = 'daily_activities_completed';

  // Points configuration
  private pointsConfig = {
    mood_tracking: { base: 25, bonus: 25 }, // bonus for first entry of day
    breathing_exercise: { base: 50, bonus: 25 }, // bonus for completion
    journal_entry: { base: 75, bonus: 50 }, // bonus for daily writing
    streak_bonus: { daily: 10, weekly: 100, monthly: 500 },
    weekly_completion: { base: 200, multiplier: 1.5 },
    level_requirements: [0, 1000, 2500, 5000, 8000, 12000, 17000, 25000, 35000, 50000], // Points needed for each level
  };

  async awardPoints(
    activity: string, 
    category: PointsEntry['category'], 
    description: string,
    showToast: boolean = true
  ): Promise<{ success: boolean; pointsAwarded: number; newStats?: UserStats; alreadyCompleted?: boolean }> {
    try {
      // Check if this activity was already completed today (exclude special categories)
      if (category !== 'streak' && category !== 'weekly' && category !== 'achievement' && category !== 'bonus') {
        const alreadyCompleted = await this.hasCompletedActivityToday(category);
        if (alreadyCompleted) {
          if (showToast) {
            toastService.show({
              title: 'Already Completed',
              message: `You've already earned points for ${this.getCategoryDisplayName(category)} today. Come back tomorrow!`,
              type: 'warning'
            });
          }
          return { success: false, pointsAwarded: 0, alreadyCompleted: true };
        }
      }

      const basePoints = this.getBasePoints(category, activity);
      const bonusPoints = await this.calculateBonus(category, activity);
      const totalPoints = basePoints + bonusPoints;

      const pointsEntry: PointsEntry = {
        id: Date.now().toString(),
        points: totalPoints,
        activity,
        category,
        timestamp: new Date(),
        description,
        multiplier: bonusPoints > 0 ? 1 + (bonusPoints / basePoints) : 1
      };

      // Store the points entry
      await this.storePointsEntry(pointsEntry);

      // Mark this activity as completed for today (exclude special categories)
      if (category !== 'streak' && category !== 'weekly' && category !== 'achievement' && category !== 'bonus') {
        await this.markActivityCompletedToday(category);
      }

      // Update user stats
      const newStats = await this.getUserStats();

      // Check for level up
      await this.checkLevelUp(newStats);

      // Update streak if applicable
      if (category !== 'streak' && category !== 'weekly' && category !== 'bonus') {
        await this.updateDailyStreak();
      }

      // Show toast notification
      if (showToast) {
        toastService.showPoints(totalPoints, activity);
        
        if (bonusPoints > 0) {
          setTimeout(() => {
            toastService.show({
              title: 'Bonus Points!',
              message: `You earned an extra ${bonusPoints} points for ${this.getBonusReason(category)}! 🎉`,
              type: 'achievement',
              points: bonusPoints
            });
          }, 1500);
        }
      }

      return {
        success: true,
        pointsAwarded: totalPoints,
        newStats
      };
    } catch (error) {
      console.error('Failed to award points:', error);
      return { success: false, pointsAwarded: 0 };
    }
  }

  async getUserStats(): Promise<UserStats> {
    try {
      const stored = await AsyncStorage.getItem(this.storageKey);
      const entries: PointsEntry[] = stored ? JSON.parse(stored) : [];

      const totalPoints = entries.reduce((sum, entry) => sum + entry.points, 0);
      const level = this.calculateLevel(totalPoints);
      const levelProgress = this.calculateLevelProgress(totalPoints, level);
      const pointsToNextLevel = this.calculatePointsToNextLevel(totalPoints, level);

      // Calculate weekly and monthly points
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const weeklyPoints = entries
        .filter(entry => new Date(entry.timestamp) >= weekAgo)
        .reduce((sum, entry) => sum + entry.points, 0);

      const monthlyPoints = entries
        .filter(entry => new Date(entry.timestamp) >= monthAgo)
        .reduce((sum, entry) => sum + entry.points, 0);

      const currentStreak = await this.getCurrentStreak();
      const rank = this.calculateRank(totalPoints);

      return {
        totalPoints,
        level,
        levelProgress,
        currentStreak,
        weeklyPoints,
        monthlyPoints,
        pointsToNextLevel,
        rank
      };
    } catch (error) {
      console.error('Failed to get user stats:', error);
      return {
        totalPoints: 0,
        level: 1,
        levelProgress: 0,
        currentStreak: 0,
        weeklyPoints: 0,
        monthlyPoints: 0,
        pointsToNextLevel: 1000,
        rank: 'Beginner'
      };
    }
  }

  async updateDailyStreak(): Promise<{ streakCount: number; bonusAwarded: boolean }> {
    try {
      const lastActivityDate = await AsyncStorage.getItem(this.lastActivityKey);
      const today = new Date();
      const todayString = today.toDateString();

      // If no activity recorded today yet
      if (!lastActivityDate || lastActivityDate !== todayString) {
        const currentStreak = await this.getCurrentStreak();
        const newStreak = currentStreak + 1;

        // Store new streak
        await AsyncStorage.setItem(this.streakKey, newStreak.toString());
        await AsyncStorage.setItem(this.lastActivityKey, todayString);

        // Award streak bonus
        let bonusAwarded = false;
        if (newStreak % 7 === 0) {
          // Weekly streak bonus
          await this.awardPoints(
            `${newStreak} Day Streak`,
            'streak',
            `Maintained wellness streak for ${newStreak} days!`,
            false
          );
          toastService.showStreak(newStreak);
          bonusAwarded = true;
        } else if (newStreak >= 3) {
          // Daily streak bonus (after 3 days)
          await this.awardPoints(
            `Daily Streak Bonus`,
            'streak',
            `Day ${newStreak} of your wellness journey!`,
            false
          );
          bonusAwarded = true;
        }

        return { streakCount: newStreak, bonusAwarded };
      }

      const currentStreak = await this.getCurrentStreak();
      return { streakCount: currentStreak, bonusAwarded: false };
    } catch (error) {
      console.error('Failed to update daily streak:', error);
      return { streakCount: 0, bonusAwarded: false };
    }
  }

  async getCurrentStreak(): Promise<number> {
    try {
      const stored = await AsyncStorage.getItem(this.streakKey);
      return stored ? parseInt(stored, 10) : 0;
    } catch (error) {
      console.error('Failed to get current streak:', error);
      return 0;
    }
  }

  async checkWeeklyRewards(): Promise<WeeklyReward[]> {
    try {
      const stats = await this.getUserStats();
      const currentWeek = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
      
      const stored = await AsyncStorage.getItem(this.weeklyRewardsKey);
      const rewards: WeeklyReward[] = stored ? JSON.parse(stored) : [];

      // Check if user qualifies for weekly reward
      const weeklyTarget = 500; // Points needed for weekly reward
      if (stats.weeklyPoints >= weeklyTarget) {
        const existingReward = rewards.find(r => r.week === currentWeek && r.claimed);
        
        if (!existingReward) {
          const bonusPoints = Math.floor(stats.weeklyPoints * 0.2); // 20% bonus
          const newReward: WeeklyReward = {
            week: currentWeek,
            pointsRequired: weeklyTarget,
            bonusPoints,
            claimed: true,
            claimedAt: new Date()
          };

          rewards.push(newReward);
          await AsyncStorage.setItem(this.weeklyRewardsKey, JSON.stringify(rewards));

          // Award the bonus points
          await this.awardPoints(
            'Weekly Challenge Complete',
            'weekly',
            `Completed weekly wellness challenge!`,
            false
          );

          toastService.showWeeklyReward(bonusPoints, currentWeek);
        }
      }

      return rewards;
    } catch (error) {
      console.error('Failed to check weekly rewards:', error);
      return [];
    }
  }

  private async storePointsEntry(entry: PointsEntry): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(this.storageKey);
      const entries: PointsEntry[] = stored ? JSON.parse(stored) : [];
      
      entries.unshift(entry);
      
      // Keep only last 200 entries to manage storage
      const trimmedEntries = entries.slice(0, 200);
      
      await AsyncStorage.setItem(this.storageKey, JSON.stringify(trimmedEntries));
    } catch (error) {
      console.error('Failed to store points entry:', error);
    }
  }

  private getBasePoints(category: PointsEntry['category'], activity: string): number {
    switch (category) {
      case 'mood':
        return this.pointsConfig.mood_tracking.base;
      case 'breathing':
        return this.pointsConfig.breathing_exercise.base;
      case 'journal':
        return this.pointsConfig.journal_entry.base;
      case 'streak':
        return this.pointsConfig.streak_bonus.daily;
      case 'weekly':
        return this.pointsConfig.weekly_completion.base;
      case 'achievement':
        return 100;
      case 'bonus':
        return 50;
      default:
        return 25;
    }
  }

  private async calculateBonus(category: PointsEntry['category'], activity: string): Promise<number> {
    const lastActivityDate = await AsyncStorage.getItem(this.lastActivityKey);
    const today = new Date().toDateString();
    const isFirstToday = !lastActivityDate || lastActivityDate !== today;

    switch (category) {
      case 'mood':
        return isFirstToday ? this.pointsConfig.mood_tracking.bonus : 0;
      case 'breathing':
        return this.pointsConfig.breathing_exercise.bonus;
      case 'journal':
        return isFirstToday ? this.pointsConfig.journal_entry.bonus : 0;
      default:
        return 0;
    }
  }

  private getBonusReason(category: PointsEntry['category']): string {
    switch (category) {
      case 'mood':
        return 'daily mood check-in';
      case 'breathing':
        return 'completing the breathing exercise';
      case 'journal':
        return 'daily journaling';
      default:
        return 'consistency';
    }
  }

  private calculateLevel(totalPoints: number): number {
    const levels = this.pointsConfig.level_requirements;
    for (let i = levels.length - 1; i >= 0; i--) {
      if (totalPoints >= levels[i]) {
        return i + 1;
      }
    }
    return 1;
  }

  private calculateLevelProgress(totalPoints: number, level: number): number {
    const levels = this.pointsConfig.level_requirements;
    const currentLevelPoints = levels[level - 1] || 0;
    const nextLevelPoints = levels[level] || levels[levels.length - 1];
    
    const progressPoints = totalPoints - currentLevelPoints;
    const levelRange = nextLevelPoints - currentLevelPoints;
    
    return Math.min(progressPoints / levelRange, 1);
  }

  private calculatePointsToNextLevel(totalPoints: number, level: number): number {
    const levels = this.pointsConfig.level_requirements;
    const nextLevelPoints = levels[level] || levels[levels.length - 1];
    return Math.max(nextLevelPoints - totalPoints, 0);
  }

  private calculateRank(totalPoints: number): string {
    if (totalPoints >= 50000) return 'Wellness Master';
    if (totalPoints >= 25000) return 'Wellness Champion';
    if (totalPoints >= 12000) return 'Wellness Expert';
    if (totalPoints >= 5000) return 'Wellness Enthusiast';
    if (totalPoints >= 2500) return 'Wellness Practitioner';
    if (totalPoints >= 1000) return 'Wellness Explorer';
    return 'Wellness Beginner';
  }

  private async checkLevelUp(stats: UserStats): Promise<void> {
    try {
      const lastLevel = await AsyncStorage.getItem('last_level');
      const previousLevel = lastLevel ? parseInt(lastLevel, 10) : 1;

      if (stats.level > previousLevel) {
        await AsyncStorage.setItem('last_level', stats.level.toString());
        
        // Award level up bonus
        const bonusPoints = stats.level * 100;
        await this.awardPoints(
          `Level ${stats.level} Reached!`,
          'achievement',
          `Congratulations on reaching level ${stats.level}!`,
          false
        );

        toastService.showAchievement(
          `Level ${stats.level} Unlocked!`,
          `You've reached ${stats.rank} status! You earned ${bonusPoints} bonus points!`
        );
      }
    } catch (error) {
      console.error('Failed to check level up:', error);
    }
  }

  private async hasCompletedActivityToday(category: PointsEntry['category']): Promise<boolean> {
    try {
      const today = new Date().toDateString();
      const stored = await AsyncStorage.getItem(this.dailyActivitiesKey);
      const dailyActivities: Record<string, string[]> = stored ? JSON.parse(stored) : {};
      
      return dailyActivities[today]?.includes(category) || false;
    } catch (error) {
      console.error('Failed to check daily activity completion:', error);
      return false;
    }
  }

  private async markActivityCompletedToday(category: PointsEntry['category']): Promise<void> {
    try {
      const today = new Date().toDateString();
      const stored = await AsyncStorage.getItem(this.dailyActivitiesKey);
      const dailyActivities: Record<string, string[]> = stored ? JSON.parse(stored) : {};
      
      if (!dailyActivities[today]) {
        dailyActivities[today] = [];
      }
      
      if (!dailyActivities[today].includes(category)) {
        dailyActivities[today].push(category);
      }
      
      // Clean up old entries (keep only last 7 days)
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7);
      
      Object.keys(dailyActivities).forEach(dateString => {
        const entryDate = new Date(dateString);
        if (entryDate < cutoffDate) {
          delete dailyActivities[dateString];
        }
      });
      
      await AsyncStorage.setItem(this.dailyActivitiesKey, JSON.stringify(dailyActivities));
    } catch (error) {
      console.error('Failed to mark activity as completed:', error);
    }
  }

  private getCategoryDisplayName(category: PointsEntry['category']): string {
    switch (category) {
      case 'mood':
        return 'mood tracking';
      case 'breathing':
        return 'breathing exercise';
      case 'journal':
        return 'journaling';
      case 'streak':
        return 'streak bonus';
      case 'weekly':
        return 'weekly challenge';
      case 'achievement':
        return 'achievement';
      case 'bonus':
        return 'bonus activity';
      default:
        return 'this activity';
    }
  }

  async getDailyProgress(): Promise<{ mood: boolean; breathing: boolean; journal: boolean }> {
    try {
      const today = new Date().toDateString();
      const stored = await AsyncStorage.getItem(this.dailyActivitiesKey);
      const dailyActivities: Record<string, string[]> = stored ? JSON.parse(stored) : {};
      const todaysActivities = dailyActivities[today] || [];
      
      return {
        mood: todaysActivities.includes('mood'),
        breathing: todaysActivities.includes('breathing'),
        journal: todaysActivities.includes('journal')
      };
    } catch (error) {
      console.error('Failed to get daily progress:', error);
      return { mood: false, breathing: false, journal: false };
    }
  }
}

export const pointsService = new PointsService();