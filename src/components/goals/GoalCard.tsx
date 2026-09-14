// src/components/goals/GoalCard.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { TodayGoal } from '../../services/goalsService';

interface GoalCardProps {
  goal: TodayGoal;
  onCheckIn: (goalId: string) => void;
  onUncheck: (goalId: string) => void;
  onPress: (goalId: string) => void;
}

const GoalCard: React.FC<GoalCardProps> = ({ goal, onCheckIn, onUncheck, onPress }) => {
  const { theme } = useTheme();
  const isDark = theme.isDark;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderLeftColor: goal.color || theme.colors.primary[500],
        }
      ]}
      onPress={() => onPress(goal._id)}
      activeOpacity={0.7}
    >
      <TouchableOpacity
        style={[
          styles.checkButton,
          goal.completedToday && styles.checkButtonCompleted,
          goal.completedToday && { backgroundColor: goal.color || theme.colors.primary[500] }
        ]}
        onPress={() => goal.completedToday ? onUncheck(goal._id) : onCheckIn(goal._id)}
      >
        {goal.completedToday && <Icon name="checkmark" size={16} color="#FFF" />}
      </TouchableOpacity>

      <View style={styles.content}>
        <Text style={[
          styles.title,
          { color: isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary },
          goal.completedToday && styles.titleCompleted
        ]}>
          {goal.icon || '🎯'} {goal.title}
        </Text>
        {(goal.currentStreak || 0) > 0 && (
          <Text style={[styles.streak, { color: goal.color || theme.colors.primary[500] }]}>
            🔥 {goal.currentStreak} day streak
          </Text>
        )}
      </View>

      <Icon
        name="chevron-forward"
        size={20}
        color={isDark ? theme.colors.dark.text.tertiary : theme.colors.light.text.tertiary}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  checkButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkButtonCompleted: {
    borderWidth: 0,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  streak: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
});

export default GoalCard;
