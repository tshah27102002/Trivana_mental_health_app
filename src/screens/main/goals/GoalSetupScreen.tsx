// src/screens/main/goals/GoalSetupScreen.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import GoalTemplateCard from '../../../components/goals/GoalTemplateCard';
import { GOAL_CATEGORIES, CUSTOM_CATEGORY, GoalTemplate } from '../../../config/goalTemplates';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FREQUENCY_OPTIONS = ['daily', 'weekly', 'custom'] as const;

const GoalSetupScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { createGoal } = useGoals();

  const [step, setStep] = useState<'gallery' | 'form'>('gallery');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('custom');
  const [frequencyType, setFrequencyType] = useState<'daily' | 'weekly' | 'custom'>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [icon, setIcon] = useState('');
  const [color, setColor] = useState('');
  const [saving, setSaving] = useState(false);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  const selectTemplate = (template: GoalTemplate) => {
    setTitle(template.title);
    setDescription(template.description);
    setCategory(template.category);
    setFrequencyType(template.defaultFrequency.type);
    setSelectedDays(template.defaultFrequency.days || []);
    setIcon(template.icon);
    setColor(template.color);
    setStep('form');
  };

  const selectCustom = () => {
    setTitle('');
    setDescription('');
    setCategory('custom');
    setFrequencyType('daily');
    setSelectedDays([]);
    setIcon('🎯');
    setColor(CUSTOM_CATEGORY.color);
    setStep('form');
  };

  const toggleDay = (day: number) => {
    setSelectedDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a goal title.');
      return;
    }
    if (frequencyType === 'custom' && selectedDays.length === 0) {
      Alert.alert('Select days', 'Please select at least one day for your custom schedule.');
      return;
    }

    setSaving(true);
    try {
      await createGoal({
        title: title.trim(),
        description: description.trim(),
        category,
        frequency: {
          type: frequencyType,
          ...(frequencyType === 'custom' ? { days: selectedDays } : {})
        },
        icon,
        color
      });
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create goal');
    } finally {
      setSaving(false);
    }
  };

  // Gallery view
  if (step === 'gallery') {
    return (
      <SafeScreen>
        <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Icon name="arrow-back" size={24} color={textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>Choose a Goal</Text>
            <View style={{ width: 24 }} />
          </View>

          <Text style={[styles.subtitle, { color: textSecondary }]}>
            Pick a category or create your own
          </Text>

          <View style={styles.grid}>
            {GOAL_CATEGORIES.map(cat => (
              <GoalTemplateCard
                key={cat.id}
                name={cat.name}
                icon={cat.icon}
                gradient={cat.gradient}
                onPress={() => setSelectedCategory(cat.id)}
              />
            ))}
            <GoalTemplateCard
              name={CUSTOM_CATEGORY.name}
              icon={CUSTOM_CATEGORY.icon}
              gradient={CUSTOM_CATEGORY.gradient}
              onPress={selectCustom}
            />
          </View>

          {/* Category templates expand */}
          {selectedCategory && (
            <View style={styles.templateList}>
              <Text style={[styles.sectionTitle, { color: textPrimary }]}>
                {GOAL_CATEGORIES.find(c => c.id === selectedCategory)?.name} Goals
              </Text>
              {GOAL_CATEGORIES.find(c => c.id === selectedCategory)?.templates.map(t => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.templateRow, { backgroundColor: surfaceColor }]}
                  onPress={() => selectTemplate(t)}
                >
                  <Text style={{ fontSize: 24, marginRight: 12 }}>{t.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.templateTitle, { color: textPrimary }]}>{t.title}</Text>
                    <Text style={[styles.templateDesc, { color: textSecondary }]}>{t.description}</Text>
                  </View>
                  <Icon name="chevron-forward" size={20} color={textSecondary} />
                </TouchableOpacity>
              ))}
            </View>
          )}

          <View style={{ height: 32 }} />
        </ScrollView>
      </SafeScreen>
    );
  }

  // Form view
  return (
    <SafeScreen>
      <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep('gallery')}>
            <Icon name="arrow-back" size={24} color={textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textPrimary }]}>Set Up Goal</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Title */}
        <Text style={[styles.label, { color: textSecondary }]}>Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: surfaceColor, color: textPrimary }]}
          value={title}
          onChangeText={setTitle}
          placeholder="What do you want to do?"
          placeholderTextColor={textSecondary}
          maxLength={100}
        />

        {/* Description */}
        <Text style={[styles.label, { color: textSecondary }]}>Description (optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea, { backgroundColor: surfaceColor, color: textPrimary }]}
          value={description}
          onChangeText={setDescription}
          placeholder="Why is this important to you?"
          placeholderTextColor={textSecondary}
          multiline
          maxLength={500}
        />

        {/* Frequency */}
        <Text style={[styles.label, { color: textSecondary }]}>How often?</Text>
        <View style={styles.frequencyRow}>
          {FREQUENCY_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.frequencyChip,
                { backgroundColor: surfaceColor },
                frequencyType === opt && { backgroundColor: theme.colors.primary[500] }
              ]}
              onPress={() => setFrequencyType(opt)}
            >
              <Text style={[
                styles.frequencyText,
                { color: textPrimary },
                frequencyType === opt && { color: '#FFF' }
              ]}>
                {opt.charAt(0).toUpperCase() + opt.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom days */}
        {frequencyType === 'custom' && (
          <View style={styles.daysRow}>
            {DAYS.map((day, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.dayChip,
                  { backgroundColor: surfaceColor },
                  selectedDays.includes(i) && { backgroundColor: theme.colors.primary[500] }
                ]}
                onPress={() => toggleDay(i)}
              >
                <Text style={[
                  styles.dayText,
                  { color: textPrimary },
                  selectedDays.includes(i) && { color: '#FFF' }
                ]}>
                  {day}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Save button */}
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: theme.colors.primary[500] }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? 'Creating...' : 'Create Goal'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  subtitle: { fontSize: 14, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  templateList: { marginTop: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12 },
  templateRow: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 8 },
  templateTitle: { fontSize: 16, fontWeight: '500' },
  templateDesc: { fontSize: 13, marginTop: 2 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8, marginTop: 16 },
  input: { borderRadius: 12, padding: 14, fontSize: 16 },
  textArea: { height: 80, textAlignVertical: 'top' },
  frequencyRow: { flexDirection: 'row', gap: 8 },
  frequencyChip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  frequencyText: { fontSize: 14, fontWeight: '600' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  dayChip: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 12, fontWeight: '600' },
  saveButton: { marginTop: 32, paddingVertical: 16, borderRadius: 12, alignItems: 'center' },
  saveButtonText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});

export default GoalSetupScreen;
