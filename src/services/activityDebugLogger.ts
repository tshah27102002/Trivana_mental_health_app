import AsyncStorage from '@react-native-async-storage/async-storage';

// Debug logging service to track and compare activity recognition methods
export interface ActivityDebugEntry {
  timestamp: number;
  source: 'native' | 'custom' | 'simplified';
  detected_activity: string;
  confidence: number;
  raw_data?: any;
  sensor_features?: {
    meanMagnitude?: number;
    stdMagnitude?: number;
    dominantFrequency?: number;
    verticalVariation?: number;
  };
  classification_reason?: string;
  accuracy_level: string;
}

class ActivityDebugLogger {
  private static instance: ActivityDebugLogger;
  private debugEntries: ActivityDebugEntry[] = [];
  private maxEntries = 100; // Keep last 100 entries
  private enableConsoleDebug = true;
  private enableStorageDebug = false; // Disabled by default to prevent database full errors

  static getInstance(): ActivityDebugLogger {
    if (!ActivityDebugLogger.instance) {
      ActivityDebugLogger.instance = new ActivityDebugLogger();
      // Initialize cleanup on first access
      ActivityDebugLogger.instance.initializeCleanup();
    }
    return ActivityDebugLogger.instance;
  }

  // Initialize cleanup to prevent database from filling up
  private async initializeCleanup(): Promise<void> {
    try {
      // console.log('🧹 Initializing debug logger cleanup...');
      await this.aggressiveCleanup();
      // console.log('✅ Debug logger cleanup completed');
    } catch (error) {
      console.warn('❌ Failed to initialize debug logger cleanup:', error);
    }
  }

  // Log activity detection from any source
  async logActivityDetection(entry: Omit<ActivityDebugEntry, 'timestamp'>): Promise<void> {
    const debugEntry: ActivityDebugEntry = {
      ...entry,
      timestamp: Date.now(),
    };

    // Add to memory
    this.debugEntries.push(debugEntry);
    
    // Keep only last entries
    if (this.debugEntries.length > this.maxEntries) {
      this.debugEntries = this.debugEntries.slice(-this.maxEntries);
    }

    // Console debug output
    if (this.enableConsoleDebug) {
      this.logToConsole(debugEntry);
    }

    // Storage debug (optional)
    if (this.enableStorageDebug) {
      await this.saveToStorage(debugEntry);
    }
  }

  // Detailed console logging
  private logToConsole(entry: ActivityDebugEntry): void {
    // All detailed debug logging commented out - keeping only essential prediction logs  
    /*
    const time = new Date(entry.timestamp).toLocaleTimeString();
    const sourceIcon = this.getSourceIcon(entry.source);
    
    console.log(`\n${sourceIcon} ===============================================`);
    console.log(`🕐 TIME: ${time}`);
    console.log(`📊 SOURCE: ${entry.source.toUpperCase()} (${entry.accuracy_level})`);
    console.log(`🎯 DETECTED: ${entry.detected_activity}`);
    console.log(`📈 CONFIDENCE: ${entry.confidence.toFixed(1)}%`);
    
    if (entry.classification_reason) {
      console.log(`💭 REASON: ${entry.classification_reason}`);
    }

    // Show sensor features for custom analysis
    if (entry.sensor_features) {
      console.log(`📡 SENSOR DATA:`);
      console.log(`   • Mean Magnitude: ${entry.sensor_features.meanMagnitude?.toFixed(3)}`);
      console.log(`   • Std Magnitude: ${entry.sensor_features.stdMagnitude?.toFixed(3)}`);
      console.log(`   • Frequency: ${entry.sensor_features.dominantFrequency?.toFixed(3)} Hz`);
      console.log(`   • Vertical Variation: ${entry.sensor_features.verticalVariation?.toFixed(3)}`);
    }

    // Show raw data if available
    if (entry.raw_data) {
      console.log(`🔍 RAW DATA:`, JSON.stringify(entry.raw_data, null, 2));
    }

    console.log(`${sourceIcon} ===============================================\n`);
    */
  }

  private getSourceIcon(source: string): string {
    switch (source) {
      case 'native': return '🥇';
      case 'custom': return '🥈';
      case 'simplified': return '🥉';
      default: return '❓';
    }
  }

  // Save to AsyncStorage for persistence
  private async saveToStorage(entry: ActivityDebugEntry): Promise<void> {
    try {
      // First, cleanup old entries to prevent database from filling up
      await this.cleanupOldStorageEntries();
      
      const key = `activity_debug_${entry.timestamp}`;
      await AsyncStorage.setItem(key, JSON.stringify(entry));
    } catch (error) {
      console.warn('Failed to save debug entry to storage:', error);
      // If storage is still full, try to clean up more aggressively
      if (error.message && error.message.includes('database') && error.message.includes('full')) {
        console.warn('Database is full, attempting aggressive cleanup...');
        await this.aggressiveCleanup();
      }
    }
  }

  // Cleanup old storage entries to prevent database from filling up
  private async cleanupOldStorageEntries(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const debugKeys = keys.filter(key => key.startsWith('activity_debug_'));
      
      // Keep only the most recent 50 entries
      if (debugKeys.length > 50) {
        // Sort keys by timestamp (extract from key name)
        const sortedKeys = debugKeys.sort((a, b) => {
          const timestampA = parseInt(a.replace('activity_debug_', ''));
          const timestampB = parseInt(b.replace('activity_debug_', ''));
          return timestampA - timestampB;
        });
        
        // Remove oldest entries
        const keysToRemove = sortedKeys.slice(0, sortedKeys.length - 50);
        if (keysToRemove.length > 0) {
          await AsyncStorage.multiRemove(keysToRemove);
          console.log(`🧹 Cleaned up ${keysToRemove.length} old debug entries`);
        }
      }
    } catch (error) {
      console.warn('Failed to cleanup old storage entries:', error);
    }
  }

  // More aggressive cleanup when database is full
  private async aggressiveCleanup(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const debugKeys = keys.filter(key => key.startsWith('activity_debug_'));
      
      // Remove all but the most recent 10 entries
      if (debugKeys.length > 10) {
        const sortedKeys = debugKeys.sort((a, b) => {
          const timestampA = parseInt(a.replace('activity_debug_', ''));
          const timestampB = parseInt(b.replace('activity_debug_', ''));
          return timestampA - timestampB;
        });
        
        const keysToRemove = sortedKeys.slice(0, sortedKeys.length - 10);
        if (keysToRemove.length > 0) {
          await AsyncStorage.multiRemove(keysToRemove);
          console.log(`🧹 Aggressively cleaned up ${keysToRemove.length} debug entries`);
        }
      }
      
      // Also clean up any other old log entries
      const logKeys = keys.filter(key => 
        key.startsWith('log_') || 
        key.startsWith('free_activity_') ||
        key.startsWith('activity_log_')
      );
      
      if (logKeys.length > 100) {
        // Remove older log entries, keeping only recent 100
        const sortedLogKeys = logKeys.sort((a, b) => {
          // Try to extract timestamp from various key formats
          const extractTimestamp = (key: string) => {
            const match = key.match(/(\d{13,})/); // Look for 13+ digit timestamps
            return match ? parseInt(match[1]) : 0;
          };
          
          return extractTimestamp(a) - extractTimestamp(b);
        });
        
        const logKeysToRemove = sortedLogKeys.slice(0, sortedLogKeys.length - 100);
        if (logKeysToRemove.length > 0) {
          await AsyncStorage.multiRemove(logKeysToRemove);
          console.log(`🧹 Cleaned up ${logKeysToRemove.length} old log entries`);
        }
      }
      
    } catch (error) {
      console.warn('Failed to perform aggressive cleanup:', error);
    }
  }

  // Get recent debug entries
  getRecentEntries(count: number = 20): ActivityDebugEntry[] {
    return this.debugEntries.slice(-count);
  }

  // Get entries by source
  getEntriesBySource(source: 'native' | 'custom' | 'simplified', count: number = 10): ActivityDebugEntry[] {
    return this.debugEntries
      .filter(entry => entry.source === source)
      .slice(-count);
  }

  // Compare different sources side by side
  getComparisonData(timeWindowMs: number = 60000): {
    native: ActivityDebugEntry[];
    custom: ActivityDebugEntry[];
    simplified: ActivityDebugEntry[];
    conflicts: Array<{
      time: string;
      native?: string;
      custom?: string;
      simplified?: string;
    }>;
  } {
    const now = Date.now();
    const windowStart = now - timeWindowMs;
    
    const recentEntries = this.debugEntries.filter(
      entry => entry.timestamp >= windowStart
    );

    const native = recentEntries.filter(e => e.source === 'native');
    const custom = recentEntries.filter(e => e.source === 'custom');
    const simplified = recentEntries.filter(e => e.source === 'simplified');

    // Find conflicts (different predictions at similar times)
    const conflicts = this.findConflicts(recentEntries);

    return { native, custom, simplified, conflicts };
  }

  // Find conflicting predictions
  private findConflicts(entries: ActivityDebugEntry[]): Array<{
    time: string;
    native?: string;
    custom?: string;
    simplified?: string;
  }> {
    const conflicts: Array<{
      time: string;
      native?: string;
      custom?: string;
      simplified?: string;
    }> = [];

    // Group entries by time windows (30 seconds)
    const timeWindows = new Map<number, ActivityDebugEntry[]>();
    
    entries.forEach(entry => {
      const windowKey = Math.floor(entry.timestamp / 30000) * 30000;
      if (!timeWindows.has(windowKey)) {
        timeWindows.set(windowKey, []);
      }
      timeWindows.get(windowKey)!.push(entry);
    });

    // Check for conflicts in each window
    timeWindows.forEach((windowEntries, windowTime) => {
      const bySource = {
        native: windowEntries.find(e => e.source === 'native'),
        custom: windowEntries.find(e => e.source === 'custom'),
        simplified: windowEntries.find(e => e.source === 'simplified'),
      };

      // Check if different sources gave different predictions
      const activities = new Set([
        bySource.native?.detected_activity,
        bySource.custom?.detected_activity,
        bySource.simplified?.detected_activity,
      ].filter(Boolean));

      if (activities.size > 1) {
        conflicts.push({
          time: new Date(windowTime).toLocaleTimeString(),
          native: bySource.native?.detected_activity,
          custom: bySource.custom?.detected_activity,
          simplified: bySource.simplified?.detected_activity,
        });
      }
    });

    return conflicts;
  }

  // Print comprehensive debug report
  printDebugReport(): void {
    console.log('\n📋 ========== ACTIVITY RECOGNITION DEBUG REPORT ==========');
    
    const comparison = this.getComparisonData(300000); // Last 5 minutes
    
    console.log('\n🥇 NATIVE API PREDICTIONS (Last 10):');
    comparison.native.slice(-10).forEach(entry => {
      console.log(`   ${new Date(entry.timestamp).toLocaleTimeString()}: ${entry.detected_activity} (${entry.confidence.toFixed(1)}%)`);
    });

    console.log('\n🥈 CUSTOM SENSOR PREDICTIONS (Last 10):');
    comparison.custom.slice(-10).forEach(entry => {
      console.log(`   ${new Date(entry.timestamp).toLocaleTimeString()}: ${entry.detected_activity} (${entry.confidence.toFixed(1)}%)`);
    });

    console.log('\n🥉 SIMPLIFIED PREDICTIONS (Last 10):');
    comparison.simplified.slice(-10).forEach(entry => {
      console.log(`   ${new Date(entry.timestamp).toLocaleTimeString()}: ${entry.detected_activity} (${entry.confidence.toFixed(1)}%)`);
    });

    if (comparison.conflicts.length > 0) {
      console.log('\n⚠️ CONFLICTS DETECTED:');
      comparison.conflicts.forEach(conflict => {
        console.log(`   ${conflict.time}: Native=${conflict.native}, Custom=${conflict.custom}, Simple=${conflict.simplified}`);
      });
    } else {
      console.log('\n✅ NO CONFLICTS - All methods agree');
    }

    // Accuracy analysis
    this.printAccuracyAnalysis();

    console.log('\n📋 ================================================\n');
  }

  // Analyze accuracy patterns
  private printAccuracyAnalysis(): void {
    const recent = this.getRecentEntries(50);
    
    const bySource = {
      native: recent.filter(e => e.source === 'native'),
      custom: recent.filter(e => e.source === 'custom'),
      simplified: recent.filter(e => e.source === 'simplified'),
    };

    console.log('\n📊 ACCURACY ANALYSIS:');
    
    Object.entries(bySource).forEach(([source, entries]) => {
      if (entries.length === 0) return;
      
      const avgConfidence = entries.reduce((sum, e) => sum + e.confidence, 0) / entries.length;
      const activityCounts = entries.reduce((counts, e) => {
        counts[e.detected_activity] = (counts[e.detected_activity] || 0) + 1;
        return counts;
      }, {} as Record<string, number>);

      console.log(`   ${source.toUpperCase()}:`);
      console.log(`     • Average Confidence: ${avgConfidence.toFixed(1)}%`);
      console.log(`     • Activity Distribution:`, activityCounts);
    });
  }

  // Clear debug data
  async clearDebugData(): Promise<void> {
    this.debugEntries = [];
    
    try {
      const keys = await AsyncStorage.getAllKeys();
      const debugKeys = keys.filter(key => key.startsWith('activity_debug_'));
      if (debugKeys.length > 0) {
        await AsyncStorage.multiRemove(debugKeys);
      }
    } catch (error) {
      console.warn('Failed to clear debug storage:', error);
    }

    console.log('🧹 Activity debug data cleared');
  }

  // Export debug data
  exportDebugData(): string {
    const data = {
      exported_at: new Date().toISOString(),
      total_entries: this.debugEntries.length,
      entries: this.debugEntries,
      summary: this.getComparisonData(),
    };

    return JSON.stringify(data, null, 2);
  }

  // Configure debug settings
  configure(options: {
    enableConsoleDebug?: boolean;
    enableStorageDebug?: boolean;
    maxEntries?: number;
  }): void {
    if (options.enableConsoleDebug !== undefined) {
      this.enableConsoleDebug = options.enableConsoleDebug;
    }
    if (options.enableStorageDebug !== undefined) {
      this.enableStorageDebug = options.enableStorageDebug;
    }
    if (options.maxEntries !== undefined) {
      this.maxEntries = options.maxEntries;
    }

    console.log('⚙️ Debug logger configured:', {
      console: this.enableConsoleDebug,
      storage: this.enableStorageDebug,
      maxEntries: this.maxEntries,
    });
  }
}

export default ActivityDebugLogger.getInstance();