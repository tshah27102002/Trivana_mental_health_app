import Achievement from '../models/Achievement.js';
import logger from '../config/logger.js';
import { seedAchievements } from '../seeders/achievements.seed.js';

// Initialize default achievements and other seeding functions
export const seedDatabase = async () => {
  try {
    logger.info('🌱 Starting database seeding...');

    // Seed achievements
    await seedDefaultAchievements();

    logger.info('✅ Database seeding completed successfully');
  } catch (error) {
    logger.error(`❌ Database seeding failed: ${error.message}`);
    throw error;
  }
};

const seedDefaultAchievements = async () => {
  try {
    const existingAchievements = await Achievement.countDocuments();

    if (existingAchievements > 0) {
      logger.info(`✅ Achievements already exist (${existingAchievements} achievements found), skipping seeding`);
      return;
    }

    logger.info('📦 Seeding achievements from achievements.seed.js...');
    const count = await seedAchievements();
    logger.info(`✅ Successfully seeded ${count} achievements`);
  } catch (error) {
    logger.error(`❌ Achievement seeding failed: ${error.message}`);
    // Don't throw - allow app to continue even if seeding fails
    logger.warn('⚠️  Continuing without seeded achievements');
  }
};

export default seedDatabase;