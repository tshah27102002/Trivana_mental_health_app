/**
 * DATA COLLECTION DIAGNOSTICS
 * Helps identify why data collection is returning 0/undefined
 * Run this to see exactly what's wrong
 */

import PermissionManager from './PermissionManager';
import ImprovedActivityService from './ImprovedActivityService';
import ImprovedUnlockTracker from './ImprovedUnlockTracker';
import ImprovedLocationService from './ImprovedLocationService';
import smartSleepTracker from './smartSleepTracker';
import UnifiedMLDataCollector from './UnifiedMLDataCollector';
import { Platform } from 'react-native';

class DataCollectionDiagnostics {
  /**
   * Run complete diagnostics
   */
  static async runDiagnostics(userId: string): Promise<void> {
    console.log('\n🔍 ╔═══════════════════════════════════════════════════════╗');
    console.log('🔍 ║     DATA COLLECTION DIAGNOSTICS                       ║');
    console.log('🔍 ╚═══════════════════════════════════════════════════════╝\n');

    // 1. Check permissions
    await this.checkPermissions();

    // 2. Check service initialization
    await this.checkServiceInitialization(userId);

    // 3. Check data availability
    await this.checkDataAvailability();

    // 4. Check sensor status
    await this.checkSensorStatus();

    // 5. Recommendations
    this.provideRecommendations();

    console.log('\n🔍 ╔═══════════════════════════════════════════════════════╗');
    console.log('🔍 ║     DIAGNOSTICS COMPLETE                              ║');
    console.log('🔍 ╚═══════════════════════════════════════════════════════╝\n');
  }

  /**
   * 1. Check Permissions
   */
  private static async checkPermissions(): Promise<void> {
    console.log('1️⃣  CHECKING PERMISSIONS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const permissions = await PermissionManager.checkAllPermissions();

    console.log('📍 Location (Foreground):');
    this.logPermissionStatus(permissions.location.granted, 'CRITICAL for location features');

    console.log('\n📍 Background Location:');
    this.logPermissionStatus(permissions.locationAlways.granted, 'CRITICAL for 24/7 tracking');

    console.log('\n🏃 Activity Recognition:');
    this.logPermissionStatus(permissions.activityRecognition.granted, 'CRITICAL for physical activity');

    console.log('\n📱 Usage Stats (Android):');
    if (Platform.OS === 'android') {
      this.logPermissionStatus(permissions.usageStats.granted, 'CRITICAL for phone usage');
      if (!permissions.usageStats.granted) {
        console.log('   ⚠️  MUST enable manually:');
        console.log('      Settings → Apps → Special Access → Usage Access → Enable your app');
      }
    } else {
      console.log('   ℹ️  N/A on iOS (uses AppState)');
    }

    console.log('\n📞 Call Log (Android):');
    if (Platform.OS === 'android') {
      this.logPermissionStatus(permissions.callLog.granted, 'Optional for call features');
    } else {
      console.log('   ℹ️  N/A on iOS');
    }

    console.log('\n💚 HealthKit (iOS):');
    if (Platform.OS === 'ios') {
      this.logPermissionStatus(permissions.healthKit.granted, 'Optional for sleep data');
    } else {
      console.log('   ℹ️  N/A on Android');
    }

    console.log('\n📊 PERMISSION SUMMARY:');
    console.log(`   Critical Permissions: ${permissions.criticalGranted ? '✅ ALL GRANTED' : '❌ MISSING'}`);
    console.log(`   All Permissions: ${permissions.allGranted ? '✅ ALL GRANTED' : '⚠️  INCOMPLETE'}`);

    if (!permissions.criticalGranted) {
      console.log('\n   ❌ PROBLEM IDENTIFIED: Missing critical permissions!');
      console.log('      → This is why physical activity and location are returning 0');
    }

    console.log('\n');
  }

  /**
   * 2. Check Service Initialization
   */
  private static async checkServiceInitialization(userId: string): Promise<void> {
    console.log('2️⃣  CHECKING SERVICE INITIALIZATION');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    try {
      // Try to initialize if not already
      console.log('   🔄 Attempting to initialize UnifiedMLDataCollector...');
      await UnifiedMLDataCollector.initialize(userId);
      console.log('   ✅ UnifiedMLDataCollector initialized\n');
    } catch (error: any) {
      console.log(`   ❌ Failed to initialize: ${error.message}\n`);
    }

    // Check collection status
    const status = await UnifiedMLDataCollector.getCollectionStatus();
    console.log('📊 Collection Status:');
    console.log(`   Total Days Collected: ${status.totalDaysCollected}`);
    console.log(`   Last Collection: ${status.lastCollectionDate || 'Never'}`);
    console.log(`   Currently Collecting: ${status.isCollecting ? 'Yes' : 'No'}`);

    if (status.totalDaysCollected === 0) {
      console.log('\n   ⚠️  NO DATA COLLECTED YET');
      console.log('      → Services may be initialized but need time to accumulate data');
    }

    console.log('\n');
  }

  /**
   * 3. Check Data Availability
   */
  private static async checkDataAvailability(): Promise<void> {
    console.log('3️⃣  CHECKING RAW DATA SOURCES');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const today = this.formatDate(new Date());

    // Check Activity Service
    console.log('🏃 Physical Activity Service:');
    try {
      const activityData = await ImprovedActivityService.getDailyActivitySummary(today);
      if (activityData) {
        const totalActive = activityData.act_walking_ep_0 + activityData.act_running_ep_0 + activityData.act_on_bike_ep_0;
        console.log(`   ✅ Has data: ${totalActive} min active, ${activityData.act_still_ep_0} min still`);
      } else {
        console.log('   ❌ NO DATA');
        console.log('      Possible reasons:');
        console.log('      • Accelerometer/Gyroscope not collecting (check permissions)');
        console.log('      • Phone hasn\'t moved yet (try walking around)');
        console.log('      • Service not running in background');
      }
    } catch (error: any) {
      console.log(`   ❌ ERROR: ${error.message}`);
    }

    // Check Phone Usage
    console.log('\n📱 Phone Usage Service:');
    try {
      const startTime = new Date();
      startTime.setHours(0, 0, 0, 0);
      const endTime = new Date();
      endTime.setHours(23, 59, 59, 999);

      const metrics = await ImprovedUnlockTracker.getUnlockMetrics(startTime, endTime);
      if (metrics && metrics.unlockCount > 0) {
        console.log(`   ✅ Has data: ${metrics.unlockCount} unlocks, ${(metrics.totalScreenTime / 3600000).toFixed(1)}h screen time`);
      } else {
        console.log('   ❌ NO DATA');
        if (Platform.OS === 'android') {
          console.log('      Possible reasons:');
          console.log('      • Usage Stats permission not granted');
          console.log('      • Need to enable in: Settings → Apps → Special Access → Usage Access');
        } else {
          console.log('      Possible reasons:');
          console.log('      • AppState tracking not initialized');
          console.log('      • App needs to run in background');
        }
      }
    } catch (error: any) {
      console.log(`   ❌ ERROR: ${error.message}`);
    }

    // Check Location
    console.log('\n📍 Location Service:');
    try {
      const locationData = await ImprovedLocationService.getDailyLocationSummary(today);
      if (locationData && locationData.durations) {
        const totalHours = Object.values(locationData.durations).reduce((sum: number, val: any) => sum + (val || 0), 0);
        console.log(`   ✅ Has data: ${totalHours.toFixed(1)} hours tracked`);
      } else {
        console.log('   ❌ NO DATA');
        console.log('      Possible reasons:');
        console.log('      • Location permissions not granted');
        console.log('      • GPS not enabled');
        console.log('      • Not enough location points collected yet');
      }
    } catch (error: any) {
      console.log(`   ❌ ERROR: ${error.message}`);
    }

    // Check Sleep
    console.log('\n😴 Sleep Service:');
    try {
      const sleepData = await smartSleepTracker.detectSleepForDate(today);
      if (sleepData) {
        console.log(`   ✅ Has data: ${(sleepData.duration / 60).toFixed(1)}h sleep`);
      } else {
        console.log('   ⚠️  NO DATA (expected if same day)');
        console.log('      Reason: Sleep detection needs 24+ hours of phone usage data');
      }
    } catch (error: any) {
      console.log(`   ❌ ERROR: ${error.message}`);
    }

    console.log('\n');
  }

  /**
   * 4. Check Sensor Status
   */
  private static async checkSensorStatus(): Promise<void> {
    console.log('4️⃣  SENSOR & HARDWARE STATUS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('📱 Platform:', Platform.OS);
    console.log('📲 OS Version:', Platform.Version);

    console.log('\n⚙️  Required Sensors:');
    console.log('   • Accelerometer (for activity detection)');
    console.log('   • Gyroscope (for activity classification)');
    console.log('   • GPS (for location tracking)');

    console.log('\n💡 TIP: If sensors aren\'t working:');
    console.log('   1. Restart the app');
    console.log('   2. Check battery optimization settings');
    console.log('   3. Ensure app has background permissions');
    console.log('   4. Try moving the phone around for a few minutes');

    console.log('\n');
  }

  /**
   * 5. Provide Recommendations
   */
  private static provideRecommendations(): void {
    console.log('5️⃣  RECOMMENDATIONS');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    console.log('🎯 TO FIX THE 0/undefined DATA ISSUE:\n');

    console.log('1. ✅ GRANT ALL PERMISSIONS:');
    console.log('   Run: await PermissionManager.requestAllPermissions()');
    console.log('   Or: Check app settings and manually enable all permissions\n');

    console.log('2. 🔄 INITIALIZE DATA COLLECTION:');
    console.log('   Run: await UnifiedMLDataCollector.initialize(userId)');
    console.log('   This starts the background services\n');

    console.log('3. ⏰ WAIT FOR DATA TO ACCUMULATE:');
    console.log('   • Activity: Walk around for 5-10 minutes');
    console.log('   • Phone Usage: Use the phone normally');
    console.log('   • Location: Move between different places');
    console.log('   • Sleep: Wait 24+ hours for sleep detection\n');

    console.log('4. 🔬 TEST AGAIN:');
    console.log('   After 15-30 minutes of normal use, run:');
    console.log('   await UnifiedMLDataCollector.collectTodayFeatures()\n');

    console.log('5. 📱 ANDROID SPECIFIC - USAGE STATS:');
    console.log('   Must manually enable:');
    console.log('   Settings → Apps → Special Access → Usage Access → Your App → Enable\n');

    console.log('6. 🍎 iOS SPECIFIC - BACKGROUND:');
    console.log('   Ensure "Background App Refresh" is enabled for your app\n');

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  // Helper methods
  private static logPermissionStatus(granted: boolean, importance: string): void {
    if (granted) {
      console.log(`   ✅ GRANTED - ${importance}`);
    } else {
      console.log(`   ❌ DENIED - ${importance}`);
    }
  }

  private static formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  /**
   * Quick check - just permissions
   */
  static async quickCheck(): Promise<boolean> {
    console.log('\n⚡ QUICK PERMISSION CHECK\n');

    const permissions = await PermissionManager.checkAllPermissions();

    console.log('Critical Permissions:');
    console.log(`  📍 Location: ${permissions.location.granted ? '✅' : '❌'}`);
    console.log(`  📍 Background Location: ${permissions.locationAlways.granted ? '✅' : '❌'}`);
    console.log(`  🏃 Activity Recognition: ${permissions.activityRecognition.granted ? '✅' : '❌'}`);

    if (Platform.OS === 'android') {
      console.log(`  📱 Usage Stats: ${permissions.usageStats.granted ? '✅' : '❌'}`);
    }

    const allCritical = permissions.criticalGranted &&
      (Platform.OS === 'ios' || permissions.usageStats.granted);

    console.log(`\n${allCritical ? '✅' : '❌'} All critical permissions: ${allCritical ? 'GRANTED' : 'MISSING'}\n`);

    if (!allCritical) {
      console.log('❌ THIS IS WHY DATA IS RETURNING 0!\n');
      console.log('Fix: Run await PermissionManager.requestAllPermissions()\n');
    }

    return allCritical;
  }
}

export default DataCollectionDiagnostics;
