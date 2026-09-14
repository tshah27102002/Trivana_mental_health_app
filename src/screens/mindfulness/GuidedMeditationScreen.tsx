// src/screens/mindfulness/GuidedMeditationScreen.tsx
import React from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MEDITATION_TRACKS, MeditationTrack } from '../../config/meditationTracks';
import type { MindfulnessStackParamList } from '../../navigation/MindfulnessStackNavigator';

type Nav = NativeStackNavigationProp<MindfulnessStackParamList, 'GuidedMeditation'>;

const COLORS = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#6366F1',
};

export default function GuidedMeditationScreen() {
  const navigation = useNavigation<Nav>();

  const handleTrackPress = (track: MeditationTrack) => {
    navigation.navigate('MeditationPlayer', { trackId: track.id });
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
          <Icon name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Guided Meditations</Text>
        <View style={{ width: 40 }} />
      </View>

      <Text style={styles.subtitle}>Choose a practice and find your calm</Text>

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {MEDITATION_TRACKS.map((track) => (
          <TouchableOpacity
            key={track.id}
            style={styles.card}
            onPress={() => handleTrackPress(track)}
            activeOpacity={0.85}
          >
            {/* Gradient icon */}
            <LinearGradient
              colors={track.gradient}
              style={styles.iconBox}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.iconEmoji}>{track.iconEmoji}</Text>
            </LinearGradient>

            {/* Card content */}
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{track.title}</Text>
              <View style={styles.metaRow}>
                <View style={[styles.badge, { backgroundColor: track.gradient[0] + '20' }]}>
                  <Text style={[styles.badgeText, { color: track.gradient[0] }]}>
                    {track.category}
                  </Text>
                </View>
                <Icon name="time-outline" size={12} color={COLORS.textMuted} style={{ marginLeft: 8 }} />
                <Text style={styles.durationText}>{track.estimatedDuration}</Text>
              </View>
              <Text style={styles.description} numberOfLines={2}>
                {track.description}
              </Text>
            </View>

            {/* Play button */}
            <LinearGradient
              colors={track.gradient}
              style={styles.playBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Icon name="play" size={18} color="#FFF" style={{ marginLeft: 2 }} />
            </LinearGradient>
          </TouchableOpacity>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 20,
    marginTop: 2,
  },
  listContent: { paddingHorizontal: 16, paddingTop: 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 4,
  },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: { fontSize: 30 },
  cardBody: { flex: 1, marginLeft: 14 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  durationText: { fontSize: 12, color: COLORS.textMuted, marginLeft: 4, fontWeight: '500' },
  description: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  playBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
});
