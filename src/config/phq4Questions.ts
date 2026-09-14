/**
 * PHQ-4 (Patient Health Questionnaire-4)
 * Validated ultra-brief screening for anxiety and depression.
 * 4 questions, 0-3 scale each. Total 0-12.
 *
 * Questions 1-2: GAD-2 (anxiety subscale)
 * Questions 3-4: PHQ-2 (depression subscale)
 */

export interface PHQ4Question {
  id: number;
  text: string;
  subscale: 'anxiety' | 'depression';
}

export const PHQ4_QUESTIONS: PHQ4Question[] = [
  {
    id: 1,
    text: 'Feeling nervous, anxious, or on edge',
    subscale: 'anxiety',
  },
  {
    id: 2,
    text: 'Not being able to stop or control worrying',
    subscale: 'anxiety',
  },
  {
    id: 3,
    text: 'Feeling down, depressed, or hopeless',
    subscale: 'depression',
  },
  {
    id: 4,
    text: 'Little interest or pleasure in doing things',
    subscale: 'depression',
  },
];

export const PHQ4_OPTIONS = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'Several days' },
  { value: 2, label: 'More than half the days' },
  { value: 3, label: 'Nearly every day' },
];

export const PHQ4_TIMEFRAME = 'Over the last 2 weeks, how often have you been bothered by the following problems?';

export type PHQ4Severity = 'normal' | 'mild' | 'moderate' | 'severe';

export function getPHQ4Severity(totalScore: number): PHQ4Severity {
  if (totalScore <= 2) return 'normal';
  if (totalScore <= 5) return 'mild';
  if (totalScore <= 8) return 'moderate';
  return 'severe';
}

export function getPHQ4SeverityLabel(severity: PHQ4Severity): string {
  switch (severity) {
    case 'normal': return 'Normal';
    case 'mild': return 'Mild';
    case 'moderate': return 'Moderate';
    case 'severe': return 'Severe';
  }
}

export function getPHQ4SeverityColor(severity: PHQ4Severity): string {
  switch (severity) {
    case 'normal': return '#4CAF50';
    case 'mild': return '#FFC107';
    case 'moderate': return '#FF9800';
    case 'severe': return '#F44336';
  }
}
