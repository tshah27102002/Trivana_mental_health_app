/**
 * Centralized configuration for lifestyle assessment questions
 * This ensures consistency between frontend screens and backend controllers
 */

export interface LifestyleQuestionConfig {
  id: keyof LifestyleResponses;
  question: string;
  subtitle?: string;
  answerOptions: {
    id: string;
    label: string;
    value: number;
    icon: string;
  }[];
}

export interface LifestyleResponses {
  physicalExercise: {
    answer: string;
    score: number;
    question: string;
  };
  phoneUsage: {
    answer: string;
    score: number;
    question: string;
  };
  aloneTime: {
    answer: string;
    score: number;
    question: string;
  };
  socializing: {
    answer: string;
    score: number;
    question: string;
  };
  leisureTime: {
    answer: string;
    score: number;
    question: string;
  };
  sleepHours: {
    answer: string;
    score: number;
    question: string;
  };
}

export const LIFESTYLE_QUESTIONS: Record<keyof LifestyleResponses, LifestyleQuestionConfig> = {
  physicalExercise: {
    id: 'physicalExercise',
    question: 'How often did you engage in physical exercise this week?',
    subtitle: 'E.g., gym, sports, walking, running',
    answerOptions: [
      {
        id: 'none',
        label: 'None',
        value: 1,
        icon: 'close-circle-outline'
      },
      {
        id: '1-2-times',
        label: '1-2 times',
        value: 4,
        icon: 'walk-outline'
      },
      {
        id: '3-4-times',
        label: '3-4 times',
        value: 7,
        icon: 'bicycle-outline'
      },
      {
        id: '5-6-times',
        label: '5-6 times',
        value: 8,
        icon: 'fitness-outline'
      },
      {
        id: 'daily',
        label: 'Daily',
        value: 9,
        icon: 'trophy-outline'
      }
    ]
  },

  phoneUsage: {
    id: 'phoneUsage',
    question: 'How much time did you spend on your phone this past week?',
    subtitle: 'Daily average screen time',
    answerOptions: [
      {
        id: 'less-than-1-hour',
        label: 'Less than 1 hour',
        value: 9,
        icon: 'phone-portrait-outline'
      },
      {
        id: '1-3-hours',
        label: '1-3 hours',
        value: 7,
        icon: 'time-outline'
      },
      {
        id: '3-5-hours',
        label: '3-5 hours',
        value: 5,
        icon: 'hourglass-outline'
      },
      {
        id: '5-8-hours',
        label: '5-8 hours',
        value: 3,
        icon: 'warning-outline'
      },
      {
        id: 'more-than-8-hours',
        label: 'More than 8 hours',
        value: 1,
        icon: 'alert-circle-outline'
      }
    ]
  },

  aloneTime: {
    id: 'aloneTime',
    question: 'How much time did you spend alone in your room or other private space in the past week?',
    subtitle: 'E.g., video games, listening to audio, not interacting with others',
    answerOptions: [
      {
        id: 'less-than-1-hour',
        label: 'Less than 1 hour',
        value: 2,
        icon: 'people-outline'
      },
      {
        id: '1-3-hours',
        label: '1-3 hours',
        value: 4,
        icon: 'time-outline'
      },
      {
        id: '3-6-hours',
        label: '3-6 hours',
        value: 6,
        icon: 'headset-outline'
      },
      {
        id: '6-10-hours',
        label: '6-10 hours',
        value: 8,
        icon: 'game-controller-outline'
      },
      {
        id: 'more-than-10-hours',
        label: 'More than 10 hours',
        value: 9,
        icon: 'bed-outline'
      }
    ]
  },

  socializing: {
    id: 'socializing',
    question: 'How much time did you spend socializing in person this week?',
    subtitle: 'Face-to-face interactions with friends, family, or colleagues',
    answerOptions: [
      {
        id: 'none',
        label: 'None',
        value: 1,
        icon: 'person-outline'
      },
      {
        id: '1-3-hours',
        label: '1-3 hours',
        value: 3,
        icon: 'people-circle-outline'
      },
      {
        id: '3-6-hours',
        label: '3-6 hours',
        value: 6,
        icon: 'happy-outline'
      },
      {
        id: '6-10-hours',
        label: '6-10 hours',
        value: 8,
        icon: 'chatbubbles-outline'
      },
      {
        id: 'more-than-10-hours',
        label: 'More than 10 hours',
        value: 9,
        icon: 'heart-outline'
      }
    ]
  },

  leisureTime: {
    id: 'leisureTime',
    question: 'How much time did you spend on leisure or entertainment activities in the past week?',
    subtitle: 'E.g., watching shows, relaxing, not studying',
    answerOptions: [
      {
        id: 'none',
        label: 'None',
        value: 2,
        icon: 'book-outline'
      },
      {
        id: '1-3-hours',
        label: '1-3 hours',
        value: 4,
        icon: 'tv-outline'
      },
      {
        id: '3-6-hours',
        label: '3-6 hours',
        value: 7,
        icon: 'musical-notes-outline'
      },
      {
        id: '6-10-hours',
        label: '6-10 hours',
        value: 8,
        icon: 'game-controller-outline'
      },
      {
        id: 'more-than-10-hours',
        label: 'More than 10 hours',
        value: 5,
        icon: 'warning-outline'
      }
    ]
  },

  sleepHours: {
    id: 'sleepHours',
    question: 'How many hours per night did you sleep on average this past week?',
    subtitle: 'Quality sleep is crucial for mental health',
    answerOptions: [
      {
        id: 'less-than-4',
        label: 'Less than 4 hours',
        value: 1,
        icon: 'alert-circle-outline'
      },
      {
        id: '4-5-hours',
        label: '4-5 hours',
        value: 3,
        icon: 'moon-outline'
      },
      {
        id: '6-7-hours',
        label: '6-7 hours',
        value: 6,
        icon: 'bed-outline'
      },
      {
        id: '8-9-hours',
        label: '8-9 hours',
        value: 9,
        icon: 'checkmark-circle-outline'
      },
      {
        id: 'more-than-9',
        label: 'More than 9 hours',
        value: 7,
        icon: 'time-outline'
      }
    ]
  }
};

/**
 * Get question configuration by ID
 */
export const getQuestionById = (questionId: keyof LifestyleResponses): LifestyleQuestionConfig => {
  return LIFESTYLE_QUESTIONS[questionId];
};

/**
 * Get all questions as an array
 */
export const getAllQuestions = (): LifestyleQuestionConfig[] => {
  return Object.values(LIFESTYLE_QUESTIONS);
};

/**
 * Get questions map for backend use (question text only)
 */
export const getQuestionsMap = (): Record<keyof LifestyleResponses, string> => {
  const questionsMap: Record<keyof LifestyleResponses, string> = {} as any;

  for (const [key, config] of Object.entries(LIFESTYLE_QUESTIONS)) {
    questionsMap[key as keyof LifestyleResponses] = config.question;
  }

  return questionsMap;
};