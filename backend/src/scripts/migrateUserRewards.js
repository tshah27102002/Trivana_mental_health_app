/* eslint-disable no-console */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import UserRewards from '../models/UserRewards.js';

dotenv.config();

/**
 * Migration Script: Initialize UserRewards for existing users
 * Run this once to create reward profiles for all existing users
 */

const migrateUserRewards = async () => {
  try {
    // Connect to MongoDB
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Find all users
    const users = await User.find({});
    console.log(`📊 Found ${users.length} users in database\n`);

    let createdCount = 0;
    let existingCount = 0;
    let errorCount = 0;

    for (const user of users) {
      try {
        // Check if user already has rewards
        const existingRewards = await UserRewards.findOne({ user: user._id });

        if (existingRewards) {
          console.log(`⏭️  User ${user.email} already has rewards profile`);
          existingCount++;
          continue;
        }

        // Create new rewards profile
        const rewards = await UserRewards.create({
          user: user._id,
          gems: 100, // Welcome bonus
          xp: 0,
          level: 1,
          tier: 'Seedling',
          currentStreak: 0,
          longestStreak: 0,
          lastLoginDate: new Date(),
          totalGemsEarned: 100,
          totalGemsSpent: 0,
          totalXPEarned: 0
        });

        // Update user with rewards reference
        user.rewards = rewards._id;

        // Generate friend code if missing
        if (!user.friendCode) {
          user.friendCode = await user.generateUniqueFriendCode();
        }

        await user.save();

        console.log(
          `✅ Created rewards profile for ${user.email} (${user.firstName} ${user.lastName})`
        );
        createdCount++;
      } catch (error) {
        console.error(`❌ Error creating rewards for ${user.email}:`, error.message);
        errorCount++;
      }
    }

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 MIGRATION SUMMARY');
    console.log('='.repeat(60));
    console.log(`✅ Created: ${createdCount} reward profiles`);
    console.log(`⏭️  Existing: ${existingCount} reward profiles`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(`📊 Total users: ${users.length}`);
    console.log('='.repeat(60) + '\n');

    if (createdCount > 0) {
      console.log('🎁 All new users received 100 welcome gems!');
    }

    if (errorCount === 0) {
      console.log('✨ Migration completed successfully!\n');
    } else {
      console.log('⚠️  Migration completed with some errors. Please review above.\n');
    }

    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
};

// Run migration
console.log('🚀 Starting User Rewards Migration...\n');
migrateUserRewards();
