/**
 * PERMISSION MANAGER
 * Centralized permission management for ML data collection
 * Handles all permissions needed for the app
 */

import { Platform, PermissionsAndroid, Linking, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { check, request, PERMISSIONS, RESULTS, openSettings } from 'react-native-permissions';

export interface PermissionStatus {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
}

export interface AllPermissionsStatus {
  location: PermissionStatus;
  locationAlways: PermissionStatus;
  activityRecognition: PermissionStatus;
  callLog: PermissionStatus;
  usageStats: PermissionStatus;
  healthKit: PermissionStatus;
  allGranted: boolean;
  criticalGranted: boolean;
}

/**
 * Aggregated reliability status for background collection. The dashboard's
 * "Background Reliability Setup" card uses this to render a checklist.
 */
export interface BackgroundReliabilityStatus {
  postNotifications: PermissionStatus;
  locationAlways: PermissionStatus;
  activityRecognition: PermissionStatus;
  usageStats: PermissionStatus;
  healthKit: PermissionStatus;
  batteryOptimizationConfirmed: boolean;
  ready: boolean;
}

const BATTERY_OPT_CONFIRMED_KEY = 'bg_battery_optimization_confirmed_v1';

class PermissionManager {
  private static instance: PermissionManager;

  private constructor() {}

  static getInstance(): PermissionManager {
    if (!PermissionManager.instance) {
      PermissionManager.instance = new PermissionManager();
    }
    return PermissionManager.instance;
  }

  /**
   * Check all required permissions
   */
  async checkAllPermissions(): Promise<AllPermissionsStatus> {
    const [location, locationAlways, activityRecognition, callLog, usageStats, healthKit] = await Promise.all([
      this.checkLocationPermission(),
      this.checkLocationAlwaysPermission(),
      this.checkActivityRecognitionPermission(),
      this.checkCallLogPermission(),
      this.checkUsageStatsPermission(),
      this.checkHealthKitPermission(),
    ]);

    // Critical permissions: location + activity recognition
    const criticalGranted = location.granted && activityRecognition.granted;

    // All permissions granted
    const allGranted = Platform.OS === 'android'
      ? location.granted && locationAlways.granted && activityRecognition.granted && callLog.granted && usageStats.granted
      : location.granted && locationAlways.granted && activityRecognition.granted && healthKit.granted;

    return {
      location,
      locationAlways,
      activityRecognition,
      callLog,
      usageStats,
      healthKit,
      allGranted,
      criticalGranted,
    };
  }

  /**
   * Request all permissions in sequence
   */
  async requestAllPermissions(): Promise<AllPermissionsStatus> {
    console.log('\n🔐 ═══════════════════════════════════════════════════════');
    console.log('🔐 REQUESTING ALL PERMISSIONS');
    console.log('🔐 ═══════════════════════════════════════════════════════\n');

    // 1. Location (foreground)
    const location = await this.requestLocationPermission();

    // 2. Location (background/always) - only if foreground granted
    let locationAlways: PermissionStatus;
    if (location.granted) {
      locationAlways = await this.requestLocationAlwaysPermission();
    } else {
      locationAlways = { granted: false, canAskAgain: false, status: 'denied' };
    }

    // 3. Activity Recognition
    const activityRecognition = await this.requestActivityRecognitionPermission();

    // 4. Call log (Android only)
    const callLog = await this.requestCallLogPermission();

    // 5. Usage stats (Android only - requires Settings)
    const usageStats = await this.requestUsageStatsPermission();

    // 6. HealthKit (iOS only)
    const healthKit = await this.requestHealthKitPermission();

    const criticalGranted = location.granted && activityRecognition.granted;
    const allGranted = Platform.OS === 'android'
      ? location.granted && locationAlways.granted && activityRecognition.granted && callLog.granted && usageStats.granted
      : location.granted && locationAlways.granted && activityRecognition.granted && healthKit.granted;

    console.log('\n✅ Permission request complete');
    console.log('   Critical permissions: ' + (criticalGranted ? 'GRANTED' : 'DENIED'));
    console.log('   All permissions: ' + (allGranted ? 'GRANTED' : 'PARTIALLY GRANTED') + '\n');

    return {
      location,
      locationAlways,
      activityRecognition,
      callLog,
      usageStats,
      healthKit,
      allGranted,
      criticalGranted,
    };
  }

  // ==================== LOCATION PERMISSIONS ====================

  async checkLocationPermission(): Promise<PermissionStatus> {
    try {
      const permission = Platform.OS === 'android'
        ? PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION
        : PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;

      const result = await check(permission);

      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        status: result,
      };
    } catch (error) {
      console.error('❌ Error checking location permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async requestLocationPermission(): Promise<PermissionStatus> {
    try {
      console.log('📍 Requesting location permission (foreground)...');

      const permission = Platform.OS === 'android'
        ? PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION
        : PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;

      const result = await request(permission);

      console.log('   Result: ' + result);

      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        status: result,
      };
    } catch (error) {
      console.error('❌ Error requesting location permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async checkLocationAlwaysPermission(): Promise<PermissionStatus> {
    try {
      const permission = Platform.OS === 'android'
        ? PERMISSIONS.ANDROID.ACCESS_BACKGROUND_LOCATION
        : PERMISSIONS.IOS.LOCATION_ALWAYS;

      const result = await check(permission);

      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        status: result,
      };
    } catch (error) {
      console.error('❌ Error checking background location permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async requestLocationAlwaysPermission(): Promise<PermissionStatus> {
    try {
      console.log('📍 Requesting location permission (background/always)...');

      const permission = Platform.OS === 'android'
        ? PERMISSIONS.ANDROID.ACCESS_BACKGROUND_LOCATION
        : PERMISSIONS.IOS.LOCATION_ALWAYS;

      const result = await request(permission);

      console.log('   Result: ' + result);

      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        status: result,
      };
    } catch (error) {
      console.error('❌ Error requesting background location permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  // ==================== ACTIVITY RECOGNITION PERMISSION ====================

  async checkActivityRecognitionPermission(): Promise<PermissionStatus> {
    try {
      const permission = Platform.OS === 'android'
        ? PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION
        : PERMISSIONS.IOS.MOTION;

      const result = await check(permission);

      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        status: result,
      };
    } catch (error) {
      console.error('❌ Error checking activity recognition permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async requestActivityRecognitionPermission(): Promise<PermissionStatus> {
    try {
      console.log('🏃 Requesting activity recognition permission...');

      const permission = Platform.OS === 'android'
        ? PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION
        : PERMISSIONS.IOS.MOTION;

      const result = await request(permission);

      console.log('   Result: ' + result);

      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        status: result,
      };
    } catch (error) {
      console.error('❌ Error requesting activity recognition permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  // ==================== CALL LOG PERMISSION (Android only) ====================

  async checkCallLogPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }

    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.READ_CALL_LOG
      );

      return {
        granted,
        canAskAgain: true,
        status: granted ? 'granted' : 'denied',
      };
    } catch (error) {
      console.error('❌ Error checking call log permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async requestCallLogPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      console.log('📱 Call log: Not available on iOS');
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }

    try {
      console.log('📱 Requesting call log permission...');

      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
        PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      ]);

      const callLogGranted = granted[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG] ===
        PermissionsAndroid.RESULTS.GRANTED;

      console.log('   Result: ' + (callLogGranted ? 'GRANTED' : 'DENIED'));

      return {
        granted: callLogGranted,
        canAskAgain: true,
        status: callLogGranted ? 'granted' : 'denied',
      };
    } catch (error) {
      console.error('❌ Error requesting call log permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  // ==================== USAGE STATS PERMISSION (Android only) ====================

  async checkUsageStatsPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }

    try {
      // Try to import usage stats module
      const usageStatsModule = require('@justdice/react-native-usage-stats');
      const hasPermission = await usageStatsModule.checkForPermission();

      return {
        granted: hasPermission,
        canAskAgain: true,
        status: hasPermission ? 'granted' : 'denied',
      };
    } catch (error) {
      console.warn('⚠️  Usage stats library not available:', error);
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }
  }

  async requestUsageStatsPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      console.log('📊 Usage stats: Not available on iOS');
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }

    try {
      console.log('📊 Requesting usage stats permission...');

      const usageStatsModule = require('@justdice/react-native-usage-stats');

      return new Promise((resolve) => {
        Alert.alert(
          'Usage Stats Permission',
          'To track phone usage patterns for mental health insights, we need access to usage statistics.\n\nPlease enable "Trivana" in the Usage Access settings.',
          [
            {
              text: 'Cancel',
              style: 'cancel',
              onPress: () => {
                console.log('   User cancelled');
                resolve({ granted: false, canAskAgain: true, status: 'denied' });
              },
            },
            {
              text: 'Open Settings',
              onPress: async () => {
                try {
                  // Pass package name to avoid NullPointerException
                  await usageStatsModule.showUsageAccessSettings('com.trivana');

                  // Wait a bit for user to grant permission
                  setTimeout(async () => {
                    const hasPermission = await usageStatsModule.checkForPermission();
                    console.log('   Result: ' + (hasPermission ? 'GRANTED' : 'DENIED'));

                    resolve({
                      granted: hasPermission,
                      canAskAgain: true,
                      status: hasPermission ? 'granted' : 'denied',
                    });
                  }, 1000);
                } catch (error) {
                  console.error('   Error opening settings:', error);
                  resolve({ granted: false, canAskAgain: true, status: 'error' });
                }
              },
            },
          ]
        );
      });
    } catch (error) {
      console.warn('⚠️  Usage stats library not available:', error);
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }
  }

  // ==================== HEALTHKIT PERMISSION (iOS only) ====================

  async checkHealthKitPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'ios') {
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }

    try {
      // HealthKit doesn't have a check method, assume we need to request
      return { granted: false, canAskAgain: true, status: 'not_determined' };
    } catch (error) {
      console.error('❌ Error checking HealthKit permission:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async requestHealthKitPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'ios') {
      console.log('💚 HealthKit: Not available on Android');
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }

    try {
      console.log('💚 Requesting HealthKit permission...');

      const AppleHealthKit = require('react-native-health').default;

      return new Promise((resolve) => {
        const permissions = {
          permissions: {
            read: ['SleepAnalysis'],
          },
        };

        AppleHealthKit.initHealthKit(permissions, (err: any) => {
          if (err) {
            console.log('   Result: DENIED');
            resolve({ granted: false, canAskAgain: false, status: 'denied' });
          } else {
            console.log('   Result: GRANTED');
            resolve({ granted: true, canAskAgain: false, status: 'granted' });
          }
        });
      });
    } catch (error) {
      console.warn('⚠️  HealthKit library not available:', error);
      return { granted: false, canAskAgain: false, status: 'unavailable' };
    }
  }

  // ==================== UTILITY METHODS ====================

  /**
   * Open app settings
   */
  async openAppSettings(): Promise<void> {
    try {
      await openSettings();
    } catch (error) {
      console.error('❌ Error opening settings:', error);

      // Fallback to Linking
      if (Platform.OS === 'ios') {
        Linking.openURL('app-settings:');
      } else {
        Linking.openSettings();
      }
    }
  }

  /**
   * Show permission rationale
   */
  showPermissionRationale(
    title: string,
    message: string,
    onConfirm: () => void,
    onCancel?: () => void
  ): void {
    Alert.alert(
      title,
      message,
      [
        {
          text: 'Cancel',
          style: 'cancel',
          onPress: onCancel,
        },
        {
          text: 'Continue',
          onPress: onConfirm,
        },
      ]
    );
  }

  // ==================== POST_NOTIFICATIONS (Android 13+) ====================

  /**
   * Android 13+ requires explicit POST_NOTIFICATIONS for the persistent
   * foreground service notification. Without it the OS may suppress the
   * notification and aggressively throttle/kill the service.
   */
  async checkPostNotificationsPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      return { granted: true, canAskAgain: false, status: 'granted' };
    }

    const ver = typeof Platform.Version === 'number'
      ? Platform.Version
      : parseInt(String(Platform.Version), 10);
    if (ver < 33) {
      return { granted: true, canAskAgain: false, status: 'granted' };
    }

    try {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      return {
        granted,
        canAskAgain: true,
        status: granted ? 'granted' : 'denied',
      };
    } catch (error) {
      console.error('❌ Error checking POST_NOTIFICATIONS:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  async requestPostNotificationsPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      return { granted: true, canAskAgain: false, status: 'granted' };
    }

    const ver = typeof Platform.Version === 'number'
      ? Platform.Version
      : parseInt(String(Platform.Version), 10);
    if (ver < 33) {
      return { granted: true, canAskAgain: false, status: 'granted' };
    }

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      const granted = result === PermissionsAndroid.RESULTS.GRANTED;
      return {
        granted,
        canAskAgain: result !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
        status: granted ? 'granted' : 'denied',
      };
    } catch (error) {
      console.error('❌ Error requesting POST_NOTIFICATIONS:', error);
      return { granted: false, canAskAgain: false, status: 'error' };
    }
  }

  // ==================== BATTERY OPTIMIZATION (Android) ====================
  //
  // Programmatically checking the actual exemption state requires a custom
  // native module (PowerManager.isIgnoringBatteryOptimizations). Until we
  // ship one, we deep-link to the relevant Settings screen and remember the
  // user's confirmation locally so the dashboard checklist clears.

  async openBatteryOptimizationSettings(): Promise<void> {
    if (Platform.OS !== 'android') return;
    try {
      // Deep-link directly to the per-app battery setting on most OEMs.
      await Linking.openURL('package:com.trivana');
    } catch {
      try {
        await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
      } catch {
        try {
          await Linking.openSettings();
        } catch (e) {
          console.warn('[PermissionManager] openBatteryOptimizationSettings fallback failed:', e);
        }
      }
    }
  }

  async isBatteryOptimizationConfirmed(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    try {
      const v = await AsyncStorage.getItem(BATTERY_OPT_CONFIRMED_KEY);
      return v === 'true';
    } catch {
      return false;
    }
  }

  async markBatteryOptimizationConfirmed(confirmed: boolean): Promise<void> {
    try {
      await AsyncStorage.setItem(BATTERY_OPT_CONFIRMED_KEY, confirmed ? 'true' : 'false');
    } catch (e) {
      console.warn('[PermissionManager] markBatteryOptimizationConfirmed error:', e);
    }
  }

  // ==================== AGGREGATE BACKGROUND RELIABILITY ====================

  /**
   * One-shot status snapshot for the dashboard's "Background Reliability"
   * checklist. `ready` is true when every requirement that *blocks* reliable
   * 15-minute snapshots is satisfied. iOS returns `ready: true` once
   * permissions are granted because the OS handles BGTaskScheduler.
   */
  async getBackgroundReliabilityStatus(): Promise<BackgroundReliabilityStatus> {
    const [postNotifications, locationAlways, activityRecognition, usageStats, healthKit, batteryConfirmed] =
      await Promise.all([
        this.checkPostNotificationsPermission(),
        this.checkLocationAlwaysPermission(),
        this.checkActivityRecognitionPermission(),
        this.checkUsageStatsPermission(),
        this.checkHealthKitPermission(),
        this.isBatteryOptimizationConfirmed(),
      ]);

    const ready = Platform.OS === 'android'
      ? postNotifications.granted &&
        locationAlways.granted &&
        activityRecognition.granted &&
        usageStats.granted &&
        batteryConfirmed
      : locationAlways.granted && activityRecognition.granted;

    return {
      postNotifications,
      locationAlways,
      activityRecognition,
      usageStats,
      healthKit,
      batteryOptimizationConfirmed: batteryConfirmed,
      ready,
    };
  }
}

export default PermissionManager.getInstance();
export { PermissionManager };
