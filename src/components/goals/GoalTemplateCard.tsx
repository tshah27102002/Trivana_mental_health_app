// src/components/goals/GoalTemplateCard.tsx
import React from 'react';
import { Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

const CARD_GAP = 12;
const CONTAINER_PADDING = 16;
const CARD_WIDTH = (Dimensions.get('window').width - CONTAINER_PADDING * 2 - CARD_GAP) / 2;

interface GoalTemplateCardProps {
  name: string;
  icon: string;
  gradient: string[];
  onPress: () => void;
}

const GoalTemplateCard: React.FC<GoalTemplateCardProps> = ({ name, icon, gradient, onPress }) => {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={[styles.wrapper, { width: CARD_WIDTH }]}>
      <LinearGradient colors={gradient} style={styles.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={styles.name}>{name}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  card: { borderRadius: 16, padding: 20, alignItems: 'center', justifyContent: 'center', height: 120 },
  icon: { fontSize: 36, marginBottom: 8 },
  name: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});

export default GoalTemplateCard;
