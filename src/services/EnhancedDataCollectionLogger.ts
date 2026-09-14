/**
 * ENHANCED DATA COLLECTION LOGGER
 * Wraps existing data collection services with detailed logging
 * Makes it easy to see what data is being collected in real-time
 */

import ImprovedActivityService from './ImprovedActivityService';
import ImprovedUnlockTracker from './ImprovedUnlockTracker';
import ImprovedCallTracker from './ImprovedCallTracker';
import ImprovedLocationService from './ImprovedLocationService';
import smartSleepTracker from './smartSleepTracker';

class EnhancedDataCollectionLogger {
  private static instance: EnhancedDataCollectionLogger;

  static getInstance(): EnhancedDataCollectionLogger {
    if (!EnhancedDataCollectionLogger.instance) {
      EnhancedDataCollectionLogger.instance = new EnhancedDataCollectionLogger();
    }
    return EnhancedDataCollectionLogger.instance;
  }

  /**
   * Log physical activity data collection
   */
  async logActivityCollection(dateString: string): Promise<void> {
    console.log('\n🏃 ════════════════════════════════════════════════════════');
    console.log(`🏃 PHYSICAL ACTIVITY DATA COLLECTION - ${dateString}`);
    console.log('🏃 ════════════════════════════════════════════════════════');

    try {
      const summary = await ImprovedActivityService.getDailyActivitySummary(dateString);

      if (!summary) {
        console.log('   ⚠️  NO ACTIVITY DATA COLLECTED');
        console.log('   ℹ️  Possible reasons:');
        console.log('      • Accelerometer/Gyroscope permissions not granted');
        console.log('      • Sensor data not being captured');
        console.log('      • Phone was completely stationary');
        console.log('      • Background data collection not working');
        console.log('🏃 ════════════════════════════════════════════════════════\n');
        return;
      }

      const totalActive = summary.act_walking_ep_0 + summary.act_running_ep_0 + summary.act_on_bike_ep_0;
      const percentActive = totalActive > 0 ? ((totalActive / (totalActive + summary.act_still_ep_0)) * 100).toFixed(1) : 0;

      console.log('\n✅ ACTIVITY DATA SUCCESSFULLY COLLECTED:');
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   🚴 Biking:    ${summary.act_on_bike_ep_0.toString().padStart(4)} min ${this.getActivityBar(summary.act_on_bike_ep_0, totalActive)}`);
      console.log(`   🚶 On Foot:   ${summary.act_on_foot_ep_0.toString().padStart(4)} min ${this.getActivityBar(summary.act_on_foot_ep_0, totalActive)}`);
      console.log(`   🏃 Running:    ${summary.act_running_ep_0.toString().padStart(4)} min ${this.getActivityBar(summary.act_running_ep_0, totalActive)}`);
      console.log(`   🚶 Walking:    ${summary.act_walking_ep_0.toString().padStart(4)} min ${this.getActivityBar(summary.act_walking_ep_0, totalActive)}`);
      console.log(`   🧘 Still:      ${summary.act_still_ep_0.toString().padStart(4)} min ${this.getActivityBar(summary.act_still_ep_0, totalActive + summary.act_still_ep_0)}`);
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   💪 Total Active:  ${totalActive} min (${percentActive}%)`);
      console.log(`   🪑 Sedentary:     ${summary.act_still_ep_0} min`);
      console.log(`   🎯 Activity Level: ${this.getActivityLevel(totalActive)}`);
      console.log('🏃 ════════════════════════════════════════════════════════\n');

    } catch (error: any) {
      console.error('❌ ERROR COLLECTING ACTIVITY DATA:', error.message);
      console.log('🏃 ════════════════════════════════════════════════════════\n');
    }
  }

  /**
   * Log phone usage data collection
   */
  async logPhoneUsageCollection(dateString: string): Promise<void> {
    console.log('\n📱 ════════════════════════════════════════════════════════');
    console.log(`📱 PHONE USAGE DATA COLLECTION - ${dateString}`);
    console.log('📱 ════════════════════════════════════════════════════════');

    try {
      const year = parseInt(dateString.substring(0, 4));
      const month = parseInt(dateString.substring(4, 6)) - 1;
      const day = parseInt(dateString.substring(6, 8));

      const startTime = new Date(year, month, day, 0, 0, 0);
      const endTime = new Date(year, month, day, 23, 59, 59);

      const metrics = await ImprovedUnlockTracker.getUnlockMetrics(startTime, endTime);

      if (!metrics || metrics.unlockCount === 0) {
        console.log('   ⚠️  NO PHONE USAGE DATA COLLECTED');
        console.log('   ℹ️  Possible reasons:');
        console.log('      • Usage Stats permission not granted (Android)');
        console.log('      • AppState tracking not initialized (iOS)');
        console.log('      • Phone was not used today');
        console.log('      • Background tracking not working');
        console.log('📱 ════════════════════════════════════════════════════════\n');
        return;
      }

      const screenTimeHours = (metrics.totalScreenTime / 3600000).toFixed(1);
      const avgSessionMin = (metrics.averageSessionTime / 60000).toFixed(1);
      const usageLevel = this.getPhoneUsageLevel(parseFloat(screenTimeHours), metrics.unlockCount);

      console.log('\n✅ PHONE USAGE DATA SUCCESSFULLY COLLECTED:');
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   📊 Screen Time:      ${screenTimeHours} hours`);
      console.log(`   🔓 Unlock Count:      ${metrics.unlockCount} times`);
      console.log(`   ⏱️  Avg Session:       ${avgSessionMin} minutes`);
      console.log(`   🌅 First Unlock:      ${metrics.firstUnlockTime ? new Date(metrics.firstUnlockTime).toLocaleTimeString() : 'N/A'}`);
      console.log(`   🌙 Last Unlock:       ${metrics.lastUnlockTime ? new Date(metrics.lastUnlockTime).toLocaleTimeString() : 'N/A'}`);
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   📈 Usage Level:       ${usageLevel}`);
      console.log(`   ${this.getPhoneUsageBar(parseFloat(screenTimeHours))}`);
      console.log('📱 ════════════════════════════════════════════════════════\n');

    } catch (error: any) {
      console.error('❌ ERROR COLLECTING PHONE USAGE DATA:', error.message);
      console.log('📱 ════════════════════════════════════════════════════════\n');
    }
  }

  /**
   * Log call data collection
   */
  async logCallDataCollection(dateString: string): Promise<void> {
    console.log('\n📞 ════════════════════════════════════════════════════════');
    console.log(`📞 CALL DATA COLLECTION - ${dateString}`);
    console.log('📞 ════════════════════════════════════════════════════════');

    try {
      const year = parseInt(dateString.substring(0, 4));
      const month = parseInt(dateString.substring(4, 6)) - 1;
      const day = parseInt(dateString.substring(6, 8));

      const startTime = new Date(year, month, day, 0, 0, 0);
      const endTime = new Date(year, month, day, 23, 59, 59);

      const metrics = await ImprovedCallTracker.getCallMetrics(startTime, endTime);

      if (!metrics || (metrics.call_in_num === 0 && metrics.call_out_num === 0)) {
        console.log('   ℹ️  NO CALLS TODAY');
        console.log('📞 ════════════════════════════════════════════════════════\n');
        return;
      }

      const totalCalls = metrics.call_in_num + metrics.call_out_num;
      const totalDuration = metrics.call_in_duration + metrics.call_out_duration;
      const avgDuration = totalCalls > 0 ? (totalDuration / totalCalls).toFixed(1) : 0;

      console.log('\n✅ CALL DATA SUCCESSFULLY COLLECTED:');
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   📥 Incoming Calls:    ${metrics.call_in_num} (${metrics.call_in_duration} sec)`);
      console.log(`   📤 Outgoing Calls:    ${metrics.call_out_num} (${metrics.call_out_duration} sec)`);
      console.log(`   📊 Total Calls:       ${totalCalls}`);
      console.log(`   ⏱️  Total Duration:    ${totalDuration} seconds`);
      console.log(`   📈 Avg Duration:      ${avgDuration} seconds`);
      console.log('📞 ════════════════════════════════════════════════════════\n');

    } catch (error: any) {
      console.error('❌ ERROR COLLECTING CALL DATA:', error.message);
      console.log('📞 ════════════════════════════════════════════════════════\n');
    }
  }

  /**
   * Log location data collection
   */
  async logLocationDataCollection(dateString: string): Promise<void> {
    console.log('\n📍 ════════════════════════════════════════════════════════');
    console.log(`📍 LOCATION DATA COLLECTION - ${dateString}`);
    console.log('📍 ════════════════════════════════════════════════════════');

    try {
      const summary = await ImprovedLocationService.getDailyLocationSummary(dateString);

      if (!summary) {
        console.log('   ⚠️  NO LOCATION DATA COLLECTED');
        console.log('   ℹ️  Possible reasons:');
        console.log('      • Location permissions not granted');
        console.log('      • Background location not enabled');
        console.log('      • GPS/Location services disabled');
        console.log('📍 ════════════════════════════════════════════════════════\n');
        return;
      }

      console.log('\n✅ LOCATION DATA SUCCESSFULLY COLLECTED:');
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   🏠 Home:      ${summary.durations.loc_home_dur.toFixed(1)} hours`);
      console.log(`   📚 Study:      ${summary.durations.loc_study_dur.toFixed(1)} hours`);
      console.log(`   👥 Social:     ${summary.durations.loc_social_dur.toFixed(1)} hours`);
      console.log(`   🎮 Leisure:    ${summary.durations.loc_leisure_dur.toFixed(1)} hours`);
      console.log(`   💪 Workout:    ${summary.durations.loc_workout_dur.toFixed(1)} hours`);
      console.log('📍 ════════════════════════════════════════════════════════\n');

    } catch (error: any) {
      console.error('❌ ERROR COLLECTING LOCATION DATA:', error.message);
      console.log('📍 ════════════════════════════════════════════════════════\n');
    }
  }

  /**
   * Log sleep data collection
   */
  async logSleepDataCollection(dateString: string): Promise<void> {
    console.log('\n😴 ════════════════════════════════════════════════════════');
    console.log(`😴 SLEEP DATA COLLECTION - ${dateString}`);
    console.log('😴 ════════════════════════════════════════════════════════');

    try {
      const session = await smartSleepTracker.detectSleepForDate(dateString);

      if (!session) {
        console.log('   ⚠️  NO SLEEP DATA COLLECTED');
        console.log('   ℹ️  Possible reasons:');
        console.log('      • Sleep detection algorithm didnt find sleep pattern');
        console.log('      • Not enough phone usage data to infer sleep');
        console.log('      • User didnt sleep during this period');
        console.log('😴 ════════════════════════════════════════════════════════\n');
        return;
      }

      const hours = (session.duration / 60).toFixed(1);
      const quality = this.getSleepQuality(parseFloat(hours));

      console.log('\n✅ SLEEP DATA SUCCESSFULLY COLLECTED:');
      console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`   ⏰ Sleep Start:       ${session.sleepStartHour}:00`);
      console.log(`   🌅 Sleep End:         ${session.sleepEndHour}:00`);
      console.log(`   ⏱️  Duration:          ${hours} hours`);
      console.log(`   📊 Quality:           ${quality}`);
      console.log(`   ${this.getSleepBar(parseFloat(hours))}`);
      console.log('😴 ════════════════════════════════════════════════════════\n');

    } catch (error: any) {
      console.error('❌ ERROR COLLECTING SLEEP DATA:', error.message);
      console.log('😴 ════════════════════════════════════════════════════════\n');
    }
  }

  /**
   * Log complete daily data collection summary
   */
  async logDailyCollectionSummary(dateString: string): Promise<void> {
    console.log('\n🎯 ═══════════════════════════════════════════════════════════');
    console.log(`🎯 DAILY DATA COLLECTION SUMMARY - ${dateString}`);
    console.log('🎯 ═══════════════════════════════════════════════════════════');

    await this.logActivityCollection(dateString);
    await this.logPhoneUsageCollection(dateString);
    await this.logCallDataCollection(dateString);
    await this.logLocationDataCollection(dateString);
    await this.logSleepDataCollection(dateString);

    console.log('🎯 ═══════════════════════════════════════════════════════════');
    console.log('🎯 DAILY COLLECTION COMPLETE');
    console.log('🎯 ═══════════════════════════════════════════════════════════\n');
  }

  // Helper methods for visual representations
  private getActivityBar(value: number, total: number): string {
    if (total === 0) return '';
    const percent = (value / total) * 100;
    const bars = Math.round(percent / 10);
    return '█'.repeat(bars) + '░'.repeat(10 - bars) + ` ${percent.toFixed(0)}%`;
  }

  private getPhoneUsageBar(hours: number): string {
    const maxHours = 16; // Max reasonable screen time
    const bars = Math.min(Math.round((hours / maxHours) * 20), 20);
    let color = '🟢';
    if (hours > 6) color = '🔴';
    else if (hours > 4) color = '🟡';

    return `   ${color} ${'█'.repeat(bars)}${'░'.repeat(20 - bars)} ${((hours / maxHours) * 100).toFixed(0)}% of max`;
  }

  private getSleepBar(hours: number): string {
    const ideal = 8;
    const bars = Math.min(Math.round((hours / 10) * 20), 20);
    let color = '🟢';
    if (hours < 6 || hours > 10) color = '🔴';
    else if (hours < 7 || hours > 9) color = '🟡';

    return `   ${color} ${'█'.repeat(bars)}${'░'.repeat(20 - bars)} ${hours} hours`;
  }

  private getActivityLevel(minutes: number): string {
    if (minutes >= 60) return '🔥 Very High';
    if (minutes >= 40) return '💪 High';
    if (minutes >= 20) return '✅ Moderate';
    if (minutes >= 10) return '⚠️  Low';
    return '❌ Very Low';
  }

  private getPhoneUsageLevel(hours: number, unlocks: number): string {
    if (hours < 3 && unlocks < 50) return '✅ Healthy';
    if (hours < 5 && unlocks < 100) return '🟡 Moderate';
    if (hours < 7 && unlocks < 150) return '🟠 High';
    return '🔴 Excessive';
  }

  private getSleepQuality(hours: number): string {
    if (hours >= 7.5 && hours <= 9) return '🟢 Excellent';
    if (hours >= 7 && hours <= 9.5) return '✅ Good';
    if (hours >= 6 && hours <= 10) return '🟡 Fair';
    return '🔴 Poor';
  }
}

export default EnhancedDataCollectionLogger.getInstance();
export { EnhancedDataCollectionLogger };
