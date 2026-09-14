export interface TherapeuticPrompt {
  id: string;
  title: string;
  description: string;
  instruction: string;
  category: PromptCategory;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedTime: number;
  benefits: string[];
  icon: string;
  color: string[];
  questions: string[];
  tips?: string[];
}

export type PromptCategory =
  | 'emotion_processing'
  | 'anxiety_depression'
  | 'mindfulness_gratitude'
  | 'cbt_therapy'
  | 'trauma_healing'
  | 'relationship_dynamics';

export const therapeuticPrompts: TherapeuticPrompt[] = [
  // Emotion Processing Prompts
  {
    id: 'emotion_mapping',
    title: 'Emotion Mapping',
    description: 'Visualize your emotions as a physical space',
    instruction: 'Describe your current emotion as if it were a place. Use all your senses.',
    category: 'emotion_processing',
    difficulty: 'beginner',
    estimatedTime: 10,
    benefits: ['Emotional awareness', 'Mindful observation', 'Creative expression'],
    icon: 'map-outline',
    color: ['#4C1D95', '#7C2D12'],
    questions: [
      'What does your emotion look like visually? Describe the colors, lighting, and atmosphere.',
      'What sounds do you hear in this emotional place? Is it quiet, loud, musical, chaotic?',
      'How does it feel to touch things in this space? Rough, smooth, warm, cold?',
      'What scents or tastes are present in this emotional landscape?',
      'If you could walk around this place, what would you discover?'
    ],
    tips: [
      'There are no wrong answers - let your imagination flow',
      'Try to be as detailed as possible with sensory descriptions',
      'Notice if the place changes as you write about it'
    ]
  },
  {
    id: 'letter_to_emotion',
    title: 'Letter to My Emotion',
    description: 'Have a conversation with your feelings',
    instruction: 'Write a letter to the emotion you\'re currently experiencing.',
    category: 'emotion_processing',
    difficulty: 'intermediate',
    estimatedTime: 15,
    benefits: ['Emotional dialogue', 'Self-compassion', 'Understanding emotions'],
    icon: 'mail-outline',
    color: ['#BE185D', '#DC2626'],
    questions: [
      'Dear [Emotion], I want to acknowledge that you are here with me right now...',
      'What are you trying to tell me? What message do you have?',
      'When did you first arrive? What triggered your presence?',
      'How can I honor your presence while also taking care of myself?',
      'What do you need from me right now?'
    ],
    tips: [
      'Address your emotion like a friend, with kindness',
      'Listen to what your emotion might be trying to protect or communicate',
      'End with gratitude for the message, even if it\'s uncomfortable'
    ]
  },
  {
    id: 'why_deep_dive',
    title: 'The "Why" Deep Dive',
    description: 'Uncover the root cause of your emotions',
    instruction: 'Pick an emotion you felt today and ask "why?" five times to find the deeper truth.',
    category: 'emotion_processing',
    difficulty: 'advanced',
    estimatedTime: 20,
    benefits: ['Root cause analysis', 'Self-discovery', 'Pattern recognition'],
    icon: 'search-outline',
    color: ['#1E40AF', '#0C4A6E'],
    questions: [
      'What emotion did you experience today that you want to explore?',
      'Why did you feel this way? (First why)',
      'Why did that situation/thought/event affect you this way? (Second why)',
      'Why is that important to you or threatening? (Third why)',
      'Why does this connect to your deeper values or fears? (Fourth why)',
      'Why does this pattern exist in your life? (Fifth why - the root)',
      'What insights have you discovered through this exploration?'
    ],
    tips: [
      'Be patient with yourself as you dig deeper',
      'Some answers might surprise you',
      'This process often reveals core needs or values'
    ]
  },
  {
    id: 'future_self_soothing',
    title: 'Future Self-Soothing',
    description: 'Wisdom from your future, calmer self',
    instruction: 'Channel advice from a wise, calm future version of yourself.',
    category: 'emotion_processing',
    difficulty: 'intermediate',
    estimatedTime: 12,
    benefits: ['Self-compassion', 'Perspective-taking', 'Inner wisdom'],
    icon: 'time-outline',
    color: ['#DC2626', '#EA580C'],
    questions: [
      'Imagine yourself 5 years from now, having grown through this experience. What do you look like?',
      'What would this future, wiser version of yourself say about your current situation?',
      'What gentle advice would they offer for handling these emotions?',
      'What do they want you to remember about your strength and resilience?',
      'How would they encourage you to move forward with self-compassion?'
    ],
    tips: [
      'Speak to yourself with the kindness you\'d show a good friend',
      'Trust that your future self has learned and grown',
      'Focus on wisdom, not judgment'
    ]
  },

  // Anxiety & Depression Prompts
  {
    id: 'anxiety_dialogue',
    title: 'Anxiety Dialogue',
    description: 'Have a conversation with your anxiety',
    instruction: 'Give your anxiety a voice and then respond with compassion.',
    category: 'anxiety_depression',
    difficulty: 'intermediate',
    estimatedTime: 15,
    benefits: ['Anxiety management', 'Internal dialogue', 'Emotional regulation'],
    icon: 'chatbubbles-outline',
    color: ['#7C2D12', '#A21CAF'],
    questions: [
      'If your anxiety could speak right now, what would it say? Let it talk freely.',
      'What is your anxiety worried about? What scenarios is it imagining?',
      'How would you respond to a friend who said these same worries to you?',
      'What evidence do you have that contradicts your anxiety\'s predictions?',
      'What would you like to say back to your anxiety with kindness and understanding?'
    ],
    tips: [
      'Let anxiety speak without judgment first',
      'Respond to anxiety like a caring friend',
      'Acknowledge valid concerns while challenging catastrophic thinking'
    ]
  },
  {
    id: 'facing_fears',
    title: 'Facing Fears',
    description: 'Process and learn from fear encounters',
    instruction: 'Reflect on a fear you encountered today and how you handled it.',
    category: 'anxiety_depression',
    difficulty: 'beginner',
    estimatedTime: 10,
    benefits: ['Courage building', 'Resilience', 'Fear processing'],
    icon: 'shield-outline',
    color: ['#1E3A8A', '#1E40AF'],
    questions: [
      'What fear did you encounter today, big or small?',
      'How did this fear show up in your body? (tension, rapid heartbeat, etc.)',
      'What thoughts went through your mind when you faced this fear?',
      'How did you cope with this fear? What actions did you take?',
      'What would you do differently next time, or what worked well?',
      'What does facing this fear teach you about your strength?'
    ]
  },
  {
    id: 'success_stories',
    title: 'Success Stories',
    description: 'Celebrate your daily accomplishments',
    instruction: 'Document the small and large victories from your day.',
    category: 'anxiety_depression',
    difficulty: 'beginner',
    estimatedTime: 8,
    benefits: ['Positive focus', 'Self-confidence', 'Achievement recognition'],
    icon: 'trophy-outline',
    color: ['#059669', '#0D9488'],
    questions: [
      'What tasks did you complete today, no matter how small?',
      'What social interactions went well today?',
      'What moment today made you feel proud of yourself?',
      'What challenge did you overcome, even in a small way?',
      'How did you take care of yourself today?',
      'What positive feedback or recognition did you receive?'
    ]
  },

  // Mindfulness & Gratitude Prompts
  {
    id: 'treasure_hunt_memories',
    title: 'Treasure Hunt in Memories',
    description: 'Rediscover forgotten moments of joy',
    instruction: 'Journey back to uncover a forgotten moment of simple happiness.',
    category: 'mindfulness_gratitude',
    difficulty: 'intermediate',
    estimatedTime: 15,
    benefits: ['Gratitude practice', 'Memory exploration', 'Joy recognition'],
    icon: 'gift-outline',
    color: ['#6B21A8', '#A21CAF'],
    questions: [
      'Close your eyes and think back - what\'s a simple moment of joy you\'d almost forgotten?',
      'What were you doing in this moment? Who was there with you?',
      'What made this moment special? What details do you remember?',
      'How did you feel in your body during this moment?',
      'What can you thank your past self for in creating or experiencing this moment?',
      'How does remembering this moment affect how you feel right now?'
    ]
  },
  {
    id: 'body_appreciation',
    title: 'Body Appreciation Tour',
    description: 'A grateful journey through your physical self',
    instruction: 'Express gratitude for your body from toes to head.',
    category: 'mindfulness_gratitude',
    difficulty: 'beginner',
    estimatedTime: 12,
    benefits: ['Body positivity', 'Self-acceptance', 'Mindfulness'],
    icon: 'body-outline',
    color: ['#BE185D', '#DC2626'],
    questions: [
      'Starting with your toes and feet - what are you grateful for about these parts?',
      'Moving to your legs - what experiences and journeys have they carried you through?',
      'Your torso and core - how has this part of you provided strength and support?',
      'Your arms and hands - what have they created, held, and accomplished?',
      'Your neck and head - what thoughts, words, and expressions have they shared?',
      'Looking at your whole body - what overall appreciation can you express?'
    ]
  },

  // CBT Therapy Prompts
  {
    id: 'negative_thought_patterns',
    title: 'Identify Negative Thought Patterns',
    description: 'Challenge and reframe unhelpful thinking',
    instruction: 'Examine a negative thought and find evidence that contradicts it.',
    category: 'cbt_therapy',
    difficulty: 'intermediate',
    estimatedTime: 15,
    benefits: ['Cognitive restructuring', 'Critical thinking', 'Mental flexibility'],
    icon: 'bulb-outline',
    color: ['#1E40AF', '#0C4A6E'],
    questions: [
      'What negative thought have you been having repeatedly lately?',
      'When does this thought typically occur? What triggers it?',
      'What evidence do you have that supports this thought?',
      'What evidence contradicts or challenges this thought?',
      'What would you tell a friend who had this same thought?',
      'How could you reframe this thought in a more balanced way?',
      'What action can you take that aligns with the more balanced thought?'
    ]
  },
  {
    id: 'emotion_tracking',
    title: 'Track Emotions',
    description: 'Understand the connection between thoughts and feelings',
    instruction: 'Record and analyze your emotional patterns throughout the day.',
    category: 'cbt_therapy',
    difficulty: 'advanced',
    estimatedTime: 20,
    benefits: ['Emotional awareness', 'Pattern recognition', 'Thought-feeling connection'],
    icon: 'analytics-outline',
    color: ['#4C1D95', '#7C2D12'],
    questions: [
      'What emotion did you experience most strongly today? Rate its intensity (1-10).',
      'When exactly did this emotion occur? What was happening around you?',
      'What thoughts were going through your mind just before this emotion?',
      'What physical sensations accompanied this emotion?',
      'How did your thoughts influence the intensity or duration of this emotion?',
      'What different thought could you try next time to influence this emotion?',
      'What patterns do you notice in your emotional responses?'
    ]
  }
];
