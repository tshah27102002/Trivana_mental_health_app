// src/services/GoalNotificationService.ts
import { Platform } from 'react-native';
import { ANIMAL_NUDGE_MESSAGES } from '../config/goalTemplates';

const CHANNEL_ID = 'goals-reminders';
const MORNING_NOTIFICATION_ID = 'goal-morning-reminder';
const EVENING_NOTIFICATION_ID = 'goal-evening-nudge';
const INACTIVITY_NOTIFICATION_ID = 'goal-inactivity-nudge';

// Lazy-load notifee to avoid crash if native module isn't linked yet
let _notifee: any = null;
let _TriggerType: any = null;
let _RepeatFrequency: any = null;
let _AndroidImportance: any = null;
let _AuthorizationStatus: any = null;
let _notifeeAvailable = false;

function loadNotifee(): boolean {
  if (_notifee !== null) return _notifeeAvailable;
  try {
    const mod = require('@notifee/react-native');
    _notifee = mod.default;
    _TriggerType = mod.TriggerType;
    _RepeatFrequency = mod.RepeatFrequency;
    _AndroidImportance = mod.AndroidImportance;
    _AuthorizationStatus = mod.AuthorizationStatus;
    _notifeeAvailable = true;
    console.log('[GoalNotifications] notifee native module loaded');
  } catch (error) {
    _notifee = false; // mark as attempted
    _notifeeAvailable = false;
    console.warn('[GoalNotifications] notifee not available — notifications disabled. Rebuild native app to enable.');
  }
  return _notifeeAvailable;
}

class GoalNotificationService {
  private channelCreated = false;

  /**
   * Request notification permissions (required for iOS, Android 13+)
   * Returns true if granted.
   */
  async requestPermission(): Promise<boolean> {
    if (!loadNotifee()) return false;
    try {
      const settings = await _notifee.requestPermission();
      return settings.authorizationStatus >= _AuthorizationStatus.AUTHORIZED;
    } catch (error) {
      console.warn('[GoalNotifications] Permission request failed:', error);
      return false;
    }
  }

  /**
   * Ensure Android notification channel exists.
   */
  private async ensureChannel(): Promise<boolean> {
    if (!loadNotifee()) return false;
    if (this.channelCreated) return true;
    try {
      await _notifee.createChannel({
        id: CHANNEL_ID,
        name: 'Goal Reminders',
        description: 'Morning reminders and evening nudges for your daily goals',
        importance: _AndroidImportance.HIGH,
        vibration: true,
      });
      this.channelCreated = true;
      return true;
    } catch (error) {
      console.warn('[GoalNotifications] Channel creation failed:', error);
      return false;
    }
  }

  /**
   * Schedule a daily morning reminder at the user's chosen time.
   */
  async scheduleMorningReminder(goalCount: number, reminderTime: string = '08:00'): Promise<void> {
    if (!(await this.ensureChannel())) return;

    try {
      await _notifee.cancelTriggerNotification(MORNING_NOTIFICATION_ID);

      if (goalCount === 0) return;

      const [hours, minutes] = reminderTime.split(':').map(Number);
      const triggerDate = new Date();
      triggerDate.setHours(hours, minutes, 0, 0);

      // If the time already passed today, schedule for tomorrow
      if (triggerDate.getTime() <= Date.now()) {
        triggerDate.setDate(triggerDate.getDate() + 1);
      }

      const trigger = {
        type: _TriggerType.TIMESTAMP,
        timestamp: triggerDate.getTime(),
        repeatFrequency: _RepeatFrequency.DAILY,
      };

      await _notifee.createTriggerNotification(
        {
          id: MORNING_NOTIFICATION_ID,
          title: '🌅 Good morning!',
          body: `You have ${goalCount} goal${goalCount !== 1 ? 's' : ''} to work on today. Let's make it count!`,
          android: {
            channelId: CHANNEL_ID,
            pressAction: { id: 'default' },
            smallIcon: 'ic_launcher',
          },
          ios: {
            sound: 'default',
          },
        },
        trigger,
      );

      console.log(`[GoalNotifications] Morning reminder scheduled at ${reminderTime} for ${goalCount} goals`);
    } catch (error) {
      console.warn('[GoalNotifications] Failed to schedule morning reminder:', error);
    }
  }

  /**
   * Schedule an evening nudge if there are incomplete goals.
   * Fires at 8:00 PM daily.
   */
  async scheduleEveningNudge(incompleteCount: number): Promise<void> {
    if (!(await this.ensureChannel())) return;

    try {
      await _notifee.cancelTriggerNotification(EVENING_NOTIFICATION_ID);

      if (incompleteCount === 0) return;

      const triggerDate = new Date();
      triggerDate.setHours(20, 0, 0, 0);

      if (triggerDate.getTime() <= Date.now()) {
        triggerDate.setDate(triggerDate.getDate() + 1);
      }

      const nudge = ANIMAL_NUDGE_MESSAGES[Math.floor(Math.random() * ANIMAL_NUDGE_MESSAGES.length)];

      const trigger = {
        type: _TriggerType.TIMESTAMP,
        timestamp: triggerDate.getTime(),
        repeatFrequency: _RepeatFrequency.DAILY,
      };

      await _notifee.createTriggerNotification(
        {
          id: EVENING_NOTIFICATION_ID,
          title: `${nudge.emoji} Don't forget your goals!`,
          body: `You have ${incompleteCount} goal${incompleteCount !== 1 ? 's' : ''} left today. ${nudge.message}`,
          android: {
            channelId: CHANNEL_ID,
            pressAction: { id: 'default' },
            smallIcon: 'ic_launcher',
          },
          ios: {
            sound: 'default',
          },
        },
        trigger,
      );

      console.log(`[GoalNotifications] Evening nudge scheduled for ${incompleteCount} incomplete goals`);
    } catch (error) {
      console.warn('[GoalNotifications] Failed to schedule evening nudge:', error);
    }
  }

  /**
   * Send an immediate inactivity nudge with a random animal emoji message.
   */
  async sendInactivityNudge(): Promise<void> {
    if (!(await this.ensureChannel())) return;

    try {
      const nudge = ANIMAL_NUDGE_MESSAGES[Math.floor(Math.random() * ANIMAL_NUDGE_MESSAGES.length)];

      await _notifee.displayNotification({
        id: INACTIVITY_NOTIFICATION_ID,
        title: `${nudge.emoji} Hey there!`,
        body: nudge.message,
        android: {
          channelId: CHANNEL_ID,
          pressAction: { id: 'default' },
          smallIcon: 'ic_launcher',
        },
        ios: {
          sound: 'default',
        },
      });

      console.log(`[GoalNotifications] Inactivity nudge sent: ${nudge.emoji} ${nudge.message}`);
    } catch (error) {
      console.warn('[GoalNotifications] Failed to send inactivity nudge:', error);
    }
  }

  /**
   * Update notifications after a goal state change.
   */
  async updateNotifications(totalGoals: number, incompleteGoals: number, reminderTime: string = '08:00'): Promise<void> {
    if (!loadNotifee()) return;
    await this.scheduleMorningReminder(totalGoals, reminderTime);
    await this.scheduleEveningNudge(incompleteGoals);
  }

  /**
   * Cancel all goal-related notifications.
   */
  async cancelAll(): Promise<void> {
    if (!loadNotifee()) return;
    try {
      await _notifee.cancelTriggerNotification(MORNING_NOTIFICATION_ID);
      await _notifee.cancelTriggerNotification(EVENING_NOTIFICATION_ID);
      await _notifee.cancelNotification(INACTIVITY_NOTIFICATION_ID);
      console.log('[GoalNotifications] All notifications cancelled');
    } catch (error) {
      console.warn('[GoalNotifications] Failed to cancel notifications:', error);
    }
  }
}

export const goalNotificationService = new GoalNotificationService();
