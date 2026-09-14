import { Platform } from 'react-native';

// Test import removed - file deleted

// Import usage stats functions according to documentation
let usageStatsModule: any = null;

try {
  if (Platform.OS === 'android') {
    const usageStatsLibrary = require('@justdice/react-native-usage-stats');
    
    // Extract the functions we need
    usageStatsModule = {
      checkForPermission: usageStatsLibrary.checkForPermission,
      queryUsageStats: usageStatsLibrary.queryUsageStats,
      showUsageAccessSettings: usageStatsLibrary.showUsageAccessSettings,
      EventFrequency: usageStatsLibrary.EventFrequency
    };
    
    console.log('📱 Usage stats module loaded successfully:', Object.keys(usageStatsModule));
    console.log('📱 EventFrequency available:', !!usageStatsModule.EventFrequency);
  }
} catch (error) {
  console.warn('Failed to import usage stats library:', error);
  usageStatsModule = null;
}

export interface UnlockMetrics {
  unlockCount: number;
  totalScreenTime: number; // in milliseconds
  averageSessionTime: number; // in milliseconds - renamed to match UI expectations
  averageSessionDuration?: number; // in milliseconds - kept for backward compatibility
  firstUnlockTime?: number; // timestamp of first unlock
  lastUnlockTime?: number; // timestamp of last unlock
}

export interface UnlockTrackingPermission {
  isGranted: boolean;
  canRequest: boolean;
}

class UnlockTrackingService {
  private static instance: UnlockTrackingService;

  private constructor() {}

  public static getInstance(): UnlockTrackingService {
    if (!UnlockTrackingService.instance) {
      UnlockTrackingService.instance = new UnlockTrackingService();
    }
    return UnlockTrackingService.instance;
  }

  async checkPermission(): Promise<UnlockTrackingPermission> {
    console.log('🔍 Checking usage stats permission...');
    console.log('Platform:', Platform.OS);
    console.log('Module available:', !!usageStatsModule);
    
    if (Platform.OS !== 'android') {
      console.log('❌ Not Android platform');
      return { isGranted: false, canRequest: false };
    }
    
    if (!usageStatsModule || !usageStatsModule.checkForPermission) {
      console.log('❌ Module or checkForPermission not available');
      return { isGranted: false, canRequest: false };
    }

    try {
      console.log('📞 Calling checkForPermission()...');
      
      // Try calling the function - it should return true/false
      const hasPermission = await Promise.resolve(usageStatsModule.checkForPermission());
      console.log('📱 Permission check result:', hasPermission, typeof hasPermission);
      
      // Make sure it's a boolean
      const isGranted = Boolean(hasPermission);
      
      return {
        isGranted: isGranted,
        canRequest: !isGranted
      };
    } catch (error) {
      console.error('❌ Error checking usage stats permission:', error);
      console.error('❌ Error details:', error.message, error.stack);
      return { isGranted: false, canRequest: true }; // Allow request attempt if check fails
    }
  }

  async requestPermission(): Promise<boolean> {
    if (Platform.OS !== 'android' || !usageStatsModule) {
      return false;
    }

    try {
      await usageStatsModule.showUsageAccessSettings('');
      // User needs to manually enable the permission
      // We can't automatically detect when they've enabled it
      return true;
    } catch (error) {
      console.error('Error requesting usage stats permission:', error);
      return false;
    }
  }

  async getUnlockMetrics(startTime: Date, endTime: Date): Promise<UnlockMetrics> {
    if (Platform.OS !== 'android' || !usageStatsModule) {
      // Return zeros for iOS or when library is not available
      return {
        unlockCount: 0,
        totalScreenTime: 0,
        averageSessionTime: 0,
        averageSessionDuration: 0
      };
    }

    try {
      const permissionStatus = await this.checkPermission();
      if (!permissionStatus.isGranted) {
        console.warn('Usage stats permission not granted');
        return {
          unlockCount: 0,
          totalScreenTime: 0,
          averageSessionTime: 0,
          averageSessionDuration: 0
        };
      }

      const startMs = Math.floor(startTime.getTime());
      const endMs = Math.floor(endTime.getTime());

      // Query usage stats for the specified time range using correct function name
      // Try to get the EventFrequency enum value, fallback to direct import if needed
      let eventFrequency;
      try {
        eventFrequency = usageStatsModule.EventFrequency?.INTERVAL_DAILY;
        if (!eventFrequency) {
          // Import and use the constant directly
          const { EventFrequency } = require('@justdice/react-native-usage-stats');
          eventFrequency = EventFrequency.INTERVAL_DAILY;
        }
      } catch (error) {
        console.warn('Could not get EventFrequency enum, using string fallback');
        eventFrequency = 'INTERVAL_DAILY';
      }
      
      console.log('\n🔍 UNLOCK METRICS QUERY:');
      console.log('═'.repeat(50));
      console.log('📅 Query Time Range:');
      console.log(`   ├─ Start: ${startTime.toLocaleString()}`);
      console.log(`   │  └─ Timestamp: ${startMs} (${typeof startMs})`);
      console.log(`   ├─ End: ${endTime.toLocaleString()}`);
      console.log(`   │  └─ Timestamp: ${endMs} (${typeof endMs})`);
      console.log(`   └─ Duration: ${((endMs - startMs) / (1000 * 60 * 60)).toFixed(1)} hours`);
      console.log('');
      
      // Ensure parameters are proper numbers with explicit conversion
      const startTime_ms = parseInt(String(startMs), 10);
      const endTime_ms = parseInt(String(endMs), 10);
      
      console.log('🔧 Query Parameters:');
      console.log(`   ├─ Event Frequency: ${eventFrequency} (${typeof eventFrequency})`);
      console.log(`   ├─ Start Time: ${startTime_ms} (${typeof startTime_ms})`);
      console.log(`   └─ End Time: ${endTime_ms} (${typeof endTime_ms})`);
      console.log('═'.repeat(50));
      
      const usageStats = await usageStatsModule.queryUsageStats(
        eventFrequency,
        startTime_ms,
        endTime_ms
      );
      
      console.log('📈 Raw usage stats:', {
        type: typeof usageStats,
        isArray: Array.isArray(usageStats),
        length: usageStats ? usageStats.length : 0,
        keys: usageStats ? Object.keys(usageStats) : null,
        sample: usageStats
      });

      // Calculate unlock metrics from usage stats
      let unlockCount = 0;
      let totalScreenTime = 0;
      let statsArray = [];

      // Handle different return formats
      if (usageStats) {
        if (Array.isArray(usageStats)) {
          statsArray = usageStats;
        } else if (typeof usageStats === 'object') {
          // If it's an object, try to extract array from common keys
          const possibleArrays = ['data', 'results', 'stats', 'usageStats'];
          for (const key of possibleArrays) {
            if (usageStats[key] && Array.isArray(usageStats[key])) {
              statsArray = usageStats[key];
              break;
            }
          }
          
          // If no array found, convert object values to array
          if (statsArray.length === 0) {
            statsArray = Object.values(usageStats);
          }
        }

        console.log('📊 Processed stats array:', {
          length: statsArray.length,
          sample: statsArray.slice(0, 2)
        });

        statsArray.forEach((appStat: any) => {
          if (appStat && typeof appStat === 'object') {
            // Count app usage as potential unlock indicators
            const timeInForeground = appStat.totalTimeInForeground || appStat.totalTime || 0;
            if (timeInForeground > 0) {
              totalScreenTime += timeInForeground;
            }
          }
        });

        // Estimate unlock count based on number of apps with usage
        const appsWithUsage = statsArray.filter((app: any) => {
          const timeInForeground = app?.totalTimeInForeground || app?.totalTime || 0;
          return timeInForeground > 0;
        });
        
        unlockCount = Math.max(1, Math.ceil(appsWithUsage.length / 2)); // Better estimate
        
        console.log('\n📊 UNLOCK METRICS CALCULATION:');
        console.log('─'.repeat(40));
        console.log(`📱 Apps with Usage: ${appsWithUsage.length}`);
        console.log(`🔓 Estimated Unlocks: ${unlockCount}`);
        console.log(`⏰ Total Screen Time: ${this.formatScreenTime(totalScreenTime)}`);
        console.log(`📊 Apps Analyzed: ${statsArray.length}`);
        console.log('');
        
        // Show breakdown of apps with usage
        if (appsWithUsage.length > 0) {
          console.log('📲 TOP APPS WITH USAGE:');
          appsWithUsage.slice(0, 5).forEach((app, index) => {
            const timeInForeground = app?.totalTimeInForeground || app?.totalTime || 0;
            const packageName = app?.packageName || `App ${index + 1}`;
            console.log(`   ${index + 1}. ${packageName}: ${this.formatScreenTime(timeInForeground)}`);
          });
          if (appsWithUsage.length > 5) {
            console.log(`   ... and ${appsWithUsage.length - 5} more apps`);
          }
        }
        console.log('─'.repeat(40));
      }

      const averageSessionTime = unlockCount > 0 ? totalScreenTime / unlockCount : 0;

      // Get first and last usage times for pattern analysis
      let firstUnlockTime: number | undefined;
      let lastUnlockTime: number | undefined;
      
      if (statsArray.length > 0) {
        const appsWithUsage = statsArray.filter((app: any) => {
          const timeInForeground = app?.totalTimeInForeground || app?.totalTime || 0;
          return timeInForeground > 0;
        });
        
        if (appsWithUsage.length > 0) {
          // Use first and last time stamps as approximations
          const times = appsWithUsage
            .map((app: any) => app.firstTimeStamp || app.lastTimeUsed || app.lastUsedTime)
            .filter(time => time && time > 0)
            .sort((a, b) => a - b);
          
          if (times.length > 0) {
            firstUnlockTime = times[0];
            lastUnlockTime = times[times.length - 1];
          }
          
          console.log('📅 Time analysis:', {
            appsWithUsage: appsWithUsage.length,
            validTimes: times.length,
            firstUnlockTime,
            lastUnlockTime
          });
        }
      }

      console.log('\n📈 FINAL UNLOCK METRICS RESULT:');
      console.log('═'.repeat(50));
      console.log(`🔓 Total Unlocks: ${unlockCount}`);
      console.log(`⏰ Total Screen Time: ${this.formatScreenTime(totalScreenTime)}`);
      console.log(`📊 Average Session: ${this.formatScreenTime(averageSessionTime)}`);
      if (firstUnlockTime) {
        console.log(`🌅 First Unlock: ${new Date(firstUnlockTime).toLocaleString()}`);
      }
      if (lastUnlockTime) {
        console.log(`🌙 Last Unlock: ${new Date(lastUnlockTime).toLocaleString()}`);
      }
      console.log('═'.repeat(50));

      return {
        unlockCount,
        totalScreenTime,
        averageSessionTime,
        averageSessionDuration: averageSessionTime, // backward compatibility
        firstUnlockTime,
        lastUnlockTime
      };

    } catch (error) {
      console.error('Error getting unlock metrics:', error);
      // Return zeros if there's an error
      return {
        unlockCount: 0,
        totalScreenTime: 0,
        averageSessionTime: 0,
        averageSessionDuration: 0
      };
    }
  }

  async getTodayUnlockMetrics(): Promise<UnlockMetrics> {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);

    return this.getUnlockMetrics(startOfDay, endOfDay);
  }

  async getWeeklyUnlockMetrics(): Promise<UnlockMetrics> {
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

    return this.getUnlockMetrics(weekAgo, today);
  }

  formatScreenTime(milliseconds: number): string {
    const hours = Math.floor(milliseconds / (1000 * 60 * 60));
    const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }

  // Enhanced usage stats using the native library (if available)
  async getEnhancedUsageStats(startTime: Date, endTime: Date): Promise<any> {
    try {
      if (Platform.OS === 'android' && usageStatsModule) {
        console.log('📱 Getting enhanced usage stats from native library...');
        
        // Convert dates to timestamps
        const startTimestamp = startTime.getTime();
        const endTimestamp = endTime.getTime();
        
        console.log('\n🔍 USAGE STATS QUERY DETAILS:');
        console.log('═'.repeat(60));
        console.log('📅 Query Time Range:');
        console.log(`   ├─ Start: ${startTime.toLocaleString()}`);
        console.log(`   │  └─ Timestamp: ${startTimestamp} (${typeof startTimestamp})`);
        console.log(`   ├─ End: ${endTime.toLocaleString()}`);
        console.log(`   │  └─ Timestamp: ${endTimestamp} (${typeof endTimestamp})`);
        console.log(`   └─ Duration: ${((endTimestamp - startTimestamp) / (1000 * 60 * 60)).toFixed(1)} hours`);
        console.log('');
        
        console.log('🔧 Technical Details:');
        console.log(`   ├─ Library: @justdice/react-native-usage-stats`);
        console.log(`   ├─ Platform: Android (${Platform.Version})`);
        console.log(`   ├─ Permission: PACKAGE_USAGE_STATS`);
        console.log(`   └─ Data Source: Android UsageStatsManager`);
        console.log('═'.repeat(60));
        
        // Query usage stats
        const usageStats = await usageStatsModule.queryUsageStats(startTimestamp, endTimestamp);
        
        console.log('\n📊 USAGE STATS RESULTS:');
        console.log('─'.repeat(40));
        if (usageStats && Array.isArray(usageStats)) {
          console.log(`📱 Total Apps Found: ${usageStats.length}`);
          console.log('');
          
          // Calculate totals
          let totalUnlocks = 0;
          let totalScreenTime = 0;
          
          usageStats.forEach((app, index) => {
            if (app.packageName && app.packageName.includes('launcher') || 
                app.packageName && app.packageName.includes('android')) {
              const unlockCount = app.unlockCount || app.launchCount || 0;
              const screenTime = app.totalTimeInForeground || app.usageTime || 0;
              
              totalUnlocks += unlockCount;
              totalScreenTime += screenTime;
              
              if (unlockCount > 0 || screenTime > 0) {
                console.log(`📲 App ${index + 1}: ${app.packageName}`);
                console.log(`   ├─ Unlocks/Launches: ${unlockCount}`);
                console.log(`   ├─ Screen Time: ${this.formatScreenTime(screenTime)}`);
                console.log(`   ├─ First Time Used: ${app.firstTimeStamp ? new Date(app.firstTimeStamp).toLocaleString() : 'N/A'}`);
                console.log(`   └─ Last Time Used: ${app.lastTimeStamp ? new Date(app.lastTimeStamp).toLocaleString() : 'N/A'}`);
              }
            }
          });
          
          console.log('');
          console.log('📈 SUMMARY TOTALS:');
          console.log(`   ├─ Total Unlocks Detected: ${totalUnlocks}`);
          console.log(`   ├─ Total Screen Time: ${this.formatScreenTime(totalScreenTime)}`);
          console.log(`   └─ Average Session: ${totalUnlocks > 0 ? this.formatScreenTime(totalScreenTime / totalUnlocks) : '0s'}`);
          
        } else {
          console.log('⚠️  No usage data returned or invalid format');
          console.log('📊 Raw data structure:', typeof usageStats, usageStats);
        }
        console.log('─'.repeat(40));
        
        return usageStats;
      } else {
        console.log('📱 Native usage stats not available, using AppState tracking');
        return null;
      }
    } catch (error) {
      console.error('❌ Error getting enhanced usage stats:', error);
      return null;
    }
  }

  /**
   * Get unlock history for time range (required by SmartSleepTracker)
   */
  async getUnlockHistory(startTime: number, endTime: number): Promise<Array<{ timestamp: number; screenTime: number }>> {
    if (Platform.OS !== 'android' || !usageStatsModule) {
      console.warn('Unlock history not available on this platform');
      return [];
    }

    try {
      const permissionStatus = await this.checkPermission();
      if (!permissionStatus.isGranted) {
        console.warn('Usage stats permission not granted');
        return [];
      }

      // Get event frequency
      let eventFrequency;
      try {
        eventFrequency = usageStatsModule.EventFrequency?.INTERVAL_DAILY;
        if (!eventFrequency) {
          const { EventFrequency } = require('@justdice/react-native-usage-stats');
          eventFrequency = EventFrequency.INTERVAL_DAILY;
        }
      } catch (error) {
        eventFrequency = 'INTERVAL_DAILY';
      }

      // Query usage stats
      const usageStats = await usageStatsModule.queryUsageStats(
        eventFrequency,
        parseInt(String(startTime), 10),
        parseInt(String(endTime), 10)
      );

      const unlockHistory: Array<{ timestamp: number; screenTime: number }> = [];

      if (usageStats && Array.isArray(usageStats)) {
        // Process usage stats to extract unlock events
        usageStats.forEach((appStat: any) => {
          if (appStat && typeof appStat === 'object') {
            const timeInForeground = appStat.totalTimeInForeground || appStat.totalTime || 0;
            const timestamp = appStat.firstTimeStamp || appStat.lastTimeUsed || appStat.lastTimeStamp;

            if (timeInForeground > 0 && timestamp) {
              unlockHistory.push({
                timestamp: timestamp,
                screenTime: timeInForeground // in milliseconds
              });
            }
          }
        });
      }

      // Sort by timestamp
      unlockHistory.sort((a, b) => a.timestamp - b.timestamp);

      console.log(`📱 Retrieved ${unlockHistory.length} unlock events for time range`);
      return unlockHistory;

    } catch (error) {
      console.error('❌ Error getting unlock history:', error);
      return [];
    }
  }
}

export default UnlockTrackingService;