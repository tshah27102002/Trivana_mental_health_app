import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TouchableNativeFeedback, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface AndroidInfoCardProps {
  type: 'privacy' | 'settings';
  onPress?: () => void;
}

const ANDROID_COLORS = {
  primary: '#FFFFFF',
  background: 'rgba(255, 255, 255, 0.15)', // Glassmorphism
  surface: 'rgba(255, 255, 255, 0.15)',
  text: '#FFFFFF',
  textSecondary: 'rgba(255, 255, 255, 0.8)',
  border: 'rgba(255, 255, 255, 0.2)',
  ripple: 'rgba(255, 255, 255, 0.2)',
};

const AndroidInfoCard: React.FC<AndroidInfoCardProps> = ({ type, onPress }) => {
  if (type === 'privacy') {
    return (
      <View style={styles.card}>
        <View style={styles.cardContent}>
          {/* Header */}
          <View style={styles.privacyHeader}>
            <View style={[styles.iconContainer, { backgroundColor: 'rgba(16, 185, 129, 0.2)' }]}>
              <Icon name="shield-checkmark" size={24} color="#34D399" />
            </View>
            <Text style={styles.cardTitle}>Privacy First</Text>
          </View>

          {/* Body */}
          <Text style={styles.cardBody}>
            All data is encrypted and stored locally. We never share your info without consent.
          </Text>

          {/* Features Grid */}
          <View style={styles.featuresContainer}>
            <View style={styles.featureRow}>
              <Icon name="lock-closed-outline" size={16} color={ANDROID_COLORS.textSecondary} />
              <Text style={styles.featureText}>Encrypted storage</Text>
            </View>
            <View style={styles.featureRow}>
              <Icon name="eye-off-outline" size={16} color={ANDROID_COLORS.textSecondary} />
              <Text style={styles.featureText}>No data selling</Text>
            </View>
            <View style={styles.featureRow}>
              <Icon name="checkmark-done-circle-outline" size={16} color={ANDROID_COLORS.textSecondary} />
              <Text style={styles.featureText}>Full transparency</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  // Settings Card
  return (
    <View style={styles.card}>
      <TouchableNativeFeedback
        onPress={onPress}
        background={TouchableNativeFeedback.Ripple(ANDROID_COLORS.ripple, false)}
      >
        <View style={styles.cardContent}>
          <View style={styles.row}>
            <View style={[styles.iconContainer, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
              <Icon name="settings-sharp" size={24} color="#FFFFFF" />
            </View>

            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>System Settings</Text>
              <Text style={styles.cardBody}>
                Manage app permissions in your device settings
              </Text>
            </View>

            <Icon name="chevron-forward" size={20} color={ANDROID_COLORS.textSecondary} />
          </View>
        </View>
      </TouchableNativeFeedback>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: ANDROID_COLORS.surface,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1, // subtle border for glass effect
    borderColor: ANDROID_COLORS.border,
    elevation: 0, // removed elevation for glass
    overflow: 'hidden',
  },
  cardContent: {
    padding: 16,
  },
  // Privacy Styles
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ANDROID_COLORS.text,
    fontFamily: 'sans-serif-medium',
  },
  cardBody: {
    fontSize: 14,
    color: ANDROID_COLORS.textSecondary,
    lineHeight: 20,
    fontFamily: 'sans-serif',
  },
  featuresContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  featureText: {
    fontSize: 13,
    color: ANDROID_COLORS.textSecondary,
    marginLeft: 8,
    fontFamily: 'sans-serif',
  },
  // Settings Styles
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
});

export default AndroidInfoCard;
