import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { PasswordStrength } from '../../utils/validation';

interface PasswordStrengthIndicatorProps {
  strength: PasswordStrength;
  password: string;
}

const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({
  strength,
  password,
}) => {
  if (!password) return null;

  const getBarWidth = (index: number): string => {
    if (index <= strength.score) {
      return '100%';
    }
    return '0%';
  };

  const getBarColor = (index: number): string => {
    if (index <= strength.score) {
      return strength.color;
    }
    return 'rgba(255, 255, 255, 0.2)';
  };

  return (
    <View style={styles.container}>
      {/* Strength bars */}
      <View style={styles.barsContainer}>
        {[1, 2, 3, 4].map((index) => (
          <View key={index} style={styles.barBackground}>
            <View
              style={[
                styles.barFill,
                {
                  width: getBarWidth(index),
                  backgroundColor: getBarColor(index),
                },
              ]}
            />
          </View>
        ))}
      </View>

      {/* Strength label */}
      <View style={styles.labelContainer}>
        <Text style={[styles.strengthLabel, { color: strength.color }]}>
          {strength.label}
        </Text>
      </View>

      {/* Feedback */}
      {strength.feedback.length > 0 && (
        <View style={styles.feedbackContainer}>
          {strength.feedback.map((feedback, index) => (
            <Text key={index} style={styles.feedbackText}>
              • {feedback}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  barsContainer: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 6,
  },
  barBackground: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
  },
  labelContainer: {
    marginBottom: 4,
  },
  strengthLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'left',
  },
  feedbackContainer: {
    marginTop: 4,
  },
  feedbackText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
    lineHeight: 14,
  },
});

export default PasswordStrengthIndicator;