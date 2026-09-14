// src/config/meditationTracks.ts
// react-native-sound v0.13.0 does NOT support require() — it only accepts plain
// string filenames. Audio files must live in android/app/src/main/assets/ and
// are loaded via new Sound(filename, Sound.MAIN_BUNDLE, callback).

export interface MeditationTrack {
  id: string;
  title: string;
  filename: string;           // plain filename, e.g. 'smile.mp3'
  category: string;
  description: string;
  gradient: [string, string];
  iconEmoji: string;
  estimatedDuration: string;
}

export const MEDITATION_TRACKS: MeditationTrack[] = [
  {
    id: 'smile',
    title: 'Smile Meditation',
    filename: 'smile.mp3',
    category: 'Quick Relief',
    description: 'A brief, uplifting practice to shift your mood in minutes.',
    gradient: ['#10B981', '#059669'],
    iconEmoji: '😊',
    estimatedDuration: '~4 min',
  },
  {
    id: 'meeting',
    title: 'Meeting Meditation',
    filename: 'meeting.mp3',
    category: 'Focus & Presence',
    description: 'Ground yourself before a meeting or important moment.',
    gradient: ['#3B82F6', '#2563EB'],
    iconEmoji: '🧘',
    estimatedDuration: '~9 min',
  },
  {
    id: 'just_like_me',
    title: 'Just Like Me',
    filename: 'just_like_me.mp3',
    category: 'Compassion',
    description: 'A loving-kindness practice for compassion and connection.',
    gradient: ['#EC4899', '#9D174D'],
    iconEmoji: '💙',
    estimatedDuration: '~20 min',
  },
  {
    id: 'patience',
    title: 'Patience Meditation',
    filename: 'patience.mp3',
    category: 'Deep Practice',
    description: 'Cultivate patience and steady presence in everyday life.',
    gradient: ['#8B5CF6', '#6D28D9'],
    iconEmoji: '🌿',
    estimatedDuration: '~45 min',
  },
];
