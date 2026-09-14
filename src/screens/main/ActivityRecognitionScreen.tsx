import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  AppState,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import ActivityRecognitionService, { ActivityData } from '../../services/activityRecognitionService';
import IHOPEDataProcessor, { IHOPEFeatures } from '../../services/ihopeDataProcessor';

interface ActivityRecognitionScreenProps {
  userId: string;
}

const ActivityRecognitionScreen: React.FC<ActivityRecognitionScreenProps> = ({ userId }) => {
  const [isTracking, setIsTracking] = useState(false);
  const [currentData, setCurrentData] = useState<ActivityData | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [todayFeatures, setTodayFeatures] = useState<IHOPEFeatures | null>(null);
  const [isEmulator, setIsEmulator] = useState(false);
  const [isRealSensors, setIsRealSensors] = useState(false);
  const [sensorStatus, setSensorStatus] = useState<{ accelerometer: boolean; gyroscope: boolean } | null>(null);
  const [isCollecting, setIsCollecting] = useState(false);
  const [debugLogs, setDebugLogs] = useState<string[]>([]);
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    console.log('🏃 ActivityRecognitionScreen: Initializing...');
    addDebugLog('🏃 Activity Recognition Screen loaded');
    initializeTracking();
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [userId]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        addDebugLog('🏃 App became active - refreshing sensor status');
        setTimeout(() => {
          checkTrackingStatus();
          updateCurrentData();
        }, 1000);
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, []);

  const addDebugLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(logMessage);
    setDebugLogs(prev => [logMessage, ...prev.slice(0, 9)]);
  };

  const initializeTracking = async () => {
    try {
      addDebugLog('🔧 Initializing activity recognition services...');
      await ActivityRecognitionService.initialize(userId);
      await IHOPEDataProcessor.initialize(userId);
      
      // Check service status
      setIsEmulator(ActivityRecognitionService.isEmulatorDetected());
      setIsRealSensors(ActivityRecognitionService.isRealSensorsEnabled());
      
      addDebugLog(`📱 Environment: ${ActivityRecognitionService.isEmulatorDetected() ? 'Emulator' : 'Real Device'}`);
      addDebugLog(`🔬 Real Sensors: ${ActivityRecognitionService.isRealSensorsEnabled() ? 'Enabled' : 'Disabled'}`);
      
      // Get sensor status if using real sensors
      if (ActivityRecognitionService.isRealSensorsEnabled()) {
        const status = ActivityRecognitionService.getSensorStatus();
        setSensorStatus(status);
        addDebugLog(`📊 Sensors: Accelerometer ${status.accelerometer ? '✅' : '❌'}, Gyroscope ${status.gyroscope ? '✅' : '❌'}`);
      }
      
      
      checkTrackingStatus();
      updateCurrentData();
      ensureTrackingStarted();
      startAutoCollection();
    } catch (error) {
      addDebugLog(`❌ Failed to initialize: ${error.message || error}`);
      console.error('Failed to initialize activity recognition:', error);
    }
  };

  const checkTrackingStatus = () => {
    const running = ActivityRecognitionService.isServiceRunning();
    setIsTracking(running);
    addDebugLog(`📊 Service status: ${running ? 'Running' : 'Stopped'}`);
  };

  const updateCurrentData = async () => {
    try {
      addDebugLog('📊 Updating current activity data...');
      const data = await ActivityRecognitionService.getCurrentDayData();
      setCurrentData(data);
      
      if (data) {
        addDebugLog(`🚶 Activities: Walking=${data.act_walking_ep_0}, Running=${data.act_running_ep_0}, Still=${data.act_still_ep_0}`);
      }
    } catch (error) {
      addDebugLog(`❌ Failed to update current data: ${error.message || error}`);
    }
  };

  const startAutoCollection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    setIsCollecting(true);
    addDebugLog('🔄 Starting automatic activity data collection (every 10 seconds)');
    
    intervalRef.current = setInterval(() => {
      addDebugLog('🔄 Auto-collecting activity data...');
      updateCurrentData();
    }, 10000);
  };

  const stopAutoCollection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = undefined;
    }
    setIsCollecting(false);
    addDebugLog('⏹️ Stopped automatic activity data collection');
  };

  const requestPermissions = async (): Promise<boolean> => {
    try {
      addDebugLog('🔐 Requesting activity recognition permission...');
      const result = await request(
        Platform.OS === 'ios' 
          ? PERMISSIONS.IOS.MOTION 
          : PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION
      );

      const granted = result === RESULTS.GRANTED;
      setPermissionGranted(granted);
      
      if (granted) {
        addDebugLog('✅ Activity recognition permission granted');
      } else {
        addDebugLog(`❌ Permission denied: ${result}`);
        Alert.alert(
          'Permission Required',
          'Activity recognition permission is needed to track your movement patterns for mental health insights.',
          [{ text: 'OK' }]
        );
      }
      
      return granted;
    } catch (error) {
      addDebugLog(`❌ Permission request failed: ${error.message || error}`);
      return false;
    }
  };

  const ensureTrackingStarted = async () => {
    try {
      if (!isTracking) {
        addDebugLog('🔄 Ensuring activity tracking is started...');
        const hasPermission = await requestPermissions();
        if (!hasPermission) {
          return;
        }

        const success = await ActivityRecognitionService.startActivityRecognition();
        if (success) {
          setIsTracking(true);
          addDebugLog('✅ Activity tracking started successfully');
          updateCurrentData();
        } else {
          addDebugLog('❌ Failed to start activity tracking');
        }
      }
    } catch (error) {
      addDebugLog(`❌ Failed to ensure tracking: ${error.message || error}`);
    }
  };

  const processTodaysData = async () => {
    try {
      addDebugLog('🔄 Processing today\'s activity data...');
      const today = new Date().toISOString().split('T')[0];
      const features = await IHOPEDataProcessor.processActivityDataForDay(today);
      setTodayFeatures(features);
      addDebugLog('✅ Today\'s data processed for I-HOPE model');
    } catch (error) {
      addDebugLog(`❌ Failed to process today's data: ${error.message || error}`);
    }
  };


  const forceRealSensorMode = async () => {
    try {
      addDebugLog('🔬 Forcing real sensor mode...');
      const success = await ActivityRecognitionService.forceRealSensorMode();
      if (success) {
        // Refresh component state
        setIsRealSensors(true);
        const status = ActivityRecognitionService.getSensorStatus();
        setSensorStatus(status);
        addDebugLog('✅ Real sensor mode activated');
        Alert.alert('Success', '🔬 Real sensor mode activated! You should now see actual sensor data.');
      } else {
        addDebugLog('❌ Could not activate real sensors');
        Alert.alert('Failed', '❌ Could not activate real sensors. They may not be available on this device.');
      }
    } catch (error) {
      addDebugLog(`❌ Failed to force real sensor mode: ${error.message || error}`);
    }
  };


  const testActivityRecognition = async () => {
    try {
      addDebugLog('🧪 Running activity recognition test...');
      const data = await ActivityRecognitionService.getCurrentDayData();
      const debugInfo = ActivityRecognitionService.getDebugInfo();
      
      const testText = `
🏃 Today's Activity Data:
${data ? `• Walking: ${data.act_walking_ep_0}
• Running: ${data.act_running_ep_0}
• Biking: ${data.act_on_bike_ep_0}
• Still: ${data.act_still_ep_0}
• On Foot: ${data.act_on_foot_ep_0}` : '• No activity data available'}

🔬 System Status:
• Platform: ${debugInfo.platform}
• Emulator: ${debugInfo.isEmulator ? '✅' : '❌'}
• Real Sensors: ${debugInfo.useRealSensors ? '✅' : '❌'}
• Service Running: ${debugInfo.isRunning ? '✅' : '❌'}

📱 Device Info:
• Model: ${debugInfo.platformConstants?.Model || 'Unknown'}
• Brand: ${debugInfo.platformConstants?.Brand || 'Unknown'}
      `;
      
      addDebugLog('✅ Test completed successfully');
      Alert.alert('Activity Recognition Test Results', testText, [{ text: 'OK' }]);
    } catch (error) {
      addDebugLog(`❌ Test failed: ${error.message || error}`);
      Alert.alert('Test Failed', `Error: ${error.message || error}`);
    }
  };

  const clearDebugLogs = () => {
    setDebugLogs([]);
    addDebugLog('🧹 Debug logs cleared');
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.statusSection}>
        <View style={styles.statusHeader}>
          <Text style={styles.statusTitle}>🏃 Activity Recognition</Text>
          <View style={[styles.statusIndicator, { backgroundColor: isCollecting ? '#4CAF50' : '#f44336' }]}>
            <Text style={styles.statusIndicatorText}>
              {isCollecting ? '🟢 Collecting' : '🔴 Stopped'}
            </Text>
          </View>
        </View>
        
        <View style={styles.environmentBadges}>
          {isRealSensors && (
            <View style={styles.realSensorsBadge}>
              <Text style={styles.badgeText}>🔬 Real Sensors Active</Text>
            </View>
          )}
        </View>
        
        <Text style={[styles.statusText, { color: '#4CAF50' }]}>
          Always Active - Continuously tracking movement patterns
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

      {/* Today's Activity Summary */}
      {currentData && (
        <View style={styles.metricsSection}>
          <Text style={styles.sectionTitle}>📊 Today's Activity Summary</Text>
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
        </View>
      )}

      {/* I-HOPE Features */}
      {todayFeatures && (
        <View style={styles.metricsSection}>
          <Text style={styles.sectionTitle}>🧠 I-HOPE Analysis</Text>
          <View style={styles.featuresContainer}>
            <Text style={styles.featureText}>
              Physical Activity Score: {
                (todayFeatures.act_walking_ep_0 + todayFeatures.act_running_ep_0 + 
                 todayFeatures.act_on_bike_ep_0 + todayFeatures.act_on_foot_ep_0) / 
                Math.max(1, todayFeatures.act_still_ep_0 + 1)
              }
            </Text>
            <Text style={styles.infoText}>
              Data processed: {new Date(todayFeatures.timestamp).toLocaleString()}
            </Text>
          </View>
        </View>
      )}


      {/* Control Buttons */}
      <View style={styles.controlSection}>
        <TouchableOpacity style={styles.processButton} onPress={processTodaysData}>
          <Text style={styles.processButtonText}>🔄 Process Data</Text>
        </TouchableOpacity>
        
        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.testButton} onPress={testActivityRecognition}>
            <Text style={styles.testButtonText}>🧪 Test Recognition</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.refreshButton} onPress={updateCurrentData}>
            <Text style={styles.refreshButtonText}>🔄 Refresh Data</Text>
          </TouchableOpacity>
        </View>
        
      </View>

      {/* Debug Section */}
      <View style={styles.debugSection}>
        <View style={styles.debugHeader}>
          <Text style={styles.debugTitle}>🐛 Debug Information</Text>
          <TouchableOpacity style={styles.clearLogsButton} onPress={clearDebugLogs}>
            <Text style={styles.clearLogsText}>Clear</Text>
          </TouchableOpacity>
        </View>
        
        <View style={styles.debugLogsContainer}>
          {debugLogs.length === 0 ? (
            <Text style={styles.noLogsText}>No debug logs yet...</Text>
          ) : (
            debugLogs.map((log, index) => (
              <Text key={index} style={styles.debugLog}>
                {log}
              </Text>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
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
    borderLeftWidth: 4,
    borderLeftColor: '#9C27B0',
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  statusIndicator: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusIndicatorText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  environmentBadges: {
    marginBottom: 15,
  },
  realSensorsBadge: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    padding: 8,
    borderRadius: 6,
    marginBottom: 5,
  },
  emulatorBadge: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    padding: 8,
    borderRadius: 6,
    marginBottom: 5,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    color: '#4CAF50',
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
    marginBottom: 15,
  },
  sensorStatusContainer: {
    backgroundColor: '#f8f9fa',
    padding: 12,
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
  metricsSection: {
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
    fontSize: 16,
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
    color: '#9C27B0',
    marginBottom: 5,
  },
  activityLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  featuresContainer: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
  },
  featureText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 5,
    fontWeight: '600',
  },
  infoText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  mockControlSection: {
    backgroundColor: '#FFF9C4',
    margin: 15,
    padding: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFD700',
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
  controlSection: {
    margin: 15,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  controlButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 5,
  },
  controlButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  processButton: {
    flex: 1,
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginLeft: 5,
  },
  processButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  testButton: {
    flex: 1,
    backgroundColor: '#9C27B0',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 5,
  },
  testButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  refreshButton: {
    flex: 1,
    backgroundColor: '#FF5722',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginLeft: 5,
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  debugControlSection: {
    backgroundColor: '#e3f2fd',
    padding: 15,
    borderRadius: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#2196F3',
  },
  debugControlTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
    textAlign: 'center',
  },
  debugButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  mockDebugButton: {
    backgroundColor: '#FF9800',
  },
  debugButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  debugSection: {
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
    borderLeftColor: '#607D8B',
  },
  debugHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  debugTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  clearLogsButton: {
    backgroundColor: '#607D8B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  clearLogsText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  debugLogsContainer: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    maxHeight: 200,
  },
  debugLog: {
    fontSize: 11,
    color: '#666',
    marginBottom: 3,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  noLogsText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
  },
});

export default ActivityRecognitionScreen;