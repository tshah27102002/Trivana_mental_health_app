/**
 * RewardToast Component
 * Animated toast notifications for achievements, level-ups, and rewards
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { soundService } from '../services/soundService';

const { width } = Dimensions.get('window');

export type ToastType = 'achievement' | 'levelup' | 'reward' | 'quest' | 'streak';

export interface ToastData {
  type: ToastType;
  title: string;
  message: string;
  icon?: string;
  gems?: number;
  xp?: number;
  level?: number;
  tier?: string;
  duration?: number; // ms
  onPress?: () => void;
}

interface RewardToastProps {
  visible: boolean;
  data: ToastData;
  onHide: () => void;
}

const RewardToast: React.FC<RewardToastProps> = ({ visible, data, onHide }) => {
  const translateY = useRef(new Animated.Value(-200)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (visible) {
      showToast();
    } else {
      hideToast();
    }
  }, [visible]);

  const showToast = () => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 50,
        friction: 8,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        tension: 50,
        friction: 6,
      }),
    ]).start();

    // Auto-hide after duration
    const duration = data.duration || 4000;
    setTimeout(() => {
      hideToast();
    }, duration);
  };

  const hideToast = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -200,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onHide();
    });
  };

  const handlePress = () => {
    if (data.onPress) {
      data.onPress();
    }
    hideToast();
  };

  const getGradientColors = (): string[] => {
    switch (data.type) {
      case 'achievement':
        return ['#F59E0B', '#FBBF24', '#FCD34D'];
      case 'levelup':
        return ['#8B5CF6', '#A78BFA', '#C4B5FD'];
      case 'reward':
        return ['#10B981', '#34D399', '#6EE7B7'];
      case 'quest':
        return ['#3B82F6', '#60A5FA', '#93C5FD'];
      case 'streak':
        return ['#EF4444', '#F87171', '#FCA5A5'];
      default:
        return ['#6366F1', '#818CF8', '#A5B4FC'];
    }
  };

  const getIcon = (): string => {
    if (data.icon) return data.icon;

    switch (data.type) {
      case 'achievement':
        return 'trophy';
      case 'levelup':
        return 'arrow-up-circle';
      case 'reward':
        return 'gift';
      case 'quest':
        return 'checkmark-circle';
      case 'streak':
        return 'flame';
      default:
        return 'star';
    }
  };

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY }, { scale }],
          opacity,
        },
      ]}
    >
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.9}
        style={styles.touchable}
      >
        <LinearGradient
          colors={getGradientColors()}
          style={styles.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          {/* Left Icon */}
          <View style={styles.iconContainer}>
            <Icon name={getIcon()} size={32} color="#FFFFFF" />
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={styles.title} numberOfLines={1}>
              {data.title}
            </Text>
            <Text style={styles.message} numberOfLines={2}>
              {data.message}
            </Text>

            {/* Rewards Info */}
            {(data.gems || data.xp || data.level) && (
              <View style={styles.rewardsRow}>
                {data.gems && (
                  <View style={styles.rewardItem}>
                    <Text style={styles.rewardIcon}>💎</Text>
                    <Text style={styles.rewardText}>+{data.gems}</Text>
                  </View>
                )}
                {data.xp && (
                  <View style={styles.rewardItem}>
                    <Text style={styles.rewardIcon}>⭐</Text>
                    <Text style={styles.rewardText}>+{data.xp} XP</Text>
                  </View>
                )}
                {data.level && (
                  <View style={styles.rewardItem}>
                    <Text style={styles.rewardIcon}>📊</Text>
                    <Text style={styles.rewardText}>Level {data.level}</Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Close Button */}
          <TouchableOpacity
            onPress={hideToast}
            style={styles.closeButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon name="close" size={20} color="rgba(255, 255, 255, 0.8)" />
          </TouchableOpacity>
        </LinearGradient>
      </TouchableOpacity>

      {/* Sparkle Effect for Achievements */}
      {data.type === 'achievement' && (
        <View style={styles.sparkleContainer}>
          <Text style={styles.sparkle}>✨</Text>
          <Text style={[styles.sparkle, styles.sparkleRight]}>✨</Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  touchable: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    minHeight: 90,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  message: {
    color: 'rgba(255, 255, 255, 0.95)',
    fontSize: 14,
    lineHeight: 18,
    marginBottom: 8,
  },
  rewardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  rewardIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  rewardText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  sparkleContainer: {
    position: 'absolute',
    top: -10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  sparkle: {
    fontSize: 24,
    opacity: 0.9,
  },
  sparkleRight: {
    transform: [{ rotate: '45deg' }],
  },
});

export default RewardToast;

// Export a toast manager for easy usage
export class ToastManager {
  private static currentToast: ToastData | null = null;
  private static listeners: Set<(data: ToastData | null) => void> = new Set();

  static subscribe(listener: (data: ToastData | null) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  static show(data: ToastData) {
    this.currentToast = data;
    this.listeners.forEach((listener) => listener(data));
    // Play sound based on toast type
    soundService.playForRewardType(data.type);
  }

  static hide() {
    this.currentToast = null;
    this.listeners.forEach((listener) => listener(null));
  }

  static showAchievement(title: string, message: string, gems: number, xp: number) {
    this.show({
      type: 'achievement',
      title,
      message,
      gems,
      xp,
      icon: 'trophy',
    });
  }

  static showLevelUp(level: number, tier: string, gems?: number) {
    this.show({
      type: 'levelup',
      title: `Level ${level} Reached!`,
      message: `You've advanced to ${tier} tier!`,
      level,
      tier,
      gems,
      icon: 'arrow-up-circle',
    });
  }

  static showReward(title: string, message: string, gems?: number, xp?: number) {
    this.show({
      type: 'reward',
      title,
      message,
      gems,
      xp,
    });
  }

  static showQuestComplete(title: string, gems: number, xp: number) {
    this.show({
      type: 'quest',
      title: 'Quest Complete!',
      message: title,
      gems,
      xp,
      icon: 'checkmark-circle',
    });
  }

  static showStreakMilestone(days: number, bonus: number) {
    this.show({
      type: 'streak',
      title: `${days} Day Streak!`,
      message: `Amazing consistency! Keep it up!`,
      gems: bonus,
      icon: 'flame',
    });
  }
}
