import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Switch,
  ScrollView,
  Platform,
  AppState,
} from 'react-native';
import { request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import ActivityRecognitionService, { ActivityData } from '../services/activityRecognitionService';
import IHOPEDataProcessor, { IHOPEFeatures } from '../services/ihopeDataProcessor';
import { UnlockMetrics } from '../services/unlockTrackingService';
import { CallMetrics } from '../services/callTrackingService';
import Phase1Manager, { Phase1Summary, Phase1Status } from '../services/phase1Manager';
import AutoTrackingService from '../services/autoTrackingService';

interface ActivityTrackingComponentProps {
  userId: string;
  onDataUpdate?: (data: ActivityData | null) => void;
}

const ActivityTrackingComponent: React.FC<ActivityTrackingComponentProps> = ({
  userId,
  onDataUpdate,
}) => {
  const [isTracking, setIsTracking] = useState(false);
  const [currentData, setCurrentData] = useState<ActivityData | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [todayFeatures, setTodayFeatures] = useState<IHOPEFeatures | null>(null);
  const [isEmulator, setIsEmulator] = useState(false);
  const [isRealSensors, setIsRealSensors] = useState(false);
  const [sensorStatus, setSensorStatus] = useState<{ accelerometer: boolean; gyroscope: boolean } | null>(null);
  const [unlockMetrics, setUnlockMetrics] = useState<UnlockMetrics | null>(null);
  const [unlockPermissionGranted, setUnlockPermissionGranted] = useState(false);
  const [unlockLibraryAvailable, setUnlockLibraryAvailable] = useState(false);
  const [callMetrics, setCallMetrics] = useState<CallMetrics | null>(null);
  const [callPermissionsGranted, setCallPermissionsGranted] = useState({ callLog: false, phoneState: false });
  const [callDetectionActive, setCallDetectionActive] = useState(false);
  
  // Phase 1 data collection state
  const [phase1Summary, setPhase1Summary] = useState<Phase1Summary | null>(null);
  const [phase1Status, setPhase1Status] = useState<Phase1Status | null>(null);
  const [phase1Tracking, setPhase1Tracking] = useState(false);

  useEffect(() => {
    initializeServices();
    checkTrackingStatus();
    checkUnlockPermissions();
    checkCallPermissions();
    initializePhase1();
  }, [userId]);

  // Listen for app state changes to recheck permissions when user returns from settings
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        // App became active - recheck permissions in case user granted them
        setTimeout(() => {
          checkUnlockPermissions();
          updateUnlockMetrics();
          checkCallPermissions();
          updateCallMetrics();
        }, 1000); // Small delay to ensure settings are applied
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, []);

  useEffect(() => {
    if (isTracking) {
      const interval = setInterval(() => {
        updateCurrentData();
        updateUnlockMetrics();
        updateCallMetrics();
        updatePhase1Data();
      }, 10000); // Update every 10 seconds
      return () => clearInterval(interval);
    }
  }, [isTracking]);

  const initializeServices = async () => {
    try {
      await ActivityRecognitionService.initialize(userId);
      await IHOPEDataProcessor.initialize(userId);
      
      // Check service status
      setIsEmulator(ActivityRecognitionService.isEmulatorDetected());
      // Mock mode disabled - always real data
      setIsRealSensors(ActivityRecognitionService.isRealSensorsEnabled());
      
      // Get sensor status if using real sensors
      if (ActivityRecognitionService.isRealSensorsEnabled()) {
        const status = ActivityRecognitionService.getSensorStatus();
        setSensorStatus(status);
      }
      
      // Always using real data - no mock data generation
    } catch (error) {
      console.error('Failed to initialize activity tracking services:', error);
    }
  };

  const checkTrackingStatus = () => {
    setIsTracking(ActivityRecognitionService.isServiceRunning());
  };

  const checkUnlockPermissions = async () => {
    try {
      const permissionStatus = await ActivityRecognitionService.getUnlockTrackingPermissionStatus();
      setUnlockPermissionGranted(permissionStatus.isGranted);
      setUnlockLibraryAvailable(permissionStatus.canRequest || permissionStatus.isGranted);
    } catch (error) {
      console.error('Failed to check unlock permissions:', error);
      setUnlockLibraryAvailable(false);
    }
  };

  const updateUnlockMetrics = async () => {
    try {
      const metrics = await ActivityRecognitionService.getTodayUnlockMetrics();
      setUnlockMetrics(metrics);
    } catch (error) {
      console.error('Failed to update unlock metrics:', error);
    }
  };

  const checkCallPermissions = async () => {
    try {
      const permissions = await ActivityRecognitionService.getCallTrackingPermissionStatus();
      setCallPermissionsGranted({
        callLog: permissions.callLogGranted,
        phoneState: permissions.phoneStateGranted
      });
    } catch (error) {
      console.error('Failed to check call permissions:', error);
    }
  };

  const updateCallMetrics = async () => {
    try {
      const metrics = await ActivityRecognitionService.getTodayCallMetrics();
      setCallMetrics(metrics);
      setCallDetectionActive(ActivityRecognitionService.isCallDetectionActive());
    } catch (error) {
      console.error('Failed to update call metrics:', error);
    }
  };

  const requestPermissions = async (): Promise<boolean> => {
    try {
      const result = await request(
        Platform.OS === 'ios' 
          ? PERMISSIONS.IOS.MOTION 
          : PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION
      );

      const granted = result === RESULTS.GRANTED;
      setPermissionGranted(granted);
      
      if (!granted) {
        Alert.alert(
          'Permission Required',
          'Activity recognition permission is needed to track your movement patterns for mental health insights.',
          [{ text: 'OK' }]
        );
      }
      
      return granted;
    } catch (error) {
      console.error('Permission request failed:', error);
      return false;
    }
  };

  const startTracking = async () => {
    try {
      const hasPermission = await requestPermissions();
      if (!hasPermission) {
        return;
      }

      const success = await ActivityRecognitionService.startActivityRecognition();
      if (success) {
        setIsTracking(true);
        Alert.alert('Success', 'Activity tracking started');
        updateCurrentData();
        updateUnlockMetrics();
        updateCallMetrics();
      } else {
        Alert.alert('Error', 'Failed to start activity tracking');
      }
    } catch (error) {
      console.error('Failed to start tracking:', error);
    }
  };

  const stopTracking = async () => {
    try {
      await ActivityRecognitionService.stopActivityRecognition();
      setIsTracking(false);
      Alert.alert('Success', 'Activity tracking stopped');
      
      // Process today's data when stopping
      await processTodaysData();
    } catch (error) {
      console.error('Failed to stop tracking:', error);
    }
  };

  const updateCurrentData = async () => {
    try {
      const data = await ActivityRecognitionService.getCurrentDayData();
      setCurrentData(data);
      if (onDataUpdate) {
        onDataUpdate(data);
      }
    } catch (error) {
      console.error('Failed to update current data:', error);
    }
  };

  const processTodaysData = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const features = await IHOPEDataProcessor.processActivityDataForDay(today);
      setTodayFeatures(features);
    } catch (error) {
      console.error('Failed to process todays data:', error);
    }
  };

  const exportData = async () => {
    try {
      const csv = await IHOPEDataProcessor.exportToCSV();
      if (csv) {
        Alert.alert('Export Ready', 'Data has been processed for I-HOPE model');
        // In a real implementation, you might save this to a file or send to a server
        console.log('Exported CSV length:', csv.length);
      } else {
        Alert.alert('No Data', 'No activity data available for export');
      }
    } catch (error) {
      console.error('Failed to export data:', error);
    }
  };

  const clearAllData = async () => {
    Alert.alert(
      'Clear All Data',
      'Are you sure you want to clear all activity tracking data? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await ActivityRecognitionService.clearAllData();
              await IHOPEDataProcessor.clearAllProcessedData();
              setCurrentData(null);
              setTodayFeatures(null);
              Alert.alert('Success', 'All data cleared');
            } catch (error) {
              console.error('Failed to clear data:', error);
            }
          },
        },
      ]
    );
  };


  const forceRealSensorMode = async () => {
    try {
      const success = await ActivityRecognitionService.forceRealSensorMode();
      if (success) {
        // Refresh component state
        setIsRealSensors(true);
        const status = ActivityRecognitionService.getSensorStatus();
        setSensorStatus(status);
        Alert.alert('Success', '🔬 Real sensor mode activated! You should now see actual sensor data.');
      } else {
        Alert.alert('Failed', '❌ Could not activate real sensors. They may not be available on this device.');
      }
    } catch (error) {
      console.error('Failed to force real sensor mode:', error);
      Alert.alert('Error', 'Failed to switch to real sensor mode');
    }
  };


  const requestUnlockPermissions = async () => {
    try {
      Alert.alert(
        'Unlock Tracking Permission',
        'This app needs access to usage stats to track phone unlocks. You will be redirected to Android settings where you need to manually enable "Usage access" for this app.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: async () => {
              const success = await ActivityRecognitionService.requestUnlockTrackingPermission();
              if (success) {
                Alert.alert(
                  'Permission Setup',
                  'Please enable "Usage access" for Trivana in the settings that just opened. The app will automatically check when you return.',
                  [{ text: 'OK' }]
                );
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Failed to request unlock permissions:', error);
    }
  };

  const testUnlockTracking = async () => {
    try {
      const metrics = await ActivityRecognitionService.getTodayUnlockMetrics();
      const weeklyMetrics = await ActivityRecognitionService.getWeeklyUnlockMetrics();
      
      const testText = `
📱 Today's Unlock Metrics:
• Unlock Count: ${metrics.unlockCount}
• Screen Time: ${ActivityRecognitionService.formatScreenTime(metrics.totalScreenTime)}
• Avg Session: ${ActivityRecognitionService.formatScreenTime(metrics.averageSessionDuration)}

📊 Weekly Unlock Metrics:
• Unlock Count: ${weeklyMetrics.unlockCount}
• Screen Time: ${ActivityRecognitionService.formatScreenTime(weeklyMetrics.totalScreenTime)}
• Avg Session: ${ActivityRecognitionService.formatScreenTime(weeklyMetrics.averageSessionDuration)}

Platform: ${Platform.OS}
Permission: ${unlockPermissionGranted ? '✅ Granted' : '❌ Not granted'}
      `;
      
      Alert.alert('Unlock Tracking Test', testText, [{ text: 'OK' }]);
    } catch (error) {
      Alert.alert('Test Failed', `Error: ${error.message || error}`);
    }
  };

  const requestCallPermissions = async () => {
    try {
      const granted = await ActivityRecognitionService.requestCallTrackingPermissions();
      if (granted) {
        Alert.alert('Success', 'Call tracking permissions granted');
        checkCallPermissions();
        updateCallMetrics();
      } else {
        Alert.alert('Permission Denied', 'Call tracking permissions are required to track call patterns');
      }
    } catch (error) {
      console.error('Failed to request call permissions:', error);
    }
  };

  const toggleCallDetection = async () => {
    try {
      if (callDetectionActive) {
        ActivityRecognitionService.stopCallDetection();
        setCallDetectionActive(false);
        Alert.alert('Success', 'Call detection stopped');
      } else {
        const success = ActivityRecognitionService.startCallDetection((event, phoneNumber) => {
          console.log(`📞 Call event: ${event}`, phoneNumber);
        });
        if (success) {
          setCallDetectionActive(true);
          Alert.alert('Success', 'Call detection started');
        } else {
          Alert.alert('Error', 'Failed to start call detection');
        }
      }
    } catch (error) {
      console.error('Failed to toggle call detection:', error);
    }
  };

  const testCallTracking = async () => {
    try {
      const metrics = await ActivityRecognitionService.getTodayCallMetrics();
      const weeklyMetrics = await ActivityRecognitionService.getWeeklyCallMetrics();
      
      const testText = `
📞 Today's Call Metrics:
• Total Calls: ${metrics.callCount}
• Incoming: ${metrics.incomingCalls}
• Outgoing: ${metrics.outgoingCalls}
• Missed: ${metrics.missedCalls}
• Total Duration: ${ActivityRecognitionService.formatCallDuration(metrics.totalCallDuration)}
• Avg Duration: ${ActivityRecognitionService.formatCallDuration(metrics.averageCallDuration)}

📊 Weekly Call Metrics:
• Total Calls: ${weeklyMetrics.callCount}
• Total Duration: ${ActivityRecognitionService.formatCallDuration(weeklyMetrics.totalCallDuration)}

Platform: ${Platform.OS}
Permissions: Call Log ${callPermissionsGranted.callLog ? '✅' : '❌'}, Phone State ${callPermissionsGranted.phoneState ? '✅' : '❌'}
      `;
      
      Alert.alert('Call Tracking Test', testText, [{ text: 'OK' }]);
    } catch (error) {
      Alert.alert('Test Failed', `Error: ${error.message || error}`);
    }
  };

  // Phase 1 auto-initialization
  const initializePhase1 = async () => {
    try {
      // Auto-initialize and start tracking
      const initialized = await AutoTrackingService.initializeAutoTracking();
      
      if (initialized) {
        // Auto-set home location from stored user data
        await autoSetHomeLocation();
        await updatePhase1Data();
      }
    } catch (error) {
      console.error('Failed to initialize Phase 1:', error);
    }
  };

  // Update Phase 1 data
  const updatePhase1Data = async () => {
    try {
      const [summary, status] = await Promise.all([
        Phase1Manager.getTodaySummary(),
        Phase1Manager.getStatus(),
      ]);
      
      setPhase1Summary(summary);
      setPhase1Status(status);
      setPhase1Tracking(status.tracking);
    } catch (error) {
      console.error('Failed to update Phase 1 data:', error);
    }
  };

  // Auto-set home location from user data
  const autoSetHomeLocation = async () => {
    try {
      const storedLocation = await AutoTrackingService.getStoredHomeLocation();
      if (storedLocation) {
        await Phase1Manager.setHomeLocation(
          storedLocation.coordinates.latitude,
          storedLocation.coordinates.longitude
        );
      }
    } catch (error) {
      console.error('Failed to auto-set home location:', error);
    }
  };

  const showDebugInfo = () => {
    const debugInfo = ActivityRecognitionService.getDebugInfo();
    const debugText = `
Debug Information:
• Platform: ${debugInfo.platform}
• Emulator Detected: ${debugInfo.isEmulator}
• Using Real Sensors: ${debugInfo.useRealSensors}
• Service Running: ${debugInfo.isRunning}

Device Info:
• Model: ${debugInfo.platformConstants?.Model || 'Unknown'}
• Brand: ${debugInfo.platformConstants?.Brand || 'Unknown'}
• Manufacturer: ${debugInfo.platformConstants?.Manufacturer || 'Unknown'}

Auto Data Collection:
• Status: ${phase1Tracking ? '✅ Active' : '❌ Inactive'}
• Visits: ${phase1Summary?.locationSummary.totalVisits || '0'}
• Active Minutes: ${phase1Summary?.activitySummary.totalActiveMinutes || '0'}

Unlock Tracking:
• Permission Granted: ${unlockPermissionGranted ? '✅' : '❌'}
• Today's Unlocks: ${unlockMetrics?.unlockCount || 'N/A'}
• Screen Time: ${unlockMetrics ? ActivityRecognitionService.formatScreenTime(unlockMetrics.totalScreenTime) : 'N/A'}

Call Tracking:
• Call Log Permission: ${callPermissionsGranted.callLog ? '✅' : '❌'}
• Phone State Permission: ${callPermissionsGranted.phoneState ? '✅' : '❌'}
• Today's Calls: ${callMetrics?.callCount || 'N/A'}
• Detection Active: ${callDetectionActive ? '✅' : '❌'}
    `;
    
    Alert.alert('Debug Information', debugText, [{ text: 'OK' }]);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Activity Tracking for I-HOPE</Text>
        <Text style={styles.subtitle}>
          Collecting movement data for mental health insights
        </Text>
        {isRealSensors && (
          <Text style={styles.realSensorsBadge}>
            🔬 Real Sensors Active - Collecting Actual Data
          </Text>
        )}
      </View>

      <View style={styles.statusSection}>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Tracking Status:</Text>
          <Switch
            value={isTracking}
            onValueChange={(value) => {
              if (value) {
                startTracking();
              } else {
                stopTracking();
              }
            }}
            trackColor={{ false: '#767577', true: '#4CAF50' }}
            thumbColor={isTracking ? '#ffffff' : '#f4f3f4'}
          />
        </View>
        
        <Text style={[styles.statusText, { color: isTracking ? '#4CAF50' : '#666' }]}>
          {isTracking ? 'Active' : 'Inactive'}
        </Text>
        
        {isRealSensors && sensorStatus && (
          <View style={styles.sensorStatusContainer}>
            <Text style={styles.sensorStatusTitle}>Sensor Status:</Text>
            <View style={styles.sensorStatusRow}>
              <Text style={[styles.sensorIndicator, { color: sensorStatus.accelerometer ? '#4CAF50' : '#f44336' }]}>
                📱 Accelerometer: {sensorStatus.accelerometer ? 'Active' : 'Inactive'}
              </Text>
              <Text style={[styles.sensorIndicator, { color: sensorStatus.gyroscope ? '#4CAF50' : '#f44336' }]}>
                🔄 Gyroscope: {sensorStatus.gyroscope ? 'Active' : 'Inactive'}
              </Text>
            </View>
          </View>
        )}
      </View>

      {currentData && (
        <View style={styles.dataSection}>
          <Text style={styles.sectionTitle}>Today's Activity Summary</Text>
          <View style={styles.activityGrid}>
            <View style={styles.activityItem}>
              <Text style={styles.activityValue}>{currentData.act_walking_ep_0}</Text>
              <Text style={styles.activityLabel}>Walking</Text>
            </View>
            <View style={styles.activityItem}>
              <Text style={styles.activityValue}>{currentData.act_running_ep_0}</Text>
              <Text style={styles.activityLabel}>Running</Text>
            </View>
            <View style={styles.activityItem}>
              <Text style={styles.activityValue}>{currentData.act_on_bike_ep_0}</Text>
              <Text style={styles.activityLabel}>Biking</Text>
            </View>
            <View style={styles.activityItem}>
              <Text style={styles.activityValue}>{currentData.act_still_ep_0}</Text>
              <Text style={styles.activityLabel}>Still</Text>
            </View>
          </View>
          
          {/* Show unlock and call metrics if available in activity data */}
          {(currentData.unlock_count !== undefined || currentData.call_count !== undefined) && (
            <View style={styles.integratedDataSection}>
              <Text style={styles.integratedDataTitle}>Phone Usage (Integrated)</Text>
              <View style={styles.integratedDataGrid}>
                {currentData.unlock_count !== undefined && (
                  <>
                    <View style={styles.integratedDataItem}>
                      <Text style={styles.integratedDataValue}>{currentData.unlock_count || 0}</Text>
                      <Text style={styles.integratedDataLabel}>Unlocks</Text>
                    </View>
                    <View style={styles.integratedDataItem}>
                      <Text style={styles.integratedDataValue}>
                        {currentData.screen_time_duration ? 
                          ActivityRecognitionService.formatScreenTime(currentData.screen_time_duration) : '0m'}
                      </Text>
                      <Text style={styles.integratedDataLabel}>Screen Time</Text>
                    </View>
                  </>
                )}
                {currentData.call_count !== undefined && (
                  <>
                    <View style={styles.integratedDataItem}>
                      <Text style={styles.integratedDataValue}>{currentData.call_count || 0}</Text>
                      <Text style={styles.integratedDataLabel}>Calls</Text>
                    </View>
                    <View style={styles.integratedDataItem}>
                      <Text style={styles.integratedDataValue}>
                        {currentData.total_call_duration ? 
                          ActivityRecognitionService.formatCallDuration(currentData.total_call_duration) : '0s'}
                      </Text>
                      <Text style={styles.integratedDataLabel}>Call Time</Text>
                    </View>
                  </>
                )}
              </View>
            </View>
          )}
        </View>
      )}

      {/* Unlock Tracking Section */}
      <View style={styles.unlockSection}>
        <Text style={styles.sectionTitle}>📱 Phone Unlock Tracking</Text>
        
        {Platform.OS === 'ios' ? (
          <View style={styles.iosNotice}>
            <Text style={styles.iosNoticeText}>
              🍎 iOS: Unlock tracking not available (returns 0 as designed)
            </Text>
          </View>
        ) : !unlockLibraryAvailable ? (
          <View style={styles.errorNotice}>
            <Text style={styles.errorNoticeText}>
              ⚠️ Usage Stats Library Not Available
            </Text>
            <Text style={styles.errorNoticeSubtext}>
              The @justdice/react-native-usage-stats library may not be properly linked. 
              Try rebuilding the app or check the installation.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.permissionRow}>
              <Text style={styles.permissionLabel}>Usage Access Permission:</Text>
              <Text style={[styles.permissionStatus, { color: unlockPermissionGranted ? '#4CAF50' : '#f44336' }]}>
                {unlockPermissionGranted ? '✅ Granted' : '❌ Not granted'}
              </Text>
            </View>
            
            {!unlockPermissionGranted && (
              <TouchableOpacity style={styles.permissionButton} onPress={requestUnlockPermissions}>
                <Text style={styles.permissionButtonText}>Grant Unlock Tracking Permission</Text>
              </TouchableOpacity>
            )}
            
            {unlockMetrics && (
              <View style={styles.unlockMetricsGrid}>
                <View style={styles.unlockMetricItem}>
                  <Text style={styles.unlockMetricValue}>{unlockMetrics.unlockCount}</Text>
                  <Text style={styles.unlockMetricLabel}>Today's Unlocks</Text>
                </View>
                <View style={styles.unlockMetricItem}>
                  <Text style={styles.unlockMetricValue}>
                    {ActivityRecognitionService.formatScreenTime(unlockMetrics.totalScreenTime)}
                  </Text>
                  <Text style={styles.unlockMetricLabel}>Screen Time</Text>
                </View>
                <View style={styles.unlockMetricItem}>
                  <Text style={styles.unlockMetricValue}>
                    {ActivityRecognitionService.formatScreenTime(unlockMetrics.averageSessionDuration)}
                  </Text>
                  <Text style={styles.unlockMetricLabel}>Avg Session</Text>
                </View>
              </View>
            )}
            
            <View style={styles.unlockButtonRow}>
              <TouchableOpacity style={styles.testButton} onPress={testUnlockTracking}>
                <Text style={styles.testButtonText}>📊 Test Unlock Tracking</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.refreshButton} onPress={() => {
                checkUnlockPermissions();
                updateUnlockMetrics();
                checkCallPermissions();
                updateCallMetrics();
              }}>
                <Text style={styles.refreshButtonText}>🔄 Refresh All</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      {/* Phase 1 Data Collection Section */}
      <View style={styles.phase1Section}>
        <Text style={styles.sectionTitle}>📊 Advanced Data Collection</Text>
        <Text style={styles.phase1Subtitle}>
          Automatic tracking for mental health insights
        </Text>
        
        <View style={styles.phase1StatusContainer}>
          <Text style={[styles.statusText, { color: phase1Tracking ? '#4CAF50' : '#666', textAlign: 'center', fontSize: 16 }]}>
            {phase1Tracking ? '✅ Active & Collecting Data' : '⏳ Initializing...'}
          </Text>
        </View>

        {phase1Summary && (
          <View style={styles.phase1DataContainer}>
            <Text style={styles.phase1DataTitle}>Today's Summary</Text>
            
            {/* Location Summary */}
            <View style={styles.phase1DataSection}>
              <Text style={styles.phase1DataSectionTitle}>📍 Location Data</Text>
              <View style={styles.phase1MetricsGrid}>
                <View style={styles.phase1MetricItem}>
                  <Text style={styles.phase1MetricValue}>{phase1Summary.locationSummary.totalVisits}</Text>
                  <Text style={styles.phase1MetricLabel}>Visits</Text>
                </View>
                <View style={styles.phase1MetricItem}>
                  <Text style={styles.phase1MetricValue}>{phase1Summary.locationSummary.topLocation}</Text>
                  <Text style={styles.phase1MetricLabel}>Top Location</Text>
                </View>
                <View style={styles.phase1MetricItem}>
                  <Text style={styles.phase1MetricValue}>{Math.round(phase1Summary.locationSummary.dwellTime)}m</Text>
                  <Text style={styles.phase1MetricLabel}>Dwell Time</Text>
                </View>
              </View>
            </View>

            {/* Activity Summary */}
            <View style={styles.phase1DataSection}>
              <Text style={styles.phase1DataSectionTitle}>🚶 Activity Data</Text>
              <View style={styles.phase1MetricsGrid}>
                <View style={styles.phase1MetricItem}>
                  <Text style={styles.phase1MetricValue}>{phase1Summary.activitySummary.totalActiveMinutes}m</Text>
                  <Text style={styles.phase1MetricLabel}>Active</Text>
                </View>
                <View style={styles.phase1MetricItem}>
                  <Text style={styles.phase1MetricValue}>{phase1Summary.activitySummary.topActivity}</Text>
                  <Text style={styles.phase1MetricLabel}>Top Activity</Text>
                </View>
                <View style={styles.phase1MetricItem}>
                  <Text style={styles.phase1MetricValue}>{phase1Summary.activitySummary.sedentaryTime}m</Text>
                  <Text style={styles.phase1MetricLabel}>Sedentary</Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Call Tracking Section */}
      <View style={styles.callSection}>
        <Text style={styles.sectionTitle}>📞 Call Tracking</Text>
        
        {Platform.OS === 'ios' ? (
          <View style={styles.iosNotice}>
            <Text style={styles.iosNoticeText}>
              🍎 iOS: Limited call tracking (logs not accessible)
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.permissionRow}>
              <Text style={styles.permissionLabel}>Call Log Permission:</Text>
              <Text style={[styles.permissionStatus, { color: callPermissionsGranted.callLog ? '#4CAF50' : '#f44336' }]}>
                {callPermissionsGranted.callLog ? '✅ Granted' : '❌ Not granted'}
              </Text>
            </View>
            
            <View style={styles.permissionRow}>
              <Text style={styles.permissionLabel}>Phone State Permission:</Text>
              <Text style={[styles.permissionStatus, { color: callPermissionsGranted.phoneState ? '#4CAF50' : '#f44336' }]}>
                {callPermissionsGranted.phoneState ? '✅ Granted' : '❌ Not granted'}
              </Text>
            </View>
            
            {(!callPermissionsGranted.callLog || !callPermissionsGranted.phoneState) && (
              <TouchableOpacity style={styles.permissionButton} onPress={requestCallPermissions}>
                <Text style={styles.permissionButtonText}>Grant Call Tracking Permissions</Text>
              </TouchableOpacity>
            )}
            
            {callMetrics && (
              <View style={styles.callMetricsGrid}>
                <View style={styles.callMetricItem}>
                  <Text style={styles.callMetricValue}>{callMetrics.callCount}</Text>
                  <Text style={styles.callMetricLabel}>Total Calls</Text>
                </View>
                <View style={styles.callMetricItem}>
                  <Text style={styles.callMetricValue}>{callMetrics.incomingCalls}</Text>
                  <Text style={styles.callMetricLabel}>Incoming</Text>
                </View>
                <View style={styles.callMetricItem}>
                  <Text style={styles.callMetricValue}>{callMetrics.outgoingCalls}</Text>
                  <Text style={styles.callMetricLabel}>Outgoing</Text>
                </View>
                <View style={styles.callMetricItem}>
                  <Text style={styles.callMetricValue}>{callMetrics.missedCalls}</Text>
                  <Text style={styles.callMetricLabel}>Missed</Text>
                </View>
                <View style={styles.callMetricItem}>
                  <Text style={styles.callMetricValue}>
                    {ActivityRecognitionService.formatCallDuration(callMetrics.totalCallDuration)}
                  </Text>
                  <Text style={styles.callMetricLabel}>Total Duration</Text>
                </View>
                <View style={styles.callMetricItem}>
                  <Text style={styles.callMetricValue}>
                    {ActivityRecognitionService.formatCallDuration(callMetrics.averageCallDuration)}
                  </Text>
                  <Text style={styles.callMetricLabel}>Avg Duration</Text>
                </View>
              </View>
            )}
            
            <View style={styles.callButtonRow}>
              <TouchableOpacity 
                style={[styles.callDetectionButton, { backgroundColor: callDetectionActive ? '#f44336' : '#4CAF50' }]} 
                onPress={toggleCallDetection}
              >
                <Text style={styles.callDetectionButtonText}>
                  {callDetectionActive ? '🛑 Stop Detection' : '▶️ Start Detection'}
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.testCallButton} onPress={testCallTracking}>
                <Text style={styles.testCallButtonText}>📊 Test Call Tracking</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>

      <View style={styles.actionSection}>
        <TouchableOpacity style={styles.actionButton} onPress={processTodaysData}>
          <Text style={styles.actionButtonText}>Process Today's Data</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.actionButton} onPress={exportData}>
          <Text style={styles.actionButtonText}>Export for I-HOPE</Text>
        </TouchableOpacity>
        
        {/* Debug/Override buttons */}
        <View style={styles.debugSection}>
          <Text style={styles.debugTitle}>Testing & Debug</Text>
          <View style={styles.debugButtonRow}>
            <TouchableOpacity 
              style={[styles.debugButton, styles.realSensorButton]} 
              onPress={forceRealSensorMode}
            >
              <Text style={styles.debugButtonText}>🔬 Force Real Sensors</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.debugInfoButton} onPress={showDebugInfo}>
            <Text style={styles.debugButtonText}>📊 Show Debug Info</Text>
          </TouchableOpacity>
        </View>
        
        <TouchableOpacity 
          style={[styles.actionButton, styles.dangerButton]} 
          onPress={clearAllData}
        >
          <Text style={[styles.actionButtonText, styles.dangerButtonText]}>
            Clear All Data
          </Text>
        </TouchableOpacity>
      </View>

      {todayFeatures && (
        <View style={styles.featuresSection}>
          <Text style={styles.sectionTitle}>I-HOPE Features (Today)</Text>
          <Text style={styles.featureText}>
            Physical Activity Score: {
              (todayFeatures.act_walking_ep_0 + todayFeatures.act_running_ep_0 + 
               todayFeatures.act_on_bike_ep_0 + todayFeatures.act_on_foot_ep_0) / 
              Math.max(1, todayFeatures.act_still_ep_0 + 1)
            }
          </Text>
          <Text style={styles.infoText}>
            Data collected: {new Date(todayFeatures.timestamp).toLocaleString()}
          </Text>
        </View>
      )}


      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>About I-HOPE Integration</Text>
        <Text style={styles.infoText}>
          This component collects activity recognition data for the I-HOPE model for mental health prediction. 
          The model analyzes movement patterns to provide insights into your behavioral health indicators.
        </Text>
        {isRealSensors ? (
          <Text style={styles.infoText}>
            🔬 <Text style={styles.boldText}>Real Mode:</Text> Using your device's accelerometer and gyroscope
            to detect actual movement. Data reflects your real activities: Walking, Running, Biking, and Stationary periods.
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#4CAF50',
    padding: 20,
    borderRadius: 10,
    margin: 15,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  emulatorBadge: {
    fontSize: 12,
    color: '#FFD700',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
    textAlign: 'center',
    fontWeight: '600',
  },
  realSensorsBadge: {
    fontSize: 12,
    color: '#4CAF50',
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
    textAlign: 'center',
    fontWeight: '600',
  },
  statusSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statusLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  dataSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  activityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  activityItem: {
    width: '48%',
    backgroundColor: '#f8f8f8',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  activityValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 5,
  },
  activityLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  actionSection: {
    margin: 15,
  },
  actionButton: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  dangerButton: {
    backgroundColor: '#f44336',
  },
  dangerButtonText: {
    color: 'white',
  },
  featuresSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  featureText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 5,
  },
  infoSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 8,
  },
  mockControlSection: {
    backgroundColor: '#FFF9C4',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFD700',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  mockDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    fontStyle: 'italic',
  },
  mockButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mockButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  sedentaryButton: {
    backgroundColor: '#9E9E9E',
  },
  mixedButton: {
    backgroundColor: '#2196F3',
  },
  activeButton: {
    backgroundColor: '#FF5722',
  },
  mockButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  sensorStatusContainer: {
    marginTop: 15,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  sensorStatusTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  sensorStatusRow: {
    flexDirection: 'column',
    gap: 4,
  },
  sensorIndicator: {
    fontSize: 12,
    fontWeight: '500',
  },
  boldText: {
    fontWeight: 'bold',
  },
  debugSection: {
    backgroundColor: '#e3f2fd',
    padding: 15,
    borderRadius: 8,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: '#2196F3',
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
    textAlign: 'center',
  },
  debugButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  debugButton: {
    flex: 1,
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  realSensorButton: {
    backgroundColor: '#4CAF50',
  },
  mockButton: {
    backgroundColor: '#FF9800',
  },
  debugInfoButton: {
    backgroundColor: '#2196F3',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  debugButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  unlockSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  iosNotice: {
    backgroundColor: '#f0f0f0',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  iosNoticeText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  permissionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  permissionStatus: {
    fontSize: 14,
    fontWeight: '600',
  },
  permissionButton: {
    backgroundColor: '#FF9800',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 15,
  },
  permissionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  unlockMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  unlockMetricItem: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  unlockMetricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FF9800',
    marginBottom: 5,
  },
  unlockMetricLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  testButton: {
    flex: 1,
    backgroundColor: '#9C27B0',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  testButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  unlockButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  refreshButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  integratedDataSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  integratedDataTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF9800',
    marginBottom: 15,
    textAlign: 'center',
  },
  integratedDataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  integratedDataItem: {
    width: '48%',
    backgroundColor: '#fff3e0',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FFB74D',
  },
  integratedDataValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F57C00',
    marginBottom: 5,
  },
  integratedDataLabel: {
    fontSize: 11,
    color: '#E65100',
    textAlign: 'center',
    fontWeight: '600',
  },
  callSection: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  callMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  callMetricItem: {
    width: '32%',
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 10,
  },
  callMetricValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 5,
  },
  callMetricLabel: {
    fontSize: 10,
    color: '#666',
    textAlign: 'center',
  },
  callButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  callDetectionButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  callDetectionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  testCallButton: {
    flex: 1,
    backgroundColor: '#9C27B0',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  testCallButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  errorNotice: {
    backgroundColor: '#ffebee',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#f44336',
  },
  errorNoticeText: {
    fontSize: 14,
    color: '#d32f2f',
    textAlign: 'center',
    fontWeight: '600',
    marginBottom: 8,
  },
  errorNoticeSubtext: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    lineHeight: 16,
  },
  // Phase 1 styles
  phase1Section: {
    backgroundColor: 'white',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: '#6366F1',
  },
  phase1Subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  phase1StatusContainer: {
    marginBottom: 20,
  },
  phase1PermissionsContainer: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  phase1PermissionsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  phase1DataContainer: {
    marginBottom: 20,
  },
  phase1DataTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#6366F1',
    marginBottom: 16,
    textAlign: 'center',
  },
  phase1DataSection: {
    marginBottom: 16,
  },
  phase1DataSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  phase1MetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  phase1MetricItem: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  phase1MetricValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#6366F1',
    marginBottom: 4,
  },
  phase1MetricLabel: {
    fontSize: 11,
    color: '#666',
    textAlign: 'center',
  },
  phase1ButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  phase1Button: {
    flex: 1,
    backgroundColor: '#6366F1',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  phase1ButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default ActivityTrackingComponent;