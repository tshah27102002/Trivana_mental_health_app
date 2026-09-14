/**
 * Daily Mood Check-in Modal
 * Shows once per day or after 12 hours to ask user how they're feeling
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Vibration,
  Platform,
  Easing,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import MoodAnimalIcon from './mood/MoodAnimalSVGs';
import { soundService } from '../services/soundService';

const { width } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

interface DailyMoodModalProps {
  visible: boolean;
  onClose: () => void;
  onMoodSelect: (moodIndex: number) => void;
}

const moodLabels = ['Struggling', 'Low', 'Okay', 'Good', 'Great'];
const moodColors = ['#EF4444', '#F59E0B', '#6B7280', '#10B981', '#22C55E'];
// Map daily modal indices (0-4) to the 1-10 animal mood scale
const moodAnimalValues = [1, 3, 5, 7, 9];

const DailyMoodModal: React.FC<DailyMoodModalProps> = ({
  visible,
  onClose,
  onMoodSelect,
}) => {
  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 9,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
          easing: Easing.out(Easing.cubic),
        })
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.8);
      slideAnim.setValue(50);
      setSelectedMood(null);
    }
  }, [visible]);

  const handleMoodSelect = (index: number) => {
    // Subtle haptic for everyone
    Vibration.vibrate(10);
    soundService.play('complete');

    setSelectedMood(index);

    // Animate selection - reduced delay for better responsiveness
    setTimeout(() => {
      onMoodSelect(index);
      onClose();
    }, 250);
  };

  // ============================================================================
  // UNIFIED PREMIUM RENDER
  // ============================================================================
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none" // We handle animation manually
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        {/* Soft blurred background effect overlay */}
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} />
        </TouchableOpacity>

        <Animated.View
          style={[
            styles.modalContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
            },
          ]}
        >
          {/* White/Glass Card Background */}
          <View style={styles.cardContent}>

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerIconContainer}>
                <LinearGradient
                  colors={['#6366F1', '#A855F7']}
                  style={styles.headerIconGradient}
                >
                  <Icon name="happy" size={28} color="#FFFFFF" />
                </LinearGradient>
              </View>
              <Text style={styles.title}>How are you feeling?</Text>
              <Text style={styles.subtitle}>Check in to track your progress</Text>
            </View>

            {/* Mood Grid */}
            <View style={styles.moodGrid}>
              {moodLabels.map((label, index) => {
                const isSelected = selectedMood === index;
                return (
                  <TouchableOpacity
                    key={index}
                    activeOpacity={0.7}
                    onPress={() => handleMoodSelect(index)}
                    style={styles.moodItemWrapper}
                  >
                    <Animated.View style={[
                      styles.moodItem,
                      isSelected && styles.moodItemSelected,
                      isSelected && { borderColor: moodColors[index], shadowColor: moodColors[index] }
                    ]}>
                      <MoodAnimalIcon moodValue={moodAnimalValues[index]} size={isSelected ? 44 : 38} />
                    </Animated.View>
                    <Text style={[
                      styles.moodLabel,
                      isSelected && { color: moodColors[index], fontWeight: '700' }
                    ]}>
                      {moodLabels[index]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Footer/Reward */}
            <View style={styles.rewardContainer}>
              <View style={styles.rewardBadge}>
                <Icon name="gift" size={14} color="#D97706" style={{ marginRight: 6 }} />
                <Text style={styles.rewardText}>+10 gems</Text>
              </View>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={styles.skipText}>Skip for now</Text>
              </TouchableOpacity>
            </View>

          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

// ============================================================================
// PREMIUM STYLES (UNIFIED)
// ============================================================================
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 20, // Android shadow
  },
  cardContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 32,
    padding: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  headerIconContainer: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    marginBottom: 20,
    elevation: 8,
  },
  headerIconGradient: {
    width: 64,
    height: 64,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C1C1E', // Darker text for white bg
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#8E8E93',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 36,
  },
  moodItemWrapper: {
    alignItems: 'center',
    width: 66,
  },
  moodItem: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F2F2F7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 2.5,
    borderColor: 'transparent',
  },
  moodItemSelected: {
    backgroundColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  moodLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    letterSpacing: 0.2,
  },
  rewardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#F2F2F7',
  },
  rewardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  rewardText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
    padding: 4,
  }
});

export default DailyMoodModal;
