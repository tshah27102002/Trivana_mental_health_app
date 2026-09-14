import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, TouchableNativeFeedback, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface AndroidPermissionCardProps {
  icon: string;
  title: string;
  description: string;
  granted: boolean;
  required?: boolean;
  isRequesting?: boolean;
  onRequestPermission: () => void;
}

const ANDROID_COLORS = {
  primary: '#FFFFFF', // High contrast white
  background: 'rgba(255, 255, 255, 0.15)', // Glassmorphism
  text: '#FFFFFF',
  textSecondary: 'rgba(255, 255, 255, 0.8)',
  success: '#34D399', // Brighter green for dark bg
  border: 'rgba(255, 255, 255, 0.2)',
  ripple: 'rgba(255, 255, 255, 0.2)',
};

const AndroidPermissionCard: React.FC<AndroidPermissionCardProps> = ({
  icon,
  title,
  description,
  granted,
  required = false,
  isRequesting = false,
  onRequestPermission,
}) => {

  // Use TouchableNativeFeedback for reliable ripples on Android
  const TouchableComponent = Platform.OS === 'android' ? TouchableNativeFeedback : TouchableOpacity;

  return (
    <View style={[styles.container, granted && styles.containerGranted]}>
      {/* Card Content Wrapper for Ripple */}
      <View style={styles.cardInternal}>
        <View style={styles.contentRow}>
          {/* Icon Column */}
          <View style={[styles.iconContainer, granted && styles.iconContainerGranted]}>
            <Icon
              name={icon}
              size={24}
              color={granted ? '#FFFFFF' : ANDROID_COLORS.primary}
            />
          </View>

          {/* Text Column */}
          <View style={styles.textContainer}>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{title}</Text>
              {required && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>REQUIRED</Text>
                </View>
              )}
            </View>
            <Text style={styles.description}>{description}</Text>
          </View>
        </View>

        {/* Action Row */}
        <View style={styles.actionRow}>
          {isRequesting ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={ANDROID_COLORS.primary} />
            </View>
          ) : (
            <TouchableComponent
              onPress={onRequestPermission}
              disabled={granted}
              background={Platform.OS === 'android' ? TouchableNativeFeedback.Ripple(ANDROID_COLORS.ripple, false) : undefined}
            >
              <View style={[styles.actionButton, granted && styles.actionButtonGranted]}>
                {granted ? (
                  <View style={styles.grantedContent}>
                    <Icon name="checkmark" size={18} color={ANDROID_COLORS.success} />
                    <Text style={[styles.actionText, { color: ANDROID_COLORS.success, marginLeft: 6 }]}>
                      ALLOWED
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.actionText}>ALLOW ACCESS</Text>
                )}
              </View>
            </TouchableComponent>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: ANDROID_COLORS.background,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: ANDROID_COLORS.border,
    elevation: 0, // Remove elevation for glass look or keep subtle
    overflow: 'hidden',
  },
  containerGranted: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)', // Dimmer for granted
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  cardInternal: {
    padding: 16,
  },
  contentRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)', // Semi-transparent
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  iconContainerGranted: {
    backgroundColor: 'rgba(52, 211, 153, 0.3)', // Green tint
  },
  textContainer: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: ANDROID_COLORS.text,
    fontFamily: 'sans-serif-medium',
    letterSpacing: 0.1,
  },
  badge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 14,
    color: ANDROID_COLORS.textSecondary,
    lineHeight: 20,
    fontFamily: 'sans-serif',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  actionButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)', // Button bg
  },
  actionButtonGranted: {
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    alignItems: 'flex-end',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'sans-serif-medium',
    letterSpacing: 0.5,
  },
  loadingContainer: {
    padding: 10,
  },
  grantedContent: {
    flexDirection: 'row',
    alignItems: 'center',
  }
});

export default AndroidPermissionCard;
