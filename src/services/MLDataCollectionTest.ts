/**
 * ML DATA COLLECTION TEST SCRIPT
 * Use this to test and demonstrate data collection with enhanced logging
 *
 * Run this to see:
 * - What data is being collected
 * - Where it's stored
 * - How to sync it to backend
 */

import UnifiedMLDataCollector from './UnifiedMLDataCollector';
import EnhancedDataCollectionLogger from './EnhancedDataCollectionLogger';
import MLDataSyncService from './MLDataSyncService';
import PermissionManager from './PermissionManager';
import DataCollectionDiagnostics from './DataCollectionDiagnostics';

class MLDataCollectionTest {
  /**
   * Test 0: Run Diagnostics (RECOMMENDED FIRST)
   */
  static async runDiagnostics(userId: string): Promise<void> {
    await DataCollectionDiagnostics.runDiagnostics(userId);
  }

  /**
   * Test 0b: Quick Permission Check
   */
  static async quickPermissionCheck(): Promise<boolean> {
    return await DataCollectionDiagnostics.quickCheck();
  }

  /**
   * Test 1: Check all permissions
   */
  static async testPermissions(): Promise<void> {
    console.log('\n🔐 ═══════════════════════════════════════════════════════');
    console.log('🔐 TESTING PERMISSIONS');
    console.log('🔐 ═══════════════════════════════════════════════════════\n');

    const permissions = await PermissionManager.checkAllPermissions();

    console.log('Permission Status:');
    console.log(`   📍 Location:              ${permissions.location.granted ? '✅ Granted' : '❌ Denied'}`);
    console.log(`   📍 Background Location:   ${permissions.locationAlways.granted ? '✅ Granted' : '❌ Denied'}`);
    console.log(`   🏃 Activity Recognition:  ${permissions.activityRecognition.granted ? '✅ Granted' : '❌ Denied'}`);
    console.log(`   📱 Usage Stats:           ${permissions.usageStats.granted ? '✅ Granted' : '❌ Denied'}`);
    console.log(`   📞 Call Log:              ${permissions.callLog.granted ? '✅ Granted' : '❌ Denied'}`);
    console.log(`   💚 HealthKit:             ${permissions.healthKit.granted ? '✅ Granted' : '❌ Denied'}`);
    console.log(`\n   🎯 Critical Permissions:  ${permissions.criticalGranted ? '✅ All Good' : '⚠️  Missing'}`);
    console.log(`   ✨ All Permissions:       ${permissions.allGranted ? '✅ All Good' : '⚠️  Incomplete'}`);
    console.log('\n🔐 ═══════════════════════════════════════════════════════\n');

    if (!permissions.criticalGranted) {
      console.log('⚠️  CRITICAL PERMISSIONS MISSING!');
      console.log('   Please grant Location and Activity Recognition permissions.\n');
    }
  }

  /**
   * Test 2: Collect today's data with detailed logging
   */
  static async testTodayCollection(userId: string): Promise<void> {
    console.log('\n📊 ═══════════════════════════════════════════════════════');
    console.log('📊 TESTING TODAY\'S DATA COLLECTION');
    console.log('📊 ═══════════════════════════════════════════════════════\n');

    try {
      // Initialize collector
      await UnifiedMLDataCollector.initialize(userId);

      // Get today's date in YYYYMMDD format
      const today = new Date();
      const dateString = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;

      console.log(`📅 Collecting data for: ${dateString}\n`);

      // Log detailed collection for each category
      await EnhancedDataCollectionLogger.logDailyCollectionSummary(dateString);

      // Collect complete feature set
      const features = await UnifiedMLDataCollector.collectTodayFeatures();

      console.log('\n📊 COLLECTION COMPLETE!');
      console.log(`   Quality Score: ${(features.collection_quality * 100).toFixed(1)}%`);
      console.log(`   Missing Data: ${features.missing_data.length > 0 ? features.missing_data.join(', ') : 'None'}`);
      console.log('\n📊 ═══════════════════════════════════════════════════════\n');

      return features;
    } catch (error: any) {
      console.error('❌ Collection test failed:', error.message);
      throw error;
    }
  }

  /**
   * Test 3: View collected data for specific date
   */
  static async testViewData(dateString: string): Promise<void> {
    console.log('\n👁️  ═══════════════════════════════════════════════════════');
    console.log(`👁️  VIEWING COLLECTED DATA FOR ${dateString}`);
    console.log('👁️  ═══════════════════════════════════════════════════════\n');

    const features = await UnifiedMLDataCollector.getFeatures(dateString);

    if (!features) {
      console.log('   ⚠️  No data found for this date');
      console.log('👁️  ═══════════════════════════════════════════════════════\n');
      return;
    }

    // Log detailed view
    await EnhancedDataCollectionLogger.logDailyCollectionSummary(dateString);

    console.log('\n📋 COMPLETE FEATURE VECTOR:');
    console.log(JSON.stringify(features, null, 2));
    console.log('\n👁️  ═══════════════════════════════════════════════════════\n');
  }

  /**
   * Test 4: View collection status
   */
  static async testCollectionStatus(): Promise<void> {
    console.log('\n📈 ═══════════════════════════════════════════════════════');
    console.log('📈 COLLECTION STATUS');
    console.log('📈 ═══════════════════════════════════════════════════════\n');

    const status = await UnifiedMLDataCollector.getCollectionStatus();

    console.log('Status:');
    console.log(`   📅 Last Collection:     ${status.lastCollectionDate || 'Never'}`);
    console.log(`   🕐 Last Timestamp:      ${status.lastCollectionTimestamp ? new Date(status.lastCollectionTimestamp).toLocaleString() : 'N/A'}`);
    console.log(`   📊 Total Days:          ${status.totalDaysCollected}`);
    console.log(`   🔄 Currently Collecting: ${status.isCollecting ? 'Yes' : 'No'}`);
    console.log('\n📈 ═══════════════════════════════════════════════════════\n');
  }

  /**
   * Test 5: Test API sync
   */
  static async testAPISync(): Promise<void> {
    console.log('\n📡 ═══════════════════════════════════════════════════════');
    console.log('📡 TESTING API SYNC');
    console.log('📡 ═══════════════════════════════════════════════════════\n');

    try {
      // Initialize sync service
      await MLDataSyncService.initialize();

      // Get sync status
      const syncStatus = await MLDataSyncService.getSyncStatus();

      console.log('Sync Status:');
      console.log(`   📅 Last Sync:      ${syncStatus.lastSyncDate || 'Never'}`);
      console.log(`   ✅ Total Synced:   ${syncStatus.totalSynced}`);
      console.log(`   ❌ Total Failed:   ${syncStatus.totalFailed}`);
      console.log(`   📦 Pending:        ${syncStatus.pendingSyncDates.length} days`);
      console.log(`   🔄 Failed:         ${syncStatus.failedSyncDates.length} days\n`);

      // Sync pending data
      console.log('🔄 Starting sync...\n');
      await MLDataSyncService.syncPendingData();

      console.log('\n📡 SYNC TEST COMPLETE!');
      console.log('📡 ═══════════════════════════════════════════════════════\n');
    } catch (error: any) {
      console.error('❌ Sync test failed:', error.message);
      console.log('   ℹ️  This is expected if backend is not running or endpoints are not implemented yet');
      console.log('📡 ═══════════════════════════════════════════════════════\n');
    }
  }

  /**
   * Test 6: View all collected data
   */
  static async testViewAllData(): Promise<void> {
    console.log('\n📚 ═══════════════════════════════════════════════════════');
    console.log('📚 ALL COLLECTED DATA');
    console.log('📚 ═══════════════════════════════════════════════════════\n');

    const allData = await UnifiedMLDataCollector.getAllCollectedData();

    if (allData.length === 0) {
      console.log('   ℹ️  No data collected yet');
      console.log('📚 ═══════════════════════════════════════════════════════\n');
      return;
    }

    console.log(`Found ${allData.length} days of data:\n`);

    for (const data of allData) {
      const avgQuality = (data.collection_quality * 100).toFixed(0);
      const activity = data.act_walking_ep_0 + data.act_running_ep_0;
      const sleep = (data.sleep_duration / 60).toFixed(1);
      const phone = data.unlock_num_ep_0;

      console.log(`   📅 ${data.date}: Quality ${avgQuality}% | Activity ${activity}m | Sleep ${sleep}h | Phone ${phone} unlocks`);
    }

    console.log('\n📚 ═══════════════════════════════════════════════════════\n');
  }

  /**
   * Run all tests
   */
  static async runAllTests(userId: string): Promise<void> {
    console.log('\n🧪 ╔═══════════════════════════════════════════════════════╗');
    console.log('🧪 ║         ML DATA COLLECTION TEST SUITE                 ║');
    console.log('🧪 ╚═══════════════════════════════════════════════════════╝\n');

    // Run diagnostics first
    console.log('🔍 STEP 0: Running diagnostics...\n');
    await this.runDiagnostics(userId);

    await this.testPermissions();
    await this.testCollectionStatus();
    await this.testTodayCollection(userId);
    await this.testViewAllData();
    await this.testAPISync();

    console.log('\n🧪 ╔═══════════════════════════════════════════════════════╗');
    console.log('🧪 ║         ALL TESTS COMPLETE!                           ║');
    console.log('🧪 ╚═══════════════════════════════════════════════════════╝\n');
  }

  /**
   * Diagnose why data is 0/undefined
   */
  static async diagnoseZeroData(userId: string): Promise<void> {
    console.log('\n🩺 ╔═══════════════════════════════════════════════════════╗');
    console.log('🩺 ║     DIAGNOSING ZERO/UNDEFINED DATA ISSUE              ║');
    console.log('🩺 ╚═══════════════════════════════════════════════════════╝\n');

    console.log('You reported that all features are returning 0 or undefined.');
    console.log('Let\'s find out why...\n');

    await DataCollectionDiagnostics.runDiagnostics(userId);
  }
}

export default MLDataCollectionTest;
