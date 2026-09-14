import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  AppState,
} from 'react-native';
import ActivityRecognitionService from '../../services/activityRecognitionService';
import { CallMetrics } from '../../services/callTrackingService';

interface CallTrackingScreenProps {
  userId: string;
}

const CallTrackingScreen: React.FC<CallTrackingScreenProps> = ({ userId }) => {
  const [callMetrics, setCallMetrics] = useState<CallMetrics | null>(null);
  const [weeklyMetrics, setWeeklyMetrics] = useState<CallMetrics | null>(null);
  const [callPermissionsGranted, setCallPermissionsGranted] = useState({ callLog: false, phoneState: false });
  const [callDetectionActive, setCallDetectionActive] = useState(false);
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
          checkCallPermissions();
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
      await checkCallPermissions();
      await updateMetrics();
      startAutoCollection();
    } catch (error) {
      console.error('Failed to initialize call tracking:', error);
    }
  };

  const checkCallPermissions = async () => {
    try {
      const permissions = await ActivityRecognitionService.getCallTrackingPermissionStatus();
      setCallPermissionsGranted({
        callLog: permissions.callLogGranted,
        phoneState: permissions.phoneStateGranted
      });
      
      // Auto-start call detection if permissions are available
      if (permissions.callLogGranted && permissions.phoneStateGranted) {
        const isActive = ActivityRecognitionService.isCallDetectionActive();
        setCallDetectionActive(isActive);
        if (!isActive) {
          ActivityRecognitionService.startCallDetection();
          setCallDetectionActive(true);
        }
      }
    } catch (error) {
      console.error('Permission check failed:', error);
    }
  };

  const updateMetrics = async () => {
    try {
      const todayMetrics = await ActivityRecognitionService.getTodayCallMetrics();
      const weekMetrics = await ActivityRecognitionService.getWeeklyCallMetrics();
      
      setCallMetrics(todayMetrics);
      setWeeklyMetrics(weekMetrics);
      setCallDetectionActive(ActivityRecognitionService.isCallDetectionActive());
    } catch (error) {
      console.error('Failed to update metrics:', error);
    }
  };

  const startAutoCollection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    // Auto-refresh metrics every 30 seconds
    intervalRef.current = setInterval(() => {
      updateMetrics();
    }, 30000);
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

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>📞 Call Tracking</Text>
        <Text style={styles.subtitle}>Automatic call pattern monitoring</Text>
      </View>

      {/* Status Section */}
      <View style={styles.statusSection}>
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>📊 Tracking Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Call Detection:</Text>
            <Text style={[styles.statusValue, { color: callDetectionActive ? '#4CAF50' : '#FF5722' }]}>
              {callDetectionActive ? '🟢 Active' : '🔴 Inactive'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Permissions:</Text>
            <Text style={[styles.statusValue, { color: (callPermissionsGranted.callLog && callPermissionsGranted.phoneState) ? '#4CAF50' : '#FF9800' }]}>
              {(callPermissionsGranted.callLog && callPermissionsGranted.phoneState) ? '✅ Granted' : '⚠️ Limited'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Platform:</Text>
            <Text style={styles.statusValue}>{Platform.OS === 'android' ? '🤖 Android' : '🍎 iOS'}</Text>
          </View>
        </View>
      </View>

      {/* Today's Metrics */}
      {callMetrics && (
        <View style={styles.metricsSection}>
          <Text style={styles.sectionTitle}>📅 Today's Call Activity</Text>
          <View style={styles.metricsGrid}>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{callMetrics.callCount}</Text>
              <Text style={styles.metricLabel}>Total Calls</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{callMetrics.incomingCalls}</Text>
              <Text style={styles.metricLabel}>Incoming</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{callMetrics.outgoingCalls}</Text>
              <Text style={styles.metricLabel}>Outgoing</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricNumber}>{callMetrics.missedCalls}</Text>
              <Text style={styles.metricLabel}>Missed</Text>
            </View>
          </View>
          
          <View style={styles.durationSection}>
            <View style={styles.durationCard}>
              <Text style={styles.durationLabel}>Total Talk Time</Text>
              <Text style={styles.durationValue}>{formatDuration(callMetrics.totalCallDuration)}</Text>
            </View>
            <View style={styles.durationCard}>
              <Text style={styles.durationLabel}>Average Duration</Text>
              <Text style={styles.durationValue}>{formatDuration(callMetrics.averageCallDuration)}</Text>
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
              <Text style={styles.summaryLabel}>Total Calls:</Text>
              <Text style={styles.summaryValue}>{weeklyMetrics.callCount}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Duration:</Text>
              <Text style={styles.summaryValue}>{formatDuration(weeklyMetrics.totalCallDuration)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Daily Average:</Text>
              <Text style={styles.summaryValue}>{Math.round(weeklyMetrics.callCount / 7)} calls</Text>
            </View>
          </View>
        </View>
      )}

      {/* Info Section */}
      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>ℹ️ About Call Tracking</Text>
        <Text style={styles.infoText}>
          Call tracking automatically monitors your calling patterns to help understand communication habits. 
          Data is stored locally on your device and updated in real-time.
        </Text>
        {!callPermissionsGranted.callLog && (
          <Text style={styles.warningText}>
            ⚠️ Limited permissions: Some call data may not be available. Grant call log permissions in Settings for full functionality.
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
    backgroundColor: '#2196F3',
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
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 5,
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  durationSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  durationCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    flex: 1,
    marginHorizontal: 3,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  durationLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    textAlign: 'center',
  },
  durationValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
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
  },
});

export default CallTrackingScreen;