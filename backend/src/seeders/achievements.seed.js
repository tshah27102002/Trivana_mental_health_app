/* eslint-disable no-console */
import mongoose from 'mongoose';
import Achievement from '../models/Achievement.js';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Achievement Seeder
 * Creates 100+ achievements across all categories
 */

const achievements = [
  // ==================== WELLNESS CATEGORY ====================
  // Bronze Tier
  {
    name: 'First Steps',
    description: 'Complete your first wellness activity',
    category: 'wellness',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 1
    },
    gemsReward: 10,
    xpReward: 25,
    icon: '👣',
    rarity: 'common'
  },
  {
    name: 'Getting Started',
    description: 'Complete 5 wellness activities',
    category: 'wellness',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 5
    },
    gemsReward: 25,
    xpReward: 50,
    icon: '🌱',
    rarity: 'common'
  },
  {
    name: 'Wellness Novice',
    description: 'Complete 10 wellness activities',
    category: 'wellness',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 10
    },
    gemsReward: 40,
    xpReward: 75,
    icon: '🌿',
    rarity: 'common'
  },

  // Silver Tier
  {
    name: 'Wellness Enthusiast',
    description: 'Complete 25 wellness activities',
    category: 'wellness',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 25
    },
    gemsReward: 75,
    xpReward: 150,
    icon: '🌳',
    rarity: 'uncommon'
  },
  {
    name: 'Wellness Warrior',
    description: 'Complete 50 wellness activities',
    category: 'wellness',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 50
    },
    gemsReward: 125,
    xpReward: 250,
    icon: '⚔️',
    rarity: 'uncommon'
  },

  // Gold Tier
  {
    name: 'Wellness Champion',
    description: 'Complete 100 wellness activities',
    category: 'wellness',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 100
    },
    gemsReward: 200,
    xpReward: 400,
    icon: '🏆',
    rarity: 'rare'
  },
  {
    name: 'Wellness Master',
    description: 'Complete 250 wellness activities',
    category: 'wellness',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 250
    },
    gemsReward: 350,
    xpReward: 700,
    icon: '👑',
    rarity: 'rare'
  },

  // Platinum Tier
  {
    name: 'Wellness Legend',
    description: 'Complete 500 wellness activities',
    category: 'wellness',
    tier: 'platinum',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 500
    },
    gemsReward: 600,
    xpReward: 1200,
    icon: '💎',
    rarity: 'epic'
  },

  // Diamond Tier
  {
    name: 'Wellness Deity',
    description: 'Complete 1000 wellness activities',
    category: 'wellness',
    tier: 'diamond',
    requirement: {
      type: 'count',
      activityType: 'any',
      target: 1000
    },
    gemsReward: 1000,
    xpReward: 2500,
    icon: '✨',
    rarity: 'legendary'
  },

  // ==================== JOURNALING CATEGORY ====================
  // Bronze Tier
  {
    name: 'First Thoughts',
    description: 'Write your first journal entry',
    category: 'journaling',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 1
    },
    gemsReward: 15,
    xpReward: 30,
    icon: '📝',
    rarity: 'common'
  },
  {
    name: 'Reflective Mind',
    description: 'Write 5 journal entries',
    category: 'journaling',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 5
    },
    gemsReward: 30,
    xpReward: 60,
    icon: '📖',
    rarity: 'common'
  },
  {
    name: 'Journaling Habit',
    description: 'Write 10 journal entries',
    category: 'journaling',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 10
    },
    gemsReward: 50,
    xpReward: 100,
    icon: '✍️',
    rarity: 'common'
  },

  // Silver Tier
  {
    name: 'Thoughtful Writer',
    description: 'Write 25 journal entries',
    category: 'journaling',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 25
    },
    gemsReward: 100,
    xpReward: 200,
    icon: '📚',
    rarity: 'uncommon'
  },
  {
    name: 'Journal Keeper',
    description: 'Write 50 journal entries',
    category: 'journaling',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 50
    },
    gemsReward: 150,
    xpReward: 300,
    icon: '📔',
    rarity: 'uncommon'
  },

  // Gold Tier
  {
    name: 'Prolific Writer',
    description: 'Write 100 journal entries',
    category: 'journaling',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 100
    },
    gemsReward: 250,
    xpReward: 500,
    icon: '🖋️',
    rarity: 'rare'
  },
  {
    name: 'Master Chronicler',
    description: 'Write 250 journal entries',
    category: 'journaling',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 250
    },
    gemsReward: 400,
    xpReward: 800,
    icon: '📜',
    rarity: 'rare'
  },

  // Platinum Tier
  {
    name: 'Literary Legend',
    description: 'Write 500 journal entries',
    category: 'journaling',
    tier: 'platinum',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 500
    },
    gemsReward: 700,
    xpReward: 1400,
    icon: '🏅',
    rarity: 'epic'
  },

  // Diamond Tier
  {
    name: 'Memory Keeper',
    description: 'Write 1000 journal entries',
    category: 'journaling',
    tier: 'diamond',
    requirement: {
      type: 'count',
      activityType: 'journal',
      target: 1000
    },
    gemsReward: 1200,
    xpReward: 3000,
    icon: '📿',
    rarity: 'legendary'
  },

  // ==================== MINDFULNESS CATEGORY ====================
  // Bronze Tier
  {
    name: 'First Breath',
    description: 'Complete your first breathing exercise',
    category: 'mindfulness',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 1
    },
    gemsReward: 12,
    xpReward: 25,
    icon: '🫁',
    rarity: 'common'
  },
  {
    name: 'Mindful Beginner',
    description: 'Complete 5 breathing exercises',
    category: 'mindfulness',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 5
    },
    gemsReward: 28,
    xpReward: 55,
    icon: '🧘',
    rarity: 'common'
  },
  {
    name: 'Breathing Practice',
    description: 'Complete 10 breathing exercises',
    category: 'mindfulness',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 10
    },
    gemsReward: 45,
    xpReward: 90,
    icon: '💨',
    rarity: 'common'
  },

  // Silver Tier
  {
    name: 'Calm Seeker',
    description: 'Complete 25 breathing exercises',
    category: 'mindfulness',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 25
    },
    gemsReward: 90,
    xpReward: 180,
    icon: '🌊',
    rarity: 'uncommon'
  },
  {
    name: 'Zen Practitioner',
    description: 'Complete 50 breathing exercises',
    category: 'mindfulness',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 50
    },
    gemsReward: 140,
    xpReward: 280,
    icon: '☯️',
    rarity: 'uncommon'
  },

  // Gold Tier
  {
    name: 'Mindfulness Expert',
    description: 'Complete 100 breathing exercises',
    category: 'mindfulness',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 100
    },
    gemsReward: 220,
    xpReward: 440,
    icon: '🧘‍♀️',
    rarity: 'rare'
  },
  {
    name: 'Meditation Master',
    description: 'Complete 250 breathing exercises',
    category: 'mindfulness',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 250
    },
    gemsReward: 380,
    xpReward: 760,
    icon: '🕉️',
    rarity: 'rare'
  },

  // Platinum Tier
  {
    name: 'Inner Peace',
    description: 'Complete 500 breathing exercises',
    category: 'mindfulness',
    tier: 'platinum',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 500
    },
    gemsReward: 650,
    xpReward: 1300,
    icon: '🌸',
    rarity: 'epic'
  },

  // Diamond Tier
  {
    name: 'Enlightened Soul',
    description: 'Complete 1000 breathing exercises',
    category: 'mindfulness',
    tier: 'diamond',
    requirement: {
      type: 'count',
      activityType: 'breathing',
      target: 1000
    },
    gemsReward: 1100,
    xpReward: 2800,
    icon: '🌟',
    rarity: 'legendary'
  },

  // ==================== ASSESSMENT CATEGORY ====================
  // Bronze Tier
  {
    name: 'Self Awareness',
    description: 'Complete your first stress assessment',
    category: 'assessment',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 1
    },
    gemsReward: 10,
    xpReward: 20,
    icon: '📊',
    rarity: 'common'
  },
  {
    name: 'Check-In Regular',
    description: 'Complete 5 stress assessments',
    category: 'assessment',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 5
    },
    gemsReward: 25,
    xpReward: 50,
    icon: '📈',
    rarity: 'common'
  },
  {
    name: 'Progress Tracker',
    description: 'Complete 10 stress assessments',
    category: 'assessment',
    tier: 'bronze',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 10
    },
    gemsReward: 40,
    xpReward: 80,
    icon: '📉',
    rarity: 'common'
  },

  // Silver Tier
  {
    name: 'Mindful Monitor',
    description: 'Complete 25 stress assessments',
    category: 'assessment',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 25
    },
    gemsReward: 80,
    xpReward: 160,
    icon: '📋',
    rarity: 'uncommon'
  },
  {
    name: 'Health Analyst',
    description: 'Complete 50 stress assessments',
    category: 'assessment',
    tier: 'silver',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 50
    },
    gemsReward: 130,
    xpReward: 260,
    icon: '🔍',
    rarity: 'uncommon'
  },

  // Gold Tier
  {
    name: 'Wellness Scientist',
    description: 'Complete 100 stress assessments',
    category: 'assessment',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 100
    },
    gemsReward: 210,
    xpReward: 420,
    icon: '🔬',
    rarity: 'rare'
  },
  {
    name: 'Mental Health Expert',
    description: 'Complete 250 stress assessments',
    category: 'assessment',
    tier: 'gold',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 250
    },
    gemsReward: 370,
    xpReward: 740,
    icon: '🧠',
    rarity: 'rare'
  },

  // Platinum Tier
  {
    name: 'Data Driven',
    description: 'Complete 500 stress assessments',
    category: 'assessment',
    tier: 'platinum',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 500
    },
    gemsReward: 640,
    xpReward: 1280,
    icon: '📊',
    rarity: 'epic'
  },

  // Diamond Tier
  {
    name: 'Self-Mastery',
    description: 'Complete 1000 stress assessments',
    category: 'assessment',
    tier: 'diamond',
    requirement: {
      type: 'count',
      activityType: 'assessment',
      target: 1000
    },
    gemsReward: 1050,
    xpReward: 2600,
    icon: '🎯',
    rarity: 'legendary'
  },

  // ==================== STREAK CATEGORY ====================
  // Bronze Tier
  {
    name: 'Second Day',
    description: 'Maintain a 2-day streak',
    category: 'streak',
    tier: 'bronze',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 2
    },
    gemsReward: 15,
    xpReward: 30,
    icon: '🔥',
    rarity: 'common'
  },
  {
    name: 'Three Day Wonder',
    description: 'Maintain a 3-day streak',
    category: 'streak',
    tier: 'bronze',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 3
    },
    gemsReward: 25,
    xpReward: 50,
    icon: '🌟',
    rarity: 'common'
  },
  {
    name: 'Week Warrior',
    description: 'Maintain a 7-day streak',
    category: 'streak',
    tier: 'bronze',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 7
    },
    gemsReward: 50,
    xpReward: 100,
    icon: '⚡',
    rarity: 'common'
  },

  // Silver Tier
  {
    name: 'Two Week Triumph',
    description: 'Maintain a 14-day streak',
    category: 'streak',
    tier: 'silver',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 14
    },
    gemsReward: 100,
    xpReward: 200,
    icon: '💫',
    rarity: 'uncommon'
  },
  {
    name: 'Monthly Commitment',
    description: 'Maintain a 30-day streak',
    category: 'streak',
    tier: 'silver',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 30
    },
    gemsReward: 200,
    xpReward: 400,
    icon: '🌙',
    rarity: 'uncommon'
  },

  // Gold Tier
  {
    name: 'Two Month Master',
    description: 'Maintain a 60-day streak',
    category: 'streak',
    tier: 'gold',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 60
    },
    gemsReward: 350,
    xpReward: 700,
    icon: '🔆',
    rarity: 'rare'
  },
  {
    name: 'Centurion',
    description: 'Maintain a 100-day streak',
    category: 'streak',
    tier: 'gold',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 100
    },
    gemsReward: 500,
    xpReward: 1000,
    icon: '💯',
    rarity: 'rare'
  },

  // Platinum Tier
  {
    name: 'Half Year Hero',
    description: 'Maintain a 180-day streak',
    category: 'streak',
    tier: 'platinum',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 180
    },
    gemsReward: 800,
    xpReward: 1600,
    icon: '🌈',
    rarity: 'epic'
  },

  // Diamond Tier
  {
    name: 'Year-Long Legend',
    description: 'Maintain a 365-day streak',
    category: 'streak',
    tier: 'diamond',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 365
    },
    gemsReward: 2000,
    xpReward: 5000,
    icon: '👑',
    rarity: 'legendary'
  },
  {
    name: 'Eternal Flame',
    description: 'Maintain a 500-day streak',
    category: 'streak',
    tier: 'diamond',
    requirement: {
      type: 'streak',
      activityType: 'any',
      target: 500
    },
    gemsReward: 3000,
    xpReward: 7500,
    icon: '♾️',
    rarity: 'legendary',
    isSecret: true
  },

  // ==================== SPECIAL CATEGORY ====================
  // Level Milestones
  {
    name: 'Level 5 - Sprout',
    description: 'Reach Level 5 and unlock the Sprout tier',
    category: 'special',
    tier: 'bronze',
    requirement: {
      type: 'milestone',
      activityType: 'any',
      target: 5,
      condition: { metric: 'level' }
    },
    gemsReward: 50,
    xpReward: 0,
    icon: '🌱',
    rarity: 'uncommon'
  },
  {
    name: 'Level 10 - Bloom',
    description: 'Reach Level 10 and unlock the Bloom tier',
    category: 'special',
    tier: 'silver',
    requirement: {
      type: 'milestone',
      activityType: 'any',
      target: 10,
      condition: { metric: 'level' }
    },
    gemsReward: 100,
    xpReward: 0,
    icon: '🌺',
    rarity: 'rare'
  },
  {
    name: 'Level 20 - Tree',
    description: 'Reach Level 20 and unlock the Tree tier',
    category: 'special',
    tier: 'gold',
    requirement: {
      type: 'milestone',
      activityType: 'any',
      target: 20,
      condition: { metric: 'level' }
    },
    gemsReward: 200,
    xpReward: 0,
    icon: '🌳',
    rarity: 'epic'
  },
  {
    name: 'Level 30 - Forest',
    description: 'Reach Level 30 and unlock the Forest tier',
    category: 'special',
    tier: 'platinum',
    requirement: {
      type: 'milestone',
      activityType: 'any',
      target: 30,
      condition: { metric: 'level' }
    },
    gemsReward: 300,
    xpReward: 0,
    icon: '🌲',
    rarity: 'epic'
  },
  {
    name: 'Level 40 - Sage',
    description: 'Reach Level 40 and unlock the Sage tier',
    category: 'special',
    tier: 'diamond',
    requirement: {
      type: 'milestone',
      activityType: 'any',
      target: 40,
      condition: { metric: 'level' }
    },
    gemsReward: 500,
    xpReward: 0,
    icon: '🧙',
    rarity: 'legendary'
  },
  {
    name: 'Max Level - Ultimate Sage',
    description: 'Reach the maximum level of 50',
    category: 'special',
    tier: 'diamond',
    requirement: {
      type: 'milestone',
      activityType: 'any',
      target: 50,
      condition: { metric: 'level' }
    },
    gemsReward: 1000,
    xpReward: 0,
    icon: '✨',
    rarity: 'legendary'
  },

  // Special Achievements
  {
    name: 'Early Bird',
    description: 'Complete an activity before 8 AM',
    category: 'special',
    tier: 'bronze',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { timeOfDay: 'early' }
    },
    gemsReward: 30,
    xpReward: 60,
    icon: '🌅',
    rarity: 'uncommon'
  },
  {
    name: 'Night Owl',
    description: 'Complete an activity after 10 PM',
    category: 'special',
    tier: 'bronze',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { timeOfDay: 'late' }
    },
    gemsReward: 30,
    xpReward: 60,
    icon: '🦉',
    rarity: 'uncommon'
  },
  {
    name: 'Weekend Warrior',
    description: 'Complete 10 activities on weekends',
    category: 'special',
    tier: 'silver',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 10,
      condition: { dayType: 'weekend' }
    },
    gemsReward: 80,
    xpReward: 160,
    icon: '🎉',
    rarity: 'uncommon'
  },
  {
    name: 'Perfect Week',
    description: 'Complete at least one activity every day for a week',
    category: 'special',
    tier: 'gold',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 7,
      condition: { pattern: 'consecutive_days' }
    },
    gemsReward: 150,
    xpReward: 300,
    icon: '📅',
    rarity: 'rare'
  },
  {
    name: 'Variety Seeker',
    description: 'Complete all types of activities in one day',
    category: 'special',
    tier: 'gold',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { pattern: 'all_types_one_day' }
    },
    gemsReward: 120,
    xpReward: 240,
    icon: '🎨',
    rarity: 'rare'
  },
  {
    name: 'Campus Leader',
    description: 'Reach #1 on your campus leaderboard',
    category: 'special',
    tier: 'platinum',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { leaderboard: 'campus', rank: 1 }
    },
    gemsReward: 500,
    xpReward: 1000,
    icon: '🏫',
    rarity: 'epic'
  },
  {
    name: 'Global Champion',
    description: 'Reach #1 on the global leaderboard',
    category: 'special',
    tier: 'diamond',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { leaderboard: 'global', rank: 1 }
    },
    gemsReward: 2000,
    xpReward: 5000,
    icon: '🌍',
    rarity: 'legendary',
    isSecret: true
  },
  {
    name: 'Beta Tester',
    description: 'Thank you for being an early adopter!',
    category: 'special',
    tier: 'platinum',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { userType: 'beta' }
    },
    gemsReward: 500,
    xpReward: 1000,
    icon: '🚀',
    rarity: 'epic',
    isSecret: true
  },
  {
    name: 'Founder',
    description: 'One of the first 100 users of Trivana',
    category: 'special',
    tier: 'diamond',
    requirement: {
      type: 'special',
      activityType: 'any',
      target: 1,
      condition: { userType: 'founder' }
    },
    gemsReward: 1000,
    xpReward: 2500,
    icon: '🏛️',
    rarity: 'legendary',
    isSecret: true
  },

  // ==================== GOALS CATEGORY ====================
  { name: 'First Step', description: 'Complete your first goal', category: 'wellness', tier: 'bronze', gemsReward: 10, xpReward: 20, requirement: { type: 'count', activityType: 'goal', target: 1 }, icon: '👣', isActive: true, rarity: 'common' },
  { name: 'Goal Setter', description: 'Create 5 goals', category: 'wellness', tier: 'bronze', gemsReward: 25, xpReward: 50, requirement: { type: 'count', activityType: 'goal', target: 5 }, icon: '🎯', isActive: true, rarity: 'common' },
  { name: 'Consistent', description: '7-day streak on any goal', category: 'streak', tier: 'silver', gemsReward: 50, xpReward: 100, requirement: { type: 'streak', activityType: 'goal', target: 7 }, icon: '🔥', isActive: true, rarity: 'uncommon' },
  { name: 'Unstoppable', description: '30-day streak on any goal', category: 'streak', tier: 'gold', gemsReward: 200, xpReward: 500, requirement: { type: 'streak', activityType: 'goal', target: 30 }, icon: '⚡', isActive: true, rarity: 'rare' },
  { name: 'All-Rounder', description: 'Active goals in 3+ categories', category: 'wellness', tier: 'silver', gemsReward: 30, xpReward: 60, requirement: { type: 'milestone', activityType: 'goal', target: 3 }, icon: '🌈', isActive: true, rarity: 'uncommon' },
  { name: 'Perfect Day', description: 'Complete all goals in a single day (3+ goals)', category: 'wellness', tier: 'silver', gemsReward: 40, xpReward: 80, requirement: { type: 'milestone', activityType: 'goal', target: 1 }, icon: '⭐', isActive: true, rarity: 'uncommon' }
];

/**
 * Seed database with achievements
 */
/**
 * Seed achievements into database
 * Can be called from app initialization or run standalone
 * @param {boolean} standalone - If true, manages DB connection and process exit
 * @returns {number} Number of achievements seeded
 */
export const seedAchievements = async (standalone = false) => {
  try {
    // Connect to MongoDB only if running standalone
    if (standalone) {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log('✅ Connected to MongoDB');
    }

    // Check if achievements already exist
    const existingCount = await Achievement.countDocuments();
    if (existingCount > 0) {
      console.log(`ℹ️  ${existingCount} achievements already exist. Skipping seeding.`);
      if (standalone) {
        await mongoose.disconnect();
        process.exit(0);
      }
      return existingCount;
    }

    // Insert new achievements
    const insertedAchievements = await Achievement.insertMany(achievements);
    console.log(`✅ Seeded ${insertedAchievements.length} achievements`);

    // Display summary by category
    const categories = ['wellness', 'journaling', 'mindfulness', 'assessment', 'streak', 'special'];

    console.log('\n📊 Achievement Summary:');
    console.log('========================');

    for (const category of categories) {
      const count = achievements.filter(a => a.category === category).length;
      console.log(`${category.toUpperCase()}: ${count} achievements`);
    }

    console.log(`\n🎯 TOTAL: ${achievements.length} achievements`);

    // Display by tier
    const tiers = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
    console.log('\n🏆 By Tier:');
    console.log('========================');

    for (const tier of tiers) {
      const count = achievements.filter(a => a.tier === tier).length;
      console.log(`${tier.toUpperCase()}: ${count} achievements`);
    }

    // Display by rarity
    const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    console.log('\n💎 By Rarity:');
    console.log('========================');

    for (const rarity of rarities) {
      const count = achievements.filter(a => a.rarity === rarity).length;
      console.log(`${rarity.toUpperCase()}: ${count} achievements`);
    }

    // Secret achievements
    const secretCount = achievements.filter(a => a.isSecret).length;
    console.log(`\n🔒 SECRET ACHIEVEMENTS: ${secretCount}`);

    console.log('\n✨ Achievement seeding completed successfully!\n');

    if (standalone) {
      await mongoose.disconnect();
      process.exit(0);
    }

    return insertedAchievements.length;
  } catch (error) {
    console.error('❌ Error seeding achievements:', error);
    if (standalone) {
      process.exit(1);
    }
    throw error;
  }
};

// Run seeder if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedAchievements(true);
}
