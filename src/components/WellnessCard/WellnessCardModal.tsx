/**
 * WELLNESS CARD MODAL
 * Bottom-sheet overlay with pastel theme, comfort animal SVGs,
 * calming sound, and weighted activity routing.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useWellnessCard, WellnessCard } from '../../contexts/WellnessCardContext';
import { useAuth } from '../../contexts/AuthContext';
import { CardType } from '../../services/WellnessProbeService';
import { COMFORT_ANIMALS, ComfortAnimalType } from './ComfortAnimalSVGs';
import soundService from '../../services/soundService';
import wellnessCardGenerator from '../../services/WellnessCardGeneratorService';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = SCREEN_HEIGHT * 0.62;

// ──────────────────────────────────────────────
// Pastel color themes per card type
// ──────────────────────────────────────────────

interface TypeTheme {
  bg: string;
  bgGradientEnd: string;
  accent: string;
  accentSoft: string;
  label: string;
  buttonLabel: string;
}

const TYPE_THEMES: Record<CardType, TypeTheme> = {
  grounding: {
    bg: '#F0FDF4',
    bgGradientEnd: '#DCFCE7',
    accent: '#4ADE80',
    accentSoft: '#BBF7D0',
    label: 'Grounding',
    buttonLabel: 'Let\'s Ground Together',
  },
  breathing: {
    bg: '#EFF6FF',
    bgGradientEnd: '#DBEAFE',
    accent: '#60A5FA',
    accentSoft: '#BFDBFE',
    label: 'Breathing',
    buttonLabel: 'Start Breathing',
  },
  gratitude: {
    bg: '#FFFBEB',
    bgGradientEnd: '#FEF3C7',
    accent: '#FBBF24',
    accentSoft: '#FDE68A',
    label: 'Gratitude',
    buttonLabel: 'Open Journal',
  },
  educational: {
    bg: '#F0FDFA',
    bgGradientEnd: '#CCFBF1',
    accent: '#2DD4BF',
    accentSoft: '#99F6E4',
    label: 'Did You Know?',
    buttonLabel: 'Learn More',
  },
  affirmation: {
    bg: '#FFF1F2',
    bgGradientEnd: '#FFE4E6',
    accent: '#FB7185',
    accentSoft: '#FECDD3',
    label: 'Affirmation',
    buttonLabel: 'I See My Strength',
  },
};

// ──────────────────────────────────────────────
// Grounding exercise steps (inline experience)
// ──────────────────────────────────────────────

const GROUNDING_STEPS = [
  { num: '5', label: 'things you can SEE', icon: 'eye-outline' as const },
  { num: '4', label: 'things you can TOUCH', icon: 'hand-left-outline' as const },
  { num: '3', label: 'things you can HEAR', icon: 'ear-outline' as const },
  { num: '2', label: 'things you can SMELL', icon: 'rose-outline' as const },
  { num: '1', label: 'thing you can TASTE', icon: 'restaurant-outline' as const },
];

// ──────────────────────────────────────────────
// Crisis theme (warm rose-red, calm but urgent)
// ──────────────────────────────────────────────

const CRISIS_THEME = {
  bg: '#FFF5F5',
  accent: '#E53E3E',
  accentSoft: '#FED7D7',
  label: 'You Matter',
};

// ──────────────────────────────────────────────
// Main Component
// ──────────────────────────────────────────────

const WellnessCardModal: React.FC = () => {
  const { pendingCard, dismissCard } = useWellnessCard();
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const slideAnim = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [view, setView] = useState<'card' | 'inline'>('card');
  const [groundingStep, setGroundingStep] = useState(0);

  const visible = pendingCard !== null;

  useEffect(() => {
    if (visible) {
      setView('card');
      setGroundingStep(0);
      // Play calming chime
      soundService.play('wellness');
      // Animate in
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 50,
          friction: 12,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: SHEET_HEIGHT,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!pendingCard) return null;

  const theme = TYPE_THEMES[pendingCard.type];
  const animal = COMFORT_ANIMALS[pendingCard.animal || 'bear'];

  const handleBegin = () => {
    if (pendingCard.type === 'grounding') {
      setView('inline');
      return;
    }
    // Invalidate cache so the next trigger generates a fresh card
    if (user?.id) wellnessCardGenerator.invalidateCache(user.id);
    dismissCard();
    const { activity } = pendingCard;
    if (activity) {
      // RAGChat is a direct tab — no nested screen
      if (activity.stack === 'RAGChat') {
        navigation.navigate('Main', { screen: 'RAGChat' });
        return;
      }
      // Modal is a sibling of Tab.Navigator, so useNavigation() gives Root Stack.
      // Navigate through: Root('Main') → Tab(activity.stack) → Stack(activity.screen)
      navigation.navigate('Main', {
        screen: activity.stack,
        params: {
          screen: activity.screen,
          params: activity.params,
        },
      });
    }
  };

  const handleDismiss = () => {
    if (user?.id) wellnessCardGenerator.invalidateCache(user.id);
    dismissCard();
  };

  const handleTalkToVana = () => {
    dismissCard();
    navigation.navigate('Main', { screen: 'RAGChat' });
  };

  const sheetBg = pendingCard.isCrisis ? CRISIS_THEME.bg : theme.bg;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleDismiss}
    >
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={handleDismiss} />
      </Animated.View>

      {/* Sheet */}
      <Animated.View style={[styles.sheet, { backgroundColor: sheetBg, transform: [{ translateY: slideAnim }] }]}>
        {pendingCard.isCrisis ? (
          <CrisisCardView
            card={pendingCard}
            AnimalComponent={animal.Component}
            onTalkToVana={handleTalkToVana}
            onDismiss={handleDismiss}
          />
        ) : view === 'card' ? (
          <CardView
            card={pendingCard}
            theme={theme}
            AnimalComponent={animal.Component}
            onBegin={handleBegin}
            onDismiss={handleDismiss}
          />
        ) : (
          <GroundingView
            step={groundingStep}
            theme={theme}
            AnimalComponent={animal.Component}
            onNext={() =>
              groundingStep < GROUNDING_STEPS.length - 1
                ? setGroundingStep(s => s + 1)
                : handleDismiss()
            }
            onClose={handleDismiss}
          />
        )}
      </Animated.View>
    </Modal>
  );
};

// ──────────────────────────────────────────────
// Card View
// ──────────────────────────────────────────────

const CardView: React.FC<{
  card: WellnessCard;
  theme: TypeTheme;
  AnimalComponent: React.FC<{ size?: number }>;
  onBegin: () => void;
  onDismiss: () => void;
}> = ({ card, theme, AnimalComponent, onBegin, onDismiss }) => (
  <ScrollView contentContainerStyle={styles.content} bounces={false}>
    {/* Handle */}
    <View style={[styles.handle, { backgroundColor: theme.accentSoft }]} />

    {/* Close button */}
    <TouchableOpacity style={styles.closeBtn} onPress={onDismiss}>
      <Icon name="close" size={22} color="#9CA3AF" />
    </TouchableOpacity>

    {/* Type badge */}
    <View style={[styles.typeBadge, { backgroundColor: theme.accentSoft }]}>
      <Text style={[styles.typeBadgeText, { color: theme.accent }]}>{theme.label}</Text>
    </View>

    {/* Comfort Animal */}
    <View style={styles.animalContainer}>
      <AnimalComponent size={110} />
    </View>

    {/* Insight */}
    <Text style={styles.insight}>{card.insight}</Text>

    {/* Benefit */}
    <Text style={styles.benefit}>{card.benefit}</Text>

    {/* Encouragement */}
    <Text style={[styles.encouragement, { color: theme.accent }]}>{card.encouragement}</Text>

    {/* Activity button */}
    <TouchableOpacity
      style={[styles.beginBtn, { backgroundColor: theme.accent }]}
      onPress={onBegin}
      activeOpacity={0.8}
    >
      <Text style={styles.beginText}>
        {card.type === 'affirmation' ? theme.buttonLabel : (card.activity?.label || theme.buttonLabel)}
      </Text>
      <Icon name="arrow-forward" size={16} color="#fff" style={{ marginLeft: 6 }} />
    </TouchableOpacity>

    {/* Dismiss */}
    <TouchableOpacity style={styles.laterBtn} onPress={onDismiss}>
      <Text style={styles.laterText}>Maybe Later</Text>
    </TouchableOpacity>
  </ScrollView>
);

// ──────────────────────────────────────────────
// Crisis Card View
// ──────────────────────────────────────────────

const CrisisCardView: React.FC<{
  card: WellnessCard;
  AnimalComponent: React.FC<{ size?: number }>;
  onTalkToVana: () => void;
  onDismiss: () => void;
}> = ({ card, AnimalComponent, onTalkToVana, onDismiss }) => {
  const handleCall = () => {
    const number = card.helplineNumber || '988';
    Linking.openURL(`tel:${number}`).catch(() => {});
  };

  return (
    <ScrollView contentContainerStyle={styles.content} bounces={false}>
      {/* Handle */}
      <View style={[styles.handle, { backgroundColor: CRISIS_THEME.accentSoft }]} />

      {/* Close button */}
      <TouchableOpacity style={styles.closeBtn} onPress={onDismiss}>
        <Icon name="close" size={22} color="#9CA3AF" />
      </TouchableOpacity>

      {/* Badge */}
      <View style={[styles.typeBadge, { backgroundColor: CRISIS_THEME.accentSoft }]}>
        <Text style={[styles.typeBadgeText, { color: CRISIS_THEME.accent }]}>{CRISIS_THEME.label}</Text>
      </View>

      {/* Animal */}
      <View style={styles.animalContainer}>
        <AnimalComponent size={110} />
      </View>

      {/* Insight */}
      <Text style={styles.insight}>{card.insight}</Text>

      {/* Benefit */}
      <Text style={styles.benefit}>{card.benefit}</Text>

      {/* Helpline box */}
      <View style={styles.helplineBox}>
        <Icon name="call-outline" size={18} color={CRISIS_THEME.accent} style={{ marginRight: 8 }} />
        <View>
          <Text style={styles.helplineLabel}>{card.helplineText || '988 Suicide & Crisis Lifeline — call or text 988'}</Text>
          <Text style={[styles.helplineNumber, { color: CRISIS_THEME.accent }]}>
            {card.helplineNumber || '988'}
          </Text>
        </View>
      </View>

      {/* Call Now button */}
      <TouchableOpacity
        style={[styles.beginBtn, { backgroundColor: CRISIS_THEME.accent }]}
        onPress={handleCall}
        activeOpacity={0.8}
      >
        <Icon name="call" size={16} color="#fff" style={{ marginRight: 8 }} />
        <Text style={styles.beginText}>Call Now</Text>
      </TouchableOpacity>

      {/* Talk to Vana */}
      <TouchableOpacity
        style={[styles.secondaryBtn, { borderColor: CRISIS_THEME.accent }]}
        onPress={onTalkToVana}
        activeOpacity={0.8}
      >
        <Text style={[styles.secondaryText, { color: CRISIS_THEME.accent }]}>Talk to Vana</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// ──────────────────────────────────────────────
// Grounding View (inline 5-4-3-2-1)
// ──────────────────────────────────────────────

const GroundingView: React.FC<{
  step: number;
  theme: TypeTheme;
  AnimalComponent: React.FC<{ size?: number }>;
  onNext: () => void;
  onClose: () => void;
}> = ({ step, theme, AnimalComponent, onNext, onClose }) => {
  const s = GROUNDING_STEPS[step];
  const isLast = step === GROUNDING_STEPS.length - 1;
  return (
    <View style={styles.content}>
      <View style={[styles.handle, { backgroundColor: theme.accentSoft }]} />
      <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
        <Icon name="close" size={22} color="#9CA3AF" />
      </TouchableOpacity>

      {/* Small animal companion */}
      <View style={{ marginTop: 8, marginBottom: 12 }}>
        <AnimalComponent size={70} />
      </View>

      {/* Step icon */}
      <View style={[styles.groundingIconCircle, { backgroundColor: theme.accentSoft }]}>
        <Icon name={s.icon} size={32} color={theme.accent} />
      </View>

      <Text style={styles.groundingTitle}>Notice {s.num}...</Text>
      <Text style={styles.groundingDesc}>{s.label}</Text>

      {/* Progress dots */}
      <View style={styles.progressRow}>
        {GROUNDING_STEPS.map((_, i) => (
          <View
            key={i}
            style={[
              styles.progressDot,
              { backgroundColor: i <= step ? theme.accent : theme.accentSoft },
            ]}
          />
        ))}
      </View>

      <TouchableOpacity
        style={[styles.beginBtn, { backgroundColor: theme.accent }]}
        onPress={onNext}
        activeOpacity={0.8}
      >
        <Text style={styles.beginText}>{isLast ? 'Done' : 'Next'}</Text>
        <Icon name={isLast ? 'checkmark' : 'arrow-forward'} size={16} color="#fff" style={{ marginLeft: 6 }} />
      </TouchableOpacity>
    </View>
  );
};

// ──────────────────────────────────────────────
// Styles — pastel, warm, rounded
// ──────────────────────────────────────────────

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SHEET_HEIGHT,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 12,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 16,
    zIndex: 10,
  },
  typeBadge: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 16,
    marginBottom: 12,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  animalContainer: {
    marginBottom: 16,
  },
  insight: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 24,
    paddingHorizontal: 8,
  },
  benefit: {
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 20,
    paddingHorizontal: 4,
  },
  encouragement: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: 20,
  },
  beginBtn: {
    width: '100%',
    flexDirection: 'row',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  beginText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  laterBtn: {
    paddingVertical: 10,
  },
  laterText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '500',
  },
  // Crisis
  helplineBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 18,
    width: '100%',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  helplineLabel: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 2,
  },
  helplineNumber: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1,
  },
  secondaryBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    marginBottom: 10,
  },
  secondaryText: {
    fontSize: 15,
    fontWeight: '700',
  },
  // Grounding
  groundingIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  groundingTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
  },
  groundingDesc: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 24,
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});

export default WellnessCardModal;
