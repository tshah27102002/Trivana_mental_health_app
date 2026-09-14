/**
 * Mood Check Service
 * Manages daily mood check-in timing and state
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_MOOD_CHECK_KEY = 'last_mood_check_time';
const MOOD_CHECK_INTERVAL = 12 * 60 * 60 * 1000; // 12 hours in milliseconds

class MoodCheckService {
  /**
   * Check if mood popup should be shown
   * Shows if:
   * - First time opening app
   * - Last check was more than 12 hours ago
   */
  async shouldShowMoodCheck(): Promise<boolean> {
    try {
      const lastCheckStr = await AsyncStorage.getItem(LAST_MOOD_CHECK_KEY);

      // First time - show popup
      if (!lastCheckStr) {
        return true;
      }

      const lastCheck = parseInt(lastCheckStr, 10);
      const now = Date.now();
      const timeSinceLastCheck = now - lastCheck;

      // Show if more than 12 hours
      return timeSinceLastCheck >= MOOD_CHECK_INTERVAL;
    } catch (error) {
      console.error('Error checking mood check status:', error);
      return false;
    }
  }

  /**
   * Record that mood check was completed
   */
  async recordMoodCheck(): Promise<void> {
    try {
      const now = Date.now().toString();
      await AsyncStorage.setItem(LAST_MOOD_CHECK_KEY, now);
    } catch (error) {
      console.error('Error recording mood check:', error);
    }
  }

  /**
   * Get time until next mood check (in milliseconds)
   */
  async getTimeUntilNextCheck(): Promise<number> {
    try {
      const lastCheckStr = await AsyncStorage.getItem(LAST_MOOD_CHECK_KEY);

      if (!lastCheckStr) {
        return 0; // Ready now
      }

      const lastCheck = parseInt(lastCheckStr, 10);
      const now = Date.now();
      const timeSinceLastCheck = now - lastCheck;
      const timeRemaining = MOOD_CHECK_INTERVAL - timeSinceLastCheck;

      return Math.max(0, timeRemaining);
    } catch (error) {
      console.error('Error calculating time until next check:', error);
      return 0;
    }
  }

  /**
   * Reset mood check (for testing purposes)
   */
  async resetMoodCheck(): Promise<void> {
    try {
      await AsyncStorage.removeItem(LAST_MOOD_CHECK_KEY);
    } catch (error) {
      console.error('Error resetting mood check:', error);
    }
  }

  /**
   * Get last mood check time
   */
  async getLastCheckTime(): Promise<Date | null> {
    try {
      const lastCheckStr = await AsyncStorage.getItem(LAST_MOOD_CHECK_KEY);

      if (!lastCheckStr) {
        return null;
      }

      return new Date(parseInt(lastCheckStr, 10));
    } catch (error) {
      console.error('Error getting last check time:', error);
      return null;
    }
  }
}

export default new MoodCheckService();
