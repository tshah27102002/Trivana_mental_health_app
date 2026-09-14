/**
 * Centralized configuration for lifestyle assessment questions
 * This ensures consistency between frontend screens and backend controllers
 */

const LIFESTYLE_QUESTIONS_MAP = {
  physicalExercise: 'How often did you engage in physical exercise this week?',
  phoneUsage: 'How much time did you spend on your phone this past week?',
  aloneTime: 'How much time did you spend alone in your room or other private space in the past week?',
  socializing: 'How much time did you spend socializing in person this week?',
  leisureTime: 'How much time did you spend on leisure or entertainment activities in the past week?',
  sleepHours: 'How many hours per night did you sleep on average this past week?'
};

/**
 * Get questions map for backend use (question text only)
 */
export const getQuestionsMap = () => {
  return LIFESTYLE_QUESTIONS_MAP;
};

/**
 * Get question text by ID
 */
export const getQuestionById = (questionId) => {
  return LIFESTYLE_QUESTIONS_MAP[questionId];
};

export default LIFESTYLE_QUESTIONS_MAP;