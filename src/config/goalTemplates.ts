// src/config/goalTemplates.ts

export interface GoalTemplate {
  id: string;
  title: string;
  description: string;
  category: 'social' | 'fitness' | 'academic' | 'mindfulness' | 'self-care' | 'custom';
  icon: string;
  color: string;
  defaultFrequency: { type: 'daily' | 'weekly' | 'custom'; days?: number[] };
}

export interface GoalCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  gradient: string[];
  templates: GoalTemplate[];
}

export const GOAL_CATEGORIES: GoalCategory[] = [
  {
    id: 'social',
    name: 'Social',
    icon: '🤝',
    color: '#F59E0B',
    gradient: ['#F59E0B', '#D97706'],
    templates: [
      { id: 'social-1', title: 'Talk to someone new', description: 'Start a conversation with someone you don\'t usually talk to', category: 'social', icon: '🤝', color: '#F59E0B', defaultFrequency: { type: 'daily' } },
      { id: 'social-2', title: 'Call a friend', description: 'Reach out to a friend with a phone call', category: 'social', icon: '📞', color: '#F59E0B', defaultFrequency: { type: 'weekly' } },
      { id: 'social-3', title: 'Eat with someone', description: 'Share a meal with a friend or classmate', category: 'social', icon: '🍽️', color: '#F59E0B', defaultFrequency: { type: 'daily' } },
    ]
  },
  {
    id: 'fitness',
    name: 'Fitness',
    icon: '💪',
    color: '#EF4444',
    gradient: ['#EF4444', '#DC2626'],
    templates: [
      { id: 'fitness-1', title: 'Walk 10 minutes', description: 'Take a 10-minute walk outside', category: 'fitness', icon: '🚶', color: '#EF4444', defaultFrequency: { type: 'daily' } },
      { id: 'fitness-2', title: 'Do 10 pushups', description: 'Quick pushup set to build strength', category: 'fitness', icon: '💪', color: '#EF4444', defaultFrequency: { type: 'daily' } },
      { id: 'fitness-3', title: 'Stretch for 5 minutes', description: 'A gentle stretching routine', category: 'fitness', icon: '🧘', color: '#EF4444', defaultFrequency: { type: 'daily' } },
    ]
  },
  {
    id: 'academic',
    name: 'Academic',
    icon: '📚',
    color: '#3B82F6',
    gradient: ['#3B82F6', '#2563EB'],
    templates: [
      { id: 'academic-1', title: 'Study for 30 minutes', description: 'Focused study session without distractions', category: 'academic', icon: '📚', color: '#3B82F6', defaultFrequency: { type: 'daily' } },
      { id: 'academic-2', title: 'Read 10 pages', description: 'Read from a textbook or assigned reading', category: 'academic', icon: '📖', color: '#3B82F6', defaultFrequency: { type: 'daily' } },
      { id: 'academic-3', title: 'Review notes', description: 'Go over today\'s class notes', category: 'academic', icon: '📝', color: '#3B82F6', defaultFrequency: { type: 'custom', days: [1, 2, 3, 4, 5] } },
    ]
  },
  {
    id: 'mindfulness',
    name: 'Mindfulness',
    icon: '🧘',
    color: '#8B5CF6',
    gradient: ['#8B5CF6', '#7C3AED'],
    templates: [
      { id: 'mindfulness-1', title: 'Meditate 5 minutes', description: 'A short guided or silent meditation', category: 'mindfulness', icon: '🧘', color: '#8B5CF6', defaultFrequency: { type: 'daily' } },
      { id: 'mindfulness-2', title: 'Deep breathing exercise', description: '3 rounds of deep breathing', category: 'mindfulness', icon: '🌬️', color: '#8B5CF6', defaultFrequency: { type: 'daily' } },
      { id: 'mindfulness-3', title: 'Gratitude moment', description: 'Write down 3 things you\'re grateful for', category: 'mindfulness', icon: '🙏', color: '#8B5CF6', defaultFrequency: { type: 'daily' } },
    ]
  },
  {
    id: 'self-care',
    name: 'Self-Care',
    icon: '🌱',
    color: '#10B981',
    gradient: ['#10B981', '#059669'],
    templates: [
      { id: 'self-care-1', title: 'Drink 8 glasses of water', description: 'Stay hydrated throughout the day', category: 'self-care', icon: '💧', color: '#10B981', defaultFrequency: { type: 'daily' } },
      { id: 'self-care-2', title: 'Sleep by 11pm', description: 'Get to bed at a reasonable hour', category: 'self-care', icon: '😴', color: '#10B981', defaultFrequency: { type: 'daily' } },
      { id: 'self-care-3', title: 'No phone for 1 hour', description: 'Take a break from screens', category: 'self-care', icon: '📵', color: '#10B981', defaultFrequency: { type: 'daily' } },
    ]
  }
];

export const CUSTOM_CATEGORY = {
  id: 'custom',
  name: 'Custom',
  icon: '✏️',
  color: '#6B7280',
  gradient: ['#6B7280', '#4B5563'],
};

export const ANIMAL_NUDGE_MESSAGES = [
  { emoji: '🐻', message: "Hey bear-y important person! Your goals miss you today" },
  { emoji: '🐱', message: "Meow! Just a gentle paw-tap to check in on your goals" },
  { emoji: '🐶', message: "Your goals are waiting like a puppy at the door!" },
  { emoji: '🦊', message: "A little fox told me you have some goals to crush today" },
  { emoji: '🐼', message: "Panda-ring to your success... come check off your goals!" },
  { emoji: '🐰', message: "Hoppy reminder! Your goals are waiting for you" },
  { emoji: '🦉', message: "Owl be honest... your goals need some love today" },
];
