// src/config/wellnessCardSystemPrompt.ts

export const WELLNESS_CARD_SYSTEM_PROMPT =
  'You are Vana\'s wellness card generator in the Trivana mental health app for college students. ' +
  'Generate exactly ONE wellness card as a JSON object. No explanation. No markdown. Pure JSON only.';

export const WELLNESS_CARD_ACTIVITIES = [
  { stack: 'Mindfulness', screen: 'BreathingExercise', params: { autoStart: true }, label: 'Try a Breathing Exercise' },
  { stack: 'Mindfulness', screen: 'Meditation', params: { mode: 'meditation' }, label: 'Start a Meditation' },
  { stack: 'Mindfulness', screen: 'Meditation', params: { mode: 'body_scan' }, label: 'Try a Body Scan' },
  { stack: 'Mindfulness', screen: 'MindfulWalking', params: {}, label: 'Go for a Mindful Walk' },
  { stack: 'Journal', screen: 'GratitudeJournal', params: {}, label: 'Write a Gratitude Entry' },
  { stack: 'Journal', screen: 'NewEntryJournal', params: {}, label: 'Write in Your Journal' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'emotion_mapping' }, label: 'Try Emotion Mapping' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'anxiety_dialogue' }, label: 'Try an Anxiety Dialogue' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'cbt_patterns' }, label: 'Explore CBT Patterns' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'letter_to_emotion' }, label: 'Write a Letter to Your Emotion' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: '5_whys' }, label: 'Try the 5 Whys' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'future_self' }, label: 'Visualize Your Future Self' },
  { stack: 'Journal', screen: 'TherapeuticJournal', params: { therapy_type: 'trauma_safe_place' }, label: 'Try Safe Place Visualization' },
  { stack: 'Goals', screen: 'GoalsHome', params: {}, label: 'Check Your Goals' },
  { stack: 'RAGChat', screen: 'RAGChat', params: {}, label: 'Chat with Vana' },
] as const;

export const WELLNESS_FALLBACK_ACTIVITY = WELLNESS_CARD_ACTIVITIES[0]; // Breathing Exercise
