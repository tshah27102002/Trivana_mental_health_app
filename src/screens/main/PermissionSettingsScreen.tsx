import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from '../../contexts';
import PermissionManager, { AllPermissionsStatus } from '../../services/PermissionManager';

// iOS Components
import {
  IOSPermissionHeader,
  IOSPermissionCard,
  IOSPermissionSection,
  IOSInfoCard,
} from '../../components/permissions/ios';

// Android Components
import {
  AndroidPermissionHeader,
  AndroidPermissionCard,
  AndroidPermissionSection,
  AndroidInfoCard,
} from '../../components/permissions/android';

const IOS_COLORS = {
  primary: '#6366F1',
  secondary: '#8B5CF6',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  success: '#22c55e',
  error: '#EF4444',
};

const PermissionSettingsScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const [permissions, setPermissions] = useState<AllPermissionsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState<string | null>(null);

  useEffect(() => {
    loadPermissions();
  }, []);

  const loadPermissions = async () => {
    try {
      const status = await PermissionManager.checkAllPermissions();
      setPermissions(status);
    } catch (error) {
      console.error('Error loading permissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPermission = async (type: string) => {
    setRequesting(type);
    try {
      switch (type) {
        case 'location':
          await PermissionManager.requestLocationPermission();
          break;
        case 'activity':
          await PermissionManager.requestActivityRecognitionPermission();
          break;
        case 'calls':
          await PermissionManager.requestCallLogPermission();
          break;
        case 'usage':
          await PermissionManager.requestUsageStatsPermission();
          break;
        case 'health':
          await PermissionManager.requestHealthKitPermission();
          break;
      }
      await loadPermissions();
    } catch (error) {
      console.error(`Error requesting ${type} permission:`, error);
    } finally {
      setRequesting(null);
    }
  };

  // ========== iOS RENDER ==========
  const renderIOSScreen = () => {
    if (loading) {
      return (
        <View style={iosStyles.loadingContainer}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
        </View>
      );
    }

    return (
      <View style={iosStyles.container}>
        <IOSPermissionHeader onBack={() => navigation.goBack()} />

        <ScrollView
          style={iosStyles.scrollView}
          contentContainerStyle={iosStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Essential Permissions Section */}
          <IOSPermissionSection
            title="Essential Permissions"
            description="Enable core features and personalized insights"
            icon="flash"
          >
            <IOSPermissionCard
              icon="location"
              title="Location Access"
              description="Understand how your environment affects your mood and activity"
              granted={permissions?.location.granted || false}
              required
              isRequesting={requesting === 'location'}
              onRequestPermission={() => handleRequestPermission('location')}
            />

            <IOSPermissionCard
              icon="walk"
              title="Activity Recognition"
              description="Track physical activity and correlate with mood patterns"
              granted={permissions?.activityRecognition.granted || false}
              required
              isRequesting={requesting === 'activity'}
              onRequestPermission={() => handleRequestPermission('activity')}
            />
          </IOSPermissionSection>

          {/* Enhanced Insights Section */}
          <IOSPermissionSection
            title="Enhanced Insights"
            description="Optional permissions for deeper behavioral analysis"
            icon="stats-chart"
          >
            {Platform.OS === 'android' && (
              <>
                <IOSPermissionCard
                  icon="call"
                  title="Call Logs"
                  description="Analyze social interaction patterns (metadata only)"
                  granted={permissions?.callLog.granted || false}
                  isRequesting={requesting === 'calls'}
                  onRequestPermission={() => handleRequestPermission('calls')}
                />

                <IOSPermissionCard
                  icon="phone-portrait"
                  title="Usage Statistics"
                  description="Monitor screen time and usage habits"
                  granted={permissions?.usageStats.granted || false}
                  isRequesting={requesting === 'usage'}
                  onRequestPermission={() => handleRequestPermission('usage')}
                />
              </>
            )}

            {Platform.OS === 'ios' && (
              <IOSPermissionCard
                icon="heart"
                title="HealthKit Access"
                description="Read sleep data for better health insights"
                granted={permissions?.healthKit.granted || false}
                isRequesting={requesting === 'health'}
                onRequestPermission={() => handleRequestPermission('health')}
              />
            )}
          </IOSPermissionSection>

          {/* Info Cards */}
          <View style={iosStyles.infoSection}>
            <IOSInfoCard type="privacy" />
            <IOSInfoCard
              type="settings"
              onPress={() => PermissionManager.openAppSettings()}
            />
          </View>
        </ScrollView>
      </View>
    );
  };

  // ========== ANDROID RENDER ==========
  const renderAndroidScreen = () => {
    if (loading) {
      return (
        <View style={androidStyles.loadingContainer}>
          <LinearGradient
            colors={[IOS_COLORS.primary, IOS_COLORS.secondary, '#EC4899']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      );
    }

    return (
      <View style={androidStyles.container}>
        {/* Profile Gradient Background */}
        <LinearGradient
          colors={['#6366F1', '#8B5CF6', '#EC4899']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <AndroidPermissionHeader onBack={() => navigation.goBack()} />

        <ScrollView
          style={androidStyles.scrollView}
          contentContainerStyle={androidStyles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Essential Permissions Section */}
          <AndroidPermissionSection
            title="Essential Permissions"
            description="Enable core features and personalized insights"
            icon="flash"
          >
            <AndroidPermissionCard
              icon="location"
              title="Location Access"
              description="Understand how your environment affects your mood and activity"
              granted={permissions?.location.granted || false}
              required
              isRequesting={requesting === 'location'}
              onRequestPermission={() => handleRequestPermission('location')}
            />

            <AndroidPermissionCard
              icon="walk"
              title="Activity Recognition"
              description="Track physical activity and correlate with mood patterns"
              granted={permissions?.activityRecognition.granted || false}
              required
              isRequesting={requesting === 'activity'}
              onRequestPermission={() => handleRequestPermission('activity')}
            />
          </AndroidPermissionSection>

          {/* Enhanced Insights Section */}
          <AndroidPermissionSection
            title="Enhanced Insights"
            description="Optional permissions for deeper behavioral analysis"
            icon="stats-chart"
          >
            {Platform.OS === 'android' && (
              <>
                <AndroidPermissionCard
                  icon="call"
                  title="Call Logs"
                  description="Analyze social interaction patterns (metadata only)"
                  granted={permissions?.callLog.granted || false}
                  isRequesting={requesting === 'calls'}
                  onRequestPermission={() => handleRequestPermission('calls')}
                />

                <AndroidPermissionCard
                  icon="phone-portrait"
                  title="Usage Statistics"
                  description="Monitor screen time and usage habits"
                  granted={permissions?.usageStats.granted || false}
                  isRequesting={requesting === 'usage'}
                  onRequestPermission={() => handleRequestPermission('usage')}
                />
              </>
            )}

            {Platform.OS === 'ios' && (
              <AndroidPermissionCard
                icon="heart"
                title="HealthKit Access"
                description="Read sleep data for better health insights"
                granted={permissions?.healthKit.granted || false}
                isRequesting={requesting === 'health'}
                onRequestPermission={() => handleRequestPermission('health')}
              />
            )}
          </AndroidPermissionSection>

          {/* Info Cards */}
          <View style={androidStyles.infoSection}>
            <AndroidInfoCard type="privacy" />
            <AndroidInfoCard
              type="settings"
              onPress={() => PermissionManager.openAppSettings()}
            />
          </View>
        </ScrollView>
      </View>
    );
  };

  // ========== MAIN RENDER ==========
  return Platform.OS === 'ios' ? renderIOSScreen() : renderAndroidScreen();
};

// ========== iOS STYLES ==========
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  infoSection: {
    marginTop: 8,
  },
});

// ========== ANDROID STYLES ==========
const androidStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  infoSection: {
    marginTop: 8,
  },
});

export default PermissionSettingsScreen;
