import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  AppState,
  TouchableOpacity,
  Alert,
} from 'react-native';
import ActivityRecognitionService from '../../services/activityRecognitionService';
import { UnlockMetrics } from '../../services/unlockTrackingService';

interface PhoneUsageTrackingScreenProps {
  userId: string;
}

const PhoneUsageTrackingScreen: React.FC<PhoneUsageTrackingScreenProps> = ({ userId }) => {
  const [unlockMetrics, setUnlockMetrics] = useState<UnlockMetrics | null>(null);
  const [weeklyMetrics, setWeeklyMetrics] = useState<UnlockMetrics | null>(null);
  const [unlockPermissionGranted, setUnlockPermissionGranted] = useState(false);
  const [unlockLibraryAvailable, setUnlockLibraryAvailable] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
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
        setTimeout(() => {
          checkUnlockPermissions();
          updateMetrics();
        }, 1000);
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, []);

  const initializeTracking = async () => {
    try {
      await ActivityRecognitionService.initialize(userId);
      await checkUnlockPermissions();
      await updateMetrics();
      startAutoCollection();
    } catch (error) {
      console.error('Failed to initialize phone usage tracking:', error);
    }
  };

  const checkUnlockPermissions = async () => {
    try {
      const permissions = await ActivityRecognitionService.getUnlockTrackingPermissionStatus();
      setUnlockPermissionGranted(permissions.unlockDataGranted);
      setUnlockLibraryAvailable(permissions.unlockLibraryAvailable);
      
      // Auto-start unlock tracking if available
      if (permissions.unlockDataGranted && permissions.unlockLibraryAvailable) {
        const isActive = ActivityRecognitionService.isUnlockTrackingActive();
        setIsTracking(isActive);
        if (!isActive) {
          ActivityRecognitionService.startUnlockTracking();
          setIsTracking(true);
        }
      }
    } catch (error) {
      console.error('Permission check failed:', error);
    }
  };

  const updateMetrics = async () => {
    try {
      const todayMetrics = await ActivityRecognitionService.getTodayUnlockMetrics();
      const weekMetrics = await ActivityRecognitionService.getWeeklyUnlockMetrics();
      
      setUnlockMetrics(todayMetrics);
      setWeeklyMetrics(weekMetrics);
      setIsTracking(ActivityRecognitionService.isUnlockTrackingActive());
    } catch (error) {
      console.error('Failed to update metrics:', error);
    }
  };

  const startAutoCollection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    // Auto-refresh metrics every 60 seconds
    intervalRef.current = setInterval(() => {
      updateMetrics();
    }, 60000);
  };

  const formatDuration = (milliseconds: number): string => {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const getUsageIntensity = (unlocks: number): { text: string; color: string } => {
    if (unlocks < 20) return { text: 'Light', color: '#4CAF50' };
    if (unlocks < 50) return { text: 'Moderate', color: '#FF9800' };
    if (unlocks < 100) return { text: 'Heavy', color: '#FF5722' };
    return { text: 'Very Heavy', color: '#D32F2F' };
  };

  const testPermissionDirect = async () => {
    try {
      console.log('🧪 Direct permission test started...');
      
      // Import the usage stats library directly
      const usageStats = require('@justdice/react-native-usage-stats');
      console.log('📱 Library imported:', Object.keys(usageStats));
      console.log('📱 EventFrequency:', usageStats.EventFrequency);
      
      // Test permission check
      const hasPermission = await usageStats.checkForPermission();
      console.log('🔍 Direct permission result:', hasPermission);
      
      if (hasPermission) {
        // Test actual data query if permission is granted
        try {
          const endTime = Date.now();
          const startTime = endTime - (24 * 60 * 60 * 1000); // 24 hours ago
          
          console.log('📊 Testing usage query with times:', { 
            startTime: parseInt(String(startTime)), 
            endTime: parseInt(String(endTime)),
            startType: typeof parseInt(String(startTime)),
            endType: typeof parseInt(String(endTime))
          });
          
          const data = await usageStats.queryUsageStats(
            usageStats.EventFrequency.INTERVAL_DAILY,
            parseInt(String(startTime)),
            parseInt(String(endTime))
          );
          
          console.log('📈 Query successful! Data length:', data?.length || 0);
          Alert.alert('Success!', `Permission: ${hasPermission}\nData entries: ${data?.length || 0}`);
          
        } catch (queryError) {
          console.error('❌ Query error:', queryError);
          Alert.alert('Query Error', `Permission OK, but query failed: ${queryError.message}`);
        }
      } else {
        Alert.alert(
          'Permission Test Result',
          `Permission granted: ${hasPermission}\nTap "Open Settings" to grant permission.`,
          [
            {
              text: 'Open Settings',
              onPress: () => usageStats.showUsageAccessSettings('')
            },
            { text: 'OK' }
          ]
        );
      }
      
    } catch (error) {
      console.error('❌ Direct test error:', error);
      Alert.alert('Test Error', `Error: ${error.message}`);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>📱 Phone Usage Tracking</Text>
        <Text style={styles.subtitle}>Automatic phone interaction monitoring</Text>
      </View>

      {/* Status Section */}
      <View style={styles.statusSection}>
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>📊 Tracking Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Usage Tracking:</Text>
            <Text style={[styles.statusValue, { color: isTracking ? '#4CAF50' : '#FF5722' }]}>
              {isTracking ? '🟢 Active' : '🔴 Inactive'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Permissions:</Text>
            <Text style={[styles.statusValue, { color: unlockPermissionGranted ? '#4CAF50' : '#FF9800' }]}>
              {unlockPermissionGranted ? '✅ Granted' : '⚠️ Limited'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Platform:</Text>
            <Text style={styles.statusValue}>{Platform.OS === 'android' ? '🤖 Android' : '🍎 iOS'}</Text>
          </View>
          
          <TouchableOpacity 
            style={styles.testButton}
            onPress={testPermissionDirect}
          >
            <Text style={styles.testButtonText}>🧪 Test Permission Direct</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Today's Metrics */}
      {unlockMetrics && (
        <View style={styles.metricsSection}>
          <Text style={styles.sectionTitle}>📅 Today's Phone Usage</Text>
          <View style={styles.metricsGrid}>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{unlockMetrics.unlockCount}</Text>
              <Text style={styles.metricLabel}>Phone Unlocks</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{formatDuration(unlockMetrics.totalScreenTime)}</Text>
              <Text style={styles.metricLabel}>Screen Time</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{formatDuration(unlockMetrics.averageSessionTime)}</Text>
              <Text style={styles.metricLabel}>Avg Session</Text>
            </View>
          </View>
          
          <View style={styles.intensitySection}>
            <View style={styles.intensityCard}>
              <Text style={styles.intensityLabel}>Usage Intensity</Text>
              <Text style={[styles.intensityValue, { color: getUsageIntensity(unlockMetrics.unlockCount).color }]}>
                {getUsageIntensity(unlockMetrics.unlockCount).text}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Weekly Summary */}
      {weeklyMetrics && (
        <View style={styles.summarySection}>
          <Text style={styles.sectionTitle}>📊 7-Day Summary</Text>
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Unlocks:</Text>
              <Text style={styles.summaryValue}>{weeklyMetrics.unlockCount}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Screen Time:</Text>
              <Text style={styles.summaryValue}>{formatDuration(weeklyMetrics.totalScreenTime)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Daily Average:</Text>
              <Text style={styles.summaryValue}>{Math.round(weeklyMetrics.unlockCount / 7)} unlocks</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Avg Session:</Text>
              <Text style={styles.summaryValue}>{formatDuration(weeklyMetrics.averageSessionTime)}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Usage Patterns */}
      {unlockMetrics && (
        <View style={styles.patternsSection}>
          <Text style={styles.sectionTitle}>🕐 Usage Patterns</Text>
          <View style={styles.patternsCard}>
            <View style={styles.patternRow}>
              <Text style={styles.patternLabel}>First unlock today:</Text>
              <Text style={styles.patternValue}>
                {unlockMetrics.firstUnlockTime ? new Date(unlockMetrics.firstUnlockTime).toLocaleTimeString() : 'N/A'}
              </Text>
            </View>
            <View style={styles.patternRow}>
              <Text style={styles.patternLabel}>Last unlock:</Text>
              <Text style={styles.patternValue}>
                {unlockMetrics.lastUnlockTime ? new Date(unlockMetrics.lastUnlockTime).toLocaleTimeString() : 'N/A'}
              </Text>
            </View>
            <View style={styles.patternRow}>
              <Text style={styles.patternLabel}>Active hours:</Text>
              <Text style={styles.patternValue}>
                {unlockMetrics.firstUnlockTime && unlockMetrics.lastUnlockTime ? 
                  `${Math.round((unlockMetrics.lastUnlockTime - unlockMetrics.firstUnlockTime) / (1000 * 60 * 60))}h` : 'N/A'}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Info Section */}
      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>ℹ️ About Phone Usage Tracking</Text>
        <Text style={styles.infoText}>
          Phone usage tracking uses Android's UsageStats API to monitor app usage and estimate screen unlocks. 
          All data stays secure on your device and helps understand your digital behavior patterns.
        </Text>
        <Text style={styles.infoText}>
          <Text style={styles.infoTitle}>How it works:</Text>
          {'\n'}• Tracks app foreground time to estimate screen sessions
          {'\n'}• Calculates unlock count from app usage patterns  
          {'\n'}• Monitors usage timing for daily patterns
          {'\n'}• Updates data every 60 seconds automatically
        </Text>
        {!unlockPermissionGranted && (
          <Text style={styles.warningText}>
            ⚠️ Limited permissions: Usage data may be incomplete. Grant usage access permissions in Settings for full functionality.
          </Text>
        )}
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
    backgroundColor: '#9C27B0',
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  statusSection: {
    padding: 15,
  },
  statusCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statusLabel: {
    fontSize: 16,
    color: '#666',
  },
  statusValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  metricsSection: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  metricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metricCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 3,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  metricNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#9C27B0',
    marginBottom: 5,
    textAlign: 'center',
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  intensitySection: {
    alignItems: 'center',
  },
  intensityCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    minWidth: 150,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  intensityLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  intensityValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  summarySection: {
    padding: 15,
  },
  summaryCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 16,
    color: '#666',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  patternsSection: {
    padding: 15,
  },
  patternsCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  patternRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  patternLabel: {
    fontSize: 16,
    color: '#666',
  },
  patternValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'monospace',
  },
  infoSection: {
    padding: 15,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 10,
  },
  warningText: {
    fontSize: 14,
    color: '#FF9800',
    lineHeight: 20,
    fontStyle: 'italic',
    marginTop: 5,
  },
  testButton: {
    backgroundColor: '#2196F3',
    borderRadius: 8,
    padding: 12,
    marginTop: 15,
    alignItems: 'center',
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
});

export default PhoneUsageTrackingScreen;