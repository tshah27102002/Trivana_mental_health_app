import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Animated } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSPermissionCardProps {
  icon: string;
  title: string;
  description: string;
  granted: boolean;
  required?: boolean;
  isRequesting?: boolean;
  onRequestPermission: () => void;
}

const IOS_COLORS = {
  primary: '#007AFF', // System Blue
  success: '#34C759', // System Green
  background: '#FFFFFF',
  text: '#1C1C1E', // System Gray 6 (Dark Mode) or similar
  textSecondary: '#8E8E93', // System Gray
  border: '#E5E5EA', // System Gray 5
  surface: '#FFFFFF',
};

const IOSPermissionCard: React.FC<IOSPermissionCardProps> = ({
  icon,
  title,
  description,
  granted,
  required = false,
  isRequesting = false,
  onRequestPermission,
}) => {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.98,
      useNativeDriver: true,
      speed: 20,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 20,
      bounciness: 0,
    }).start();
  };

  return (
    <Animated.View style={[styles.container, { transform: [{ scale: scaleAnim }] }]}>
      <View style={[styles.card, granted && styles.cardGranted]}>
        <View style={styles.contentContainer}>
          <View style={[styles.iconContainer, granted && styles.iconContainerGranted]}>
            <Icon
              name={icon}
              size={24}
              color={granted ? '#FFFFFF' : IOS_COLORS.primary}
            />
          </View>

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

          <View style={styles.actionContainer}>
            {isRequesting ? (
              <ActivityIndicator size="small" color={IOS_COLORS.primary} />
            ) : (
              <TouchableOpacity
                onPress={onRequestPermission}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={granted}
                activeOpacity={0.7}
                style={[styles.statusButton, granted ? styles.statusButtonGranted : styles.statusButtonAction]}
              >
                {granted ? (
                  <Icon name="checkmark" size={16} color="#FFFFFF" />
                ) : (
                  <Text style={styles.actionText}>Allow</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  card: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 20, // More rounded like modern iOS
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.03)',
  },
  cardGranted: {
    // Optional: Subtle change when granted, maybe border color
    borderColor: IOS_COLORS.success + '20', // 20% opacity hex
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F2F2F7', // System Gray 6
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  iconContainerGranted: {
    backgroundColor: IOS_COLORS.success,
  },
  textContainer: {
    flex: 1,
    marginRight: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    letterSpacing: -0.4,
  },
  badge: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 8,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8E8E93',
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 13,
    color: IOS_COLORS.textSecondary,
    lineHeight: 18,
  },
  actionContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 44,
  },
  statusButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusButtonAction: {
    backgroundColor: '#F2F2F7',
  },
  statusButtonGranted: {
    backgroundColor: IOS_COLORS.success,
    width: 32,
    height: 32,
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderRadius: 16,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: IOS_COLORS.primary,
  },
});

export default IOSPermissionCard;
