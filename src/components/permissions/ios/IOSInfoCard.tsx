import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';

interface IOSInfoCardProps {
  type: 'privacy' | 'settings';
  onPress?: () => void;
}

const IOS_COLORS = {
  primary: '#6366F1',
  secondary: '#8B5CF6',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
};

const IOSInfoCard: React.FC<IOSInfoCardProps> = ({ type, onPress }) => {
  if (type === 'privacy') {
    return (
      <View style={styles.privacyContainer}>
        <View style={styles.privacyCard}>
          {/* Icon */}
          <View style={styles.privacyIconContainer}>
            <LinearGradient
              colors={[IOS_COLORS.primary, IOS_COLORS.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.privacyIconGradient}
            >
              <Icon name="shield-checkmark" size={28} color="#FFFFFF" />
            </LinearGradient>
          </View>

          {/* Text */}
          <Text style={styles.privacyTitle}>Privacy First</Text>
          <Text style={styles.privacyText}>
            All data is encrypted and stored locally on your device. We never share your information
            without explicit consent.
          </Text>

          {/* Features */}
          <View style={styles.privacyFeatures}>
            <View style={styles.privacyFeature}>
              <Icon name="lock-closed" size={14} color={IOS_COLORS.primary} />
              <Text style={styles.privacyFeatureText}>Encrypted storage</Text>
            </View>
            <View style={styles.privacyFeature}>
              <Icon name="eye-off" size={14} color={IOS_COLORS.primary} />
              <Text style={styles.privacyFeatureText}>No data selling</Text>
            </View>
            <View style={styles.privacyFeature}>
              <Icon name="checkmark-done" size={14} color={IOS_COLORS.primary} />
              <Text style={styles.privacyFeatureText}>Full transparency</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity style={styles.settingsContainer} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.settingsCard}>
        <View style={styles.settingsContent}>
          {/* Icon */}
          <View style={styles.settingsIconContainer}>
            <Icon name="settings" size={22} color={IOS_COLORS.primary} />
          </View>

          {/* Text */}
          <View style={styles.settingsTextContainer}>
            <Text style={styles.settingsTitle}>System Settings</Text>
            <Text style={styles.settingsDescription}>
              Manage permissions in device settings
            </Text>
          </View>

          {/* Chevron */}
          <Icon name="chevron-forward" size={20} color={IOS_COLORS.textMuted} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Privacy Card
  privacyContainer: {
    marginBottom: 16,
  },
  privacyCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  privacyIconContainer: {
    marginBottom: 16,
  },
  privacyIconGradient: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: IOS_COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  privacyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: IOS_COLORS.text,
    marginBottom: 10,
    letterSpacing: -0.4,
    fontFamily: 'System',
  },
  privacyText: {
    fontSize: 15,
    color: IOS_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
    letterSpacing: -0.2,
    fontFamily: 'System',
  },
  privacyFeatures: {
    width: '100%',
  },
  privacyFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FB',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  privacyFeatureText: {
    fontSize: 14,
    fontWeight: '600',
    color: IOS_COLORS.text,
    letterSpacing: -0.2,
    marginLeft: 10,
    fontFamily: 'System',
  },

  // Settings Card
  settingsContainer: {
    marginBottom: 16,
  },
  settingsCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  settingsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
  },
  settingsIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EDE9FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  settingsTextContainer: {
    flex: 1,
  },
  settingsTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 3,
    letterSpacing: -0.3,
    fontFamily: 'System',
  },
  settingsDescription: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    lineHeight: 19,
    letterSpacing: -0.2,
    fontFamily: 'System',
  },
});

export default IOSInfoCard;
