/**
 * PERMISSION SETUP SCREEN
 * Shown after signup/login completion, before main app
 * Guides user through granting all necessary permissions for ML data collection
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from '../../contexts';
import PermissionManager, { AllPermissionsStatus } from '../../services/PermissionManager';

type PermissionStep = 'welcome' | 'location' | 'activity' | 'calls' | 'usage' | 'health' | 'complete';

interface PermissionSetupScreenProps {
  onDismiss?: () => void;
  onComplete?: () => void;
}

const PermissionSetupScreen: React.FC<PermissionSetupScreenProps> = ({
  onDismiss,
  onComplete
}) => {
  const { theme } = useTheme();
  const navigation = useNavigation();

  const [currentStep, setCurrentStep] = useState<PermissionStep>('welcome');
  const [isLoading, setIsLoading] = useState(false);
  const [permissions, setPermissions] = useState<AllPermissionsStatus | null>(null);

  useEffect(() => {
    checkCurrentPermissions();
  }, []);

  // Auto-navigate when all permissions are granted
  useEffect(() => {
    if (permissions?.criticalGranted && currentStep === 'complete') {
      // Use a small delay to allow the UI to update
      const timer = setTimeout(() => {
        console.log('✅ All critical permissions granted! RootNavigator will now show Main screen.');
        // Force a re-render of RootNavigator by navigating to a temporary screen then back
        // Actually, just stay here - RootNavigator should automatically switch
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [permissions, currentStep]);

  const checkCurrentPermissions = async () => {
    const status = await PermissionManager.checkAllPermissions();
    setPermissions(status);
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.closeButton}
        onPress={() => {
          if (onDismiss) {
            onDismiss();
          } else {
            navigation.goBack();
          }
        }}
      >
        <Icon name="close" size={24} color="rgba(255, 255, 255, 0.9)" />
      </TouchableOpacity>
    </View>
  );

  const handleNext = async () => {
    setIsLoading(true);

    try {
      switch (currentStep) {
        case 'welcome':
          setCurrentStep('location');
          break;

        case 'location':
          const locationResult = await PermissionManager.requestLocationPermission();
          if (locationResult.granted) {
            await PermissionManager.requestLocationAlwaysPermission();
          }
          await checkCurrentPermissions();
          setCurrentStep('activity');
          break;

        case 'activity':
          const activityResult = await PermissionManager.requestActivityRecognitionPermission();
          await checkCurrentPermissions();
          setCurrentStep(Platform.OS === 'android' ? 'calls' : 'health');
          break;

        case 'calls':
          await PermissionManager.requestCallLogPermission();
          await checkCurrentPermissions();
          setCurrentStep('usage');
          break;

        case 'usage':
          await PermissionManager.requestUsageStatsPermission();
          await checkCurrentPermissions();
          setCurrentStep('complete');
          break;

        case 'health':
          await PermissionManager.requestHealthKitPermission();
          await checkCurrentPermissions();
          setCurrentStep('complete');
          break;

        case 'complete':
          // Permissions granted! Call completion callback
          console.log('✅ Permissions setup complete!');
          if (onComplete) {
            onComplete();
          } else {
            navigation.reset({
              index: 0,
              routes: [{ name: 'Main' as never }],
            });
          }
          break;
      }
    } catch (error) {
      console.error('Error in permission flow:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = () => {
    if (currentStep === 'complete' || permissions?.criticalGranted) {
      if (onDismiss) {
        onDismiss();
      } else {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' as never }],
        });
      }
    } else {
      setCurrentStep('complete');
    }
  };

  const renderWelcomeStep = () => (
    <View style={styles.stepContainer}>
      <Icon name="shield-checkmark" size={80} color="rgba(255, 255, 255, 0.95)" />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        Welcome to Mental Health Insights
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        To provide personalized mental health insights and predictions, we need access to certain data on your device.
      </Text>

      <View style={styles.featureList}>
        <FeatureItem
          icon="location"
          title="Location Tracking"
          description="Understand how your environment affects your mood"
          theme={theme}
        />
        <FeatureItem
          icon="call"
          title="Call Patterns"
          description="Analyze social interaction patterns (Android only)"
          theme={theme}
        />
        <FeatureItem
          icon="phone-portrait"
          title="Phone Usage"
          description="Monitor screen time and usage habits"
          theme={theme}
        />
        <FeatureItem
          icon="heart"
          title="Sleep Data"
          description="Track sleep patterns for better insights (iOS only)"
          theme={theme}
        />
      </View>

      <Text style={[styles.privacy, { color: 'rgba(255, 255, 255, 0.75)' }]}>
        🔒 All data is stored locally and processed securely. We respect your privacy.
      </Text>
    </View>
  );

  const renderLocationStep = () => (
    <View style={styles.stepContainer}>
      <Icon name="location" size={80} color="rgba(255, 255, 255, 0.95)" />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        Location Permission
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        We need access to your location to:
      </Text>

      <View style={styles.bulletList}>
        <BulletPoint text="Identify places you visit (home, work, social)" theme={theme} />
        <BulletPoint text="Understand how location affects your mood" theme={theme} />
        <BulletPoint text="Detect activity patterns (walking, biking)" theme={theme} />
      </View>

      {permissions?.location.granted && (
        <View style={[styles.successBadge, { backgroundColor: 'rgba(255, 255, 255, 0.15)' }]}>
          <Icon name="checkmark-circle" size={24} color="rgba(255, 255, 255, 0.9)" />
          <Text style={[styles.successText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
            Permission Granted
          </Text>
        </View>
      )}
    </View>
  );

  const renderActivityStep = () => (
    <View style={styles.stepContainer}>
      <Icon name="walk" size={80} color="rgba(255, 255, 255, 0.95)" />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        Activity Permission
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        We need access to your physical activity to:
      </Text>

      <View style={styles.bulletList}>
        <BulletPoint text="Detect when you are walking, running, or still" theme={theme} />
        <BulletPoint text="Correlate activity levels with mood" theme={theme} />
        <BulletPoint text="Identify sedentary behavior patterns" theme={theme} />
      </View>

      {permissions?.activityRecognition.granted && (
        <View style={[styles.successBadge, { backgroundColor: 'rgba(255, 255, 255, 0.15)' }]}>
          <Icon name="checkmark-circle" size={24} color="rgba(255, 255, 255, 0.9)" />
          <Text style={[styles.successText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
            Permission Granted
          </Text>
        </View>
      )}
    </View>
  );

  const renderCallsStep = () => (
    <View style={styles.stepContainer}>
      <Icon name="call" size={80} color="rgba(255, 255, 255, 0.95)" />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        Call Log Permission
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        We need access to your call logs to:
      </Text>

      <View style={styles.bulletList}>
        <BulletPoint text="Analyze social interaction patterns" theme={theme} />
        <BulletPoint text="Understand communication frequency" theme={theme} />
        <BulletPoint text="Detect social isolation indicators" theme={theme} />
      </View>

      <Text style={[styles.note, { color: 'rgba(255, 255, 255, 0.75)' }]}>
        Note: We only access call metadata (duration, frequency), not content or phone numbers.
      </Text>

      {permissions?.callLog.granted && (
        <View style={[styles.successBadge, { backgroundColor: 'rgba(255, 255, 255, 0.15)' }]}>
          <Icon name="checkmark-circle" size={24} color="rgba(255, 255, 255, 0.9)" />
          <Text style={[styles.successText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
            Permission Granted
          </Text>
        </View>
      )}
    </View>
  );

  const renderUsageStep = () => (
    <View style={styles.stepContainer}>
      <Icon name="phone-portrait" size={80} color="rgba(255, 255, 255, 0.95)" />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        Usage Stats Permission
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        We need access to usage statistics to:
      </Text>

      <View style={styles.bulletList}>
        <BulletPoint text="Track phone unlock frequency" theme={theme} />
        <BulletPoint text="Monitor screen time patterns" theme={theme} />
        <BulletPoint text="Detect sleep/wake cycles" theme={theme} />
      </View>

      <View style={[styles.warningBox, { backgroundColor: 'rgba(255, 255, 255, 0.15)', borderColor: 'rgba(255, 255, 255, 0.3)' }]}>
        <Icon name="information-circle" size={24} color="rgba(255, 255, 255, 0.9)" />
        <Text style={[styles.warningText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
          This permission requires manual activation in Android Settings. We'll guide you there.
        </Text>
      </View>

      {permissions?.usageStats.granted && (
        <View style={[styles.successBadge, { backgroundColor: 'rgba(255, 255, 255, 0.15)' }]}>
          <Icon name="checkmark-circle" size={24} color="rgba(255, 255, 255, 0.9)" />
          <Text style={[styles.successText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
            Permission Granted
          </Text>
        </View>
      )}
    </View>
  );

  const renderHealthStep = () => (
    <View style={styles.stepContainer}>
      <Icon name="heart" size={80} color="rgba(255, 255, 255, 0.95)" />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        HealthKit Permission
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        We need access to HealthKit to:
      </Text>

      <View style={styles.bulletList}>
        <BulletPoint text="Read sleep analysis data" theme={theme} />
        <BulletPoint text="Improve sleep pattern detection" theme={theme} />
        <BulletPoint text="Provide better health insights" theme={theme} />
      </View>

      {permissions?.healthKit.granted && (
        <View style={[styles.successBadge, { backgroundColor: 'rgba(255, 255, 255, 0.15)' }]}>
          <Icon name="checkmark-circle" size={24} color="rgba(255, 255, 255, 0.9)" />
          <Text style={[styles.successText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
            Permission Granted
          </Text>
        </View>
      )}
    </View>
  );

  const renderCompleteStep = () => (
    <View style={styles.stepContainer}>
      <Icon
        name={permissions?.allGranted ? "checkmark-circle" : "shield-checkmark"}
        size={80}
        color="rgba(255, 255, 255, 0.95)"
      />

      <Text style={[styles.title, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        {permissions?.allGranted ? 'All Set!' : 'Setup Complete'}
      </Text>

      <Text style={[styles.description, { color: 'rgba(255, 255, 255, 0.85)' }]}>
        {permissions?.allGranted
          ? 'All permissions have been granted. You can now enjoy the full experience!'
          : 'Some permissions were not granted. You can still use the app, but some features may be limited.'}
      </Text>

      <View style={styles.permissionSummary}>
        <PermissionSummaryItem
          icon="location"
          title="Location"
          granted={permissions?.location.granted || false}
          theme={theme}
        />
        <PermissionSummaryItem
          icon="walk"
          title="Activity"
          granted={permissions?.activityRecognition.granted || false}
          theme={theme}
        />
        {Platform.OS === 'android' && (
          <>
            <PermissionSummaryItem
              icon="call"
              title="Call Logs"
              granted={permissions?.callLog.granted || false}
              theme={theme}
            />
            <PermissionSummaryItem
              icon="phone-portrait"
              title="Usage Stats"
              granted={permissions?.usageStats.granted || false}
              theme={theme}
            />
          </>
        )}
        {Platform.OS === 'ios' && (
          <PermissionSummaryItem
            icon="heart"
            title="HealthKit"
            granted={permissions?.healthKit.granted || false}
            theme={theme}
          />
        )}
      </View>

      {
        !permissions?.allGranted && (
          <TouchableOpacity
            style={[styles.settingsButton, { backgroundColor: 'rgba(255, 255, 255, 0.15)' }]}
            onPress={() => PermissionManager.openAppSettings()}
          >
            <Icon name="settings" size={20} color="rgba(255, 255, 255, 0.9)" />
            <Text style={[styles.settingsButtonText, { color: 'rgba(255, 255, 255, 0.9)' }]}>
              Open Settings to Grant Permissions
            </Text>
          </TouchableOpacity>
        )
      }
    </View >
  );

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 'welcome':
        return renderWelcomeStep();
      case 'location':
        return renderLocationStep();
      case 'activity':
        return renderActivityStep();
      case 'calls':
        return renderCallsStep();
      case 'usage':
        return renderUsageStep();
      case 'health':
        return renderHealthStep();
      case 'complete':
        return renderCompleteStep();
      default:
        return null;
    }
  };

  const getButtonText = () => {
    if (currentStep === 'complete') {
      return 'Get Started';
    }
    return 'Continue';
  };

  const canSkip = currentStep !== 'welcome' && currentStep !== 'complete';

  return (
    <View style={styles.container}>
      {/* Background Gradient */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6', '#EC4899']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {renderHeader()}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderCurrentStep()}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: 'rgba(255, 255, 255, 0.2)' }]}>
        {canSkip && (
          <TouchableOpacity
            style={styles.skipButton}
            onPress={handleSkip}
            disabled={isLoading}
          >
            <Text style={[styles.skipButtonText, { color: 'rgba(255, 255, 255, 0.85)' }]}>
              Skip
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.nextButton,
            !canSkip && styles.nextButtonFull,
          ]}
          onPress={handleNext}
          disabled={isLoading}
        >
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.buttonGradient}
          >
            {isLoading ? (
              <ActivityIndicator color="#6366F1" />
            ) : (
              <Text style={[styles.nextButtonText, { color: '#6366F1' }]}>{getButtonText()}</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// Helper Components

const FeatureItem: React.FC<{ icon: string; title: string; description: string; theme: any }> = ({
  icon,
  title,
  description,
  theme,
}) => (
  <View style={styles.featureItem}>
    <Icon name={icon} size={32} color="rgba(255, 255, 255, 0.9)" />
    <View style={styles.featureTextContainer}>
      <Text style={[styles.featureTitle, { color: 'rgba(255, 255, 255, 0.95)' }]}>
        {title}
      </Text>
      <Text style={[styles.featureDescription, { color: 'rgba(255, 255, 255, 0.8)' }]}>
        {description}
      </Text>
    </View>
  </View>
);

const BulletPoint: React.FC<{ text: string; theme: any }> = ({ text, theme }) => (
  <View style={styles.bulletItem}>
    <Icon name="checkmark-circle" size={20} color="rgba(255, 255, 255, 0.9)" />
    <Text style={[styles.bulletText, { color: 'rgba(255, 255, 255, 0.85)' }]}>
      {text}
    </Text>
  </View>
);

const PermissionSummaryItem: React.FC<{ icon: string; title: string; granted: boolean; theme: any }> = ({
  icon,
  title,
  granted,
  theme,
}) => (
  <View style={styles.summaryItem}>
    <Icon name={icon} size={24} color="rgba(255, 255, 255, 0.9)" />
    <Text style={[styles.summaryTitle, { color: 'rgba(255, 255, 255, 0.95)' }]}>
      {title}
    </Text>
    <Icon
      name={granted ? "checkmark-circle" : "close-circle"}
      size={24}
      color={granted ? '#22c55e' : '#ef4444'}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 10,
    alignItems: 'flex-end',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
  },
  stepContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 16,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  featureList: {
    width: '100%',
    marginTop: 24,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  featureTextContainer: {
    flex: 1,
    marginLeft: 16,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  privacy: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 32,
    fontStyle: 'italic',
  },
  bulletList: {
    width: '100%',
    marginTop: 16,
    paddingHorizontal: 16,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  bulletText: {
    fontSize: 15,
    marginLeft: 12,
    flex: 1,
  },
  note: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 20,
    fontStyle: 'italic',
    paddingHorizontal: 16,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 20,
  },
  warningText: {
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
  },
  successBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  successText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  permissionSummary: {
    width: '100%',
    marginTop: 24,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
    marginLeft: 12,
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  settingsButtonText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  footer: {
    flexDirection: 'row',
    padding: 24,
    borderTopWidth: 1,
  },
  skipButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    marginRight: 12,
  },
  skipButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  nextButton: {
    flex: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
  nextButtonFull: {
    flex: 1,
    marginRight: 0,
  },
  buttonGradient: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButtonText: {
    fontSize: 18,
    fontWeight: '600',
  },
});

export default PermissionSetupScreen;
