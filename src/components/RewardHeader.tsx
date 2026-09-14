/**
 * RewardHeader Component
 * Displays user's gems, XP, level, and streak in app header
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useRewards } from '../contexts/RewardsContext';
import { useNavigation } from '@react-navigation/native';

interface RewardHeaderProps {
  compact?: boolean; // Compact mode for small headers
  onPress?: () => void; // Navigate to rewards screen
}

const RewardHeader: React.FC<RewardHeaderProps> = ({ compact = false, onPress }) => {
  const { rewards, loading, getTierColor, getTierIcon } = useRewards();
  const navigation = useNavigation();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      // @ts-ignore - navigation type
      navigation.navigate('Rewards');
    }
  };

  if (loading && !rewards) {
    return (
      <View style={[styles.container, compact && styles.containerCompact]}>
        <ActivityIndicator size="small" color="#6366F1" />
      </View>
    );
  }

  if (!rewards) {
    return null;
  }

  const tierColor = getTierColor(rewards.tier);
  const tierIcon = getTierIcon(rewards.tier);
  const xpProgress = (rewards.xp / rewards.xpForNextLevel) * 100;

  if (compact) {
    return (
      <TouchableOpacity
        style={styles.containerCompact}
        onPress={handlePress}
        activeOpacity={0.7}
      >
        {/* Gems */}
        <View style={styles.compactItem}>
          <Text style={styles.compactIcon}>💎</Text>
          <Text style={styles.compactValue}>{rewards.gems}</Text>
        </View>

        {/* Level */}
        <View style={styles.compactItem}>
          <Text style={styles.compactIcon}>{tierIcon}</Text>
          <Text style={styles.compactValue}>{rewards.level}</Text>
        </View>

        {/* Streak */}
        {rewards.currentStreak > 0 && (
          <View style={styles.compactItem}>
            <Text style={styles.compactIcon}>🔥</Text>
            <Text style={styles.compactValue}>{rewards.currentStreak}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={[tierColor, tierColor + 'DD']}
        style={styles.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        {/* Top Row: Gems, Level, Streak */}
        <View style={styles.topRow}>
          {/* Gems */}
          <View style={styles.stat}>
            <Text style={styles.icon}>💎</Text>
            <Text style={styles.statValue}>{rewards.gems.toLocaleString()}</Text>
          </View>

          {/* Level with Tier */}
          <View style={styles.levelContainer}>
            <Text style={styles.tierIcon}>{tierIcon}</Text>
            <View>
              <Text style={styles.levelText}>Level {rewards.level}</Text>
              <Text style={styles.tierText}>{rewards.tier}</Text>
            </View>
          </View>

          {/* Streak */}
          {rewards.currentStreak > 0 && (
            <View style={styles.stat}>
              <Text style={styles.icon}>🔥</Text>
              <View style={styles.streakInfo}>
                <Text style={styles.statValue}>{rewards.currentStreak}</Text>
                {rewards.streakMultiplier > 1 && (
                  <Text style={styles.multiplier}>{rewards.streakMultiplier}x</Text>
                )}
              </View>
            </View>
          )}
        </View>

        {/* XP Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressInfo}>
            <Text style={styles.xpText}>
              {rewards.xp.toLocaleString()} / {rewards.xpForNextLevel.toLocaleString()} XP
            </Text>
            <Text style={styles.xpPercentage}>{Math.round(xpProgress)}%</Text>
          </View>
          <View style={styles.progressBar}>
            <LinearGradient
              colors={['#F59E0B', '#FBBF24']}
              style={[styles.progressFill, { width: `${xpProgress}%` }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </View>
        </View>

        {/* Tap to View Arrow */}
        <View style={styles.tapHint}>
          <Text style={styles.tapHintText}>Tap for details</Text>
          <Icon name="chevron-forward" size={16} color="rgba(255, 255, 255, 0.7)" />
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  containerCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  gradient: {
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  icon: {
    fontSize: 20,
    marginRight: 6,
  },
  statValue: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  levelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  tierIcon: {
    fontSize: 24,
    marginRight: 8,
  },
  levelText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  tierText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    fontWeight: '500',
  },
  streakInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  multiplier: {
    color: '#FEF3C7',
    fontWeight: '700',
    fontSize: 12,
    marginLeft: 4,
    backgroundColor: 'rgba(251, 191, 36, 0.3)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  progressContainer: {
    marginTop: 8,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  xpText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    fontWeight: '500',
  },
  xpPercentage: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  progressBar: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  tapHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    opacity: 0.7,
  },
  tapHintText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
    marginRight: 4,
  },
  compactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  compactIcon: {
    fontSize: 16,
    marginRight: 4,
  },
  compactValue: {
    color: '#1F2937',
    fontWeight: '700',
    fontSize: 14,
  },
});

export default RewardHeader;
