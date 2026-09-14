/**
 * IMPROVED CALL TRACKER
 * Real call tracking implementation for Feature 7
 * Android: Uses react-native-call-log
 * iOS: Limited (iOS doesn't allow call log access)
 */

import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Try to import call log library (Android only)
let CallLogs: any = null;
try {
  if (Platform.OS === 'android') {
    CallLogs = require('react-native-call-log').default;
  }
} catch (error) {
  console.warn('   react-native-call-log not available:', error);
}

export interface CallMetrics {
  call_in_num: number;
  call_out_num: number;
  call_in_duration: number; // minutes
  call_out_duration: number; // minutes
}

class ImprovedCallTracker {
  private static instance: ImprovedCallTracker;
  private isInitialized = false;

  private constructor() {}

  static getInstance(): ImprovedCallTracker {
    if (!ImprovedCallTracker.instance) {
      ImprovedCallTracker.instance = new ImprovedCallTracker();
    }
    return ImprovedCallTracker.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('=Þ ImprovedCallTracker already initialized');
      return;
    }

    try {
      console.log('\n=Þ PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log('=Þ INITIALIZING IMPROVED CALL TRACKER');
      console.log('=Þ PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log(`   Platform: ${Platform.OS}`);

      if (Platform.OS === 'android') {
        if (!CallLogs) {
          console.log('      Call log library not available');
          console.log('   =¡ Install: npm install react-native-call-log');
        } else {
          await this.requestPermissions();
        }
      } else {
        console.log('      iOS does not allow call log access');
        console.log('   =¡ Feature 7 (call_rate_ratio) will be 0 on iOS');
      }

      this.isInitialized = true;
      console.log(' ImprovedCallTracker initialized\n');
    } catch (error) {
      console.error('L ImprovedCallTracker initialization failed:', error);
      throw error;
    }
  }

  async getCallMetrics(startTime: Date, endTime: Date): Promise<CallMetrics> {
    console.log(`\n=Þ PPP COLLECTING CALL FEATURES (7) PPP`);
    console.log(`   Period: ${startTime.toLocaleDateString()} - ${endTime.toLocaleDateString()}`);

    if (Platform.OS === 'ios') {
      console.log('      iOS does not allow call log access');
      console.log('   [7] call_rate_ratio: 0 (NOT AVAILABLE ON iOS)');
      return {
        call_in_num: 0,
        call_out_num: 0,
        call_in_duration: 0,
        call_out_duration: 0,
      };
    }

    if (!CallLogs) {
      console.log('      Call log library not available');
      return {
        call_in_num: 0,
        call_out_num: 0,
        call_in_duration: 0,
        call_out_duration: 0,
      };
    }

    try {
      // Check permissions
      const hasPermission = await this.checkPermissions();
      if (!hasPermission) {
        console.log('      Call log permission not granted');
        return {
          call_in_num: 0,
          call_out_num: 0,
          call_in_duration: 0,
          call_out_duration: 0,
        };
      }

      // Get call logs
      const calls = await CallLogs.load(-1, {
        minTimestamp: startTime.getTime(),
        maxTimestamp: endTime.getTime(),
      });

      let call_in_num = 0;
      let call_out_num = 0;
      let call_in_duration = 0; // seconds
      let call_out_duration = 0; // seconds

      for (const call of calls) {
        if (call.type === 'INCOMING' || call.type === '1') {
          call_in_num++;
          call_in_duration += parseInt(call.duration || 0);
        } else if (call.type === 'OUTGOING' || call.type === '2') {
          call_out_num++;
          call_out_duration += parseInt(call.duration || 0);
        }
      }

      // Convert seconds to minutes
      const metrics = {
        call_in_num,
        call_out_num,
        call_in_duration: Math.round(call_in_duration / 60),
        call_out_duration: Math.round(call_out_duration / 60),
      };

      console.log(`    Call Features Collected:`);
      console.log(`      Incoming: ${metrics.call_in_num} calls (${metrics.call_in_duration} min)`);
      console.log(`      Outgoing: ${metrics.call_out_num} calls (${metrics.call_out_duration} min)`);
      console.log(`      Total: ${metrics.call_in_num + metrics.call_out_num} calls (${metrics.call_in_duration + metrics.call_out_duration} min)`);

      return metrics;
    } catch (error) {
      console.error('L Error getting call metrics:', error);
      return {
        call_in_num: 0,
        call_out_num: 0,
        call_in_duration: 0,
        call_out_duration: 0,
      };
    }
  }

  // ==================== PRIVATE METHODS ====================

  private async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;

    try {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_CALL_LOG,
        PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
      ]);

      const callLogGranted = granted[PermissionsAndroid.PERMISSIONS.READ_CALL_LOG] === PermissionsAndroid.RESULTS.GRANTED;
      const phoneStateGranted = granted[PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE] === PermissionsAndroid.RESULTS.GRANTED;

      if (callLogGranted && phoneStateGranted) {
        console.log('    Call log permissions granted');
        return true;
      } else {
        console.log('      Call log permissions denied');
        return false;
      }
    } catch (error) {
      console.error('L Error requesting call permissions:', error);
      return false;
    }
  }

  private async checkPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;

    try {
      const callLogPermission = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALL_LOG);
      const phoneStatePermission = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE);

      return callLogPermission && phoneStatePermission;
    } catch (error) {
      console.error('L Error checking call permissions:', error);
      return false;
    }
  }
}

export default ImprovedCallTracker.getInstance();
export { ImprovedCallTracker };
