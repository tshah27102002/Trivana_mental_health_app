/**
 * PHQ-4 ASSESSMENT SCREEN
 * Weekly mental health screening with 4 validated questions.
 * Saves results to SQLite, awards gems/XP on completion.
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../../contexts';
import { useRewards } from '../../contexts/RewardsContext';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import RAGIndexManager from '../../services/RAGIndexManager';
import {
  PHQ4_QUESTIONS,
  PHQ4_OPTIONS,
  PHQ4_TIMEFRAME,
  getPHQ4Severity,
  getPHQ4SeverityLabel,
  getPHQ4SeverityColor,
} from '../../config/phq4Questions';

const { width } = Dimensions.get('window');

interface Props {
  navigation: any;
}

const PHQ4AssessmentScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { addGems, addXP } = useRewards();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<number[]>([-1, -1, -1, -1]);
  const [isComplete, setIsComplete] = useState(false);
  const [result, setResult] = useState<{
    totalScore: number;
    severity: string;
    anxietyScore: number;
    depressionScore: number;
  } | null>(null);

  const handleAnswer = useCallback((value: number) => {
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = value;
    setAnswers(newAnswers);

    // Auto-advance after short delay
    setTimeout(() => {
      if (currentQuestion < 3) {
        setCurrentQuestion(currentQuestion + 1);
      }
    }, 300);
  }, [currentQuestion, answers]);

  const handleSubmit = useCallback(async () => {
    if (answers.some(a => a === -1)) return;

    const totalScore = answers.reduce((sum, a) => sum + a, 0);
    const anxietyScore = answers[0] + answers[1];
    const depressionScore = answers[2] + answers[3];
    const severity = getPHQ4Severity(totalScore);

    // Save to SQLite
    if (user?.id) {
      await UnifiedDatabaseService.savePHQ4Assessment(
        user.id,
        answers,
        totalScore,
        severity
      );
      RAGIndexManager.queueRebuild();
    }

    // Award rewards
    try {
      await addGems(15, 'PHQ-4 Assessment');
      await addXP(50, 'PHQ-4 Assessment');
    } catch {}

    setResult({ totalScore, severity, anxietyScore, depressionScore });
    setIsComplete(true);
  }, [answers, user, addGems, addXP]);

  const handleDone = () => {
    navigation.goBack();
  };

  if (isComplete && result) {
    const severityColor = getPHQ4SeverityColor(result.severity as any);

    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.resultContainer}>
          <View style={[styles.resultCircle, { borderColor: severityColor }]}>
            <Text style={[styles.resultScore, { color: severityColor }]}>
              {result.totalScore}
            </Text>
            <Text style={styles.resultOutOf}>out of 12</Text>
          </View>

          <Text style={[styles.resultSeverity, { color: severityColor }]}>
            {getPHQ4SeverityLabel(result.severity as any)}
          </Text>

          <View style={styles.subscaleRow}>
            <View style={styles.subscaleCard}>
              <Text style={styles.subscaleLabel}>Anxiety</Text>
              <Text style={styles.subscaleScore}>{result.anxietyScore}/6</Text>
            </View>
            <View style={styles.subscaleCard}>
              <Text style={styles.subscaleLabel}>Depression</Text>
              <Text style={styles.subscaleScore}>{result.depressionScore}/6</Text>
            </View>
          </View>

          <Text style={styles.resultNote}>
            This screening is not a diagnosis. If you're experiencing distress,
            please reach out to a mental health professional.
          </Text>

          <View style={styles.rewardBadge}>
            <Icon name="diamond" size={16} color="#FFD700" />
            <Text style={styles.rewardText}>+15 Gems, +50 XP earned</Text>
          </View>

          <TouchableOpacity style={styles.doneButton} onPress={handleDone}>
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const question = PHQ4_QUESTIONS[currentQuestion];
  const progress = (currentQuestion + 1) / 4;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Icon name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Weekly Check-in</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>{currentQuestion + 1} of 4</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.timeframe}>{PHQ4_TIMEFRAME}</Text>

        <Text style={styles.questionText}>{question.text}</Text>

        <View style={styles.optionsContainer}>
          {PHQ4_OPTIONS.map((option) => {
            const isSelected = answers[currentQuestion] === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.optionButton,
                  isSelected && styles.optionButtonSelected,
                ]}
                onPress={() => handleAnswer(option.value)}
              >
                <View style={[styles.optionCircle, isSelected && styles.optionCircleSelected]}>
                  {isSelected && <View style={styles.optionCircleFill} />}
                </View>
                <Text style={[
                  styles.optionLabel,
                  isSelected && styles.optionLabelSelected,
                ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.navigationRow}>
        <TouchableOpacity
          style={[styles.navButton, currentQuestion === 0 && styles.navButtonDisabled]}
          onPress={() => currentQuestion > 0 && setCurrentQuestion(currentQuestion - 1)}
          disabled={currentQuestion === 0}
        >
          <Icon name="chevron-back" size={20} color={currentQuestion === 0 ? '#555' : '#FFF'} />
          <Text style={[styles.navButtonText, currentQuestion === 0 && styles.navButtonTextDisabled]}>
            Back
          </Text>
        </TouchableOpacity>

        {currentQuestion === 3 && answers.every(a => a !== -1) ? (
          <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
            <Text style={styles.submitButtonText}>Submit</Text>
            <Icon name="checkmark" size={20} color="#FFF" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.navButton, answers[currentQuestion] === -1 && styles.navButtonDisabled]}
            onPress={() => answers[currentQuestion] !== -1 && currentQuestion < 3 && setCurrentQuestion(currentQuestion + 1)}
            disabled={answers[currentQuestion] === -1 || currentQuestion >= 3}
          >
            <Text style={[styles.navButtonText, answers[currentQuestion] === -1 && styles.navButtonTextDisabled]}>
              Next
            </Text>
            <Icon name="chevron-forward" size={20} color={answers[currentQuestion] === -1 ? '#555' : '#FFF'} />
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  progressContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#1A1A2E',
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#5E72E4',
    borderRadius: 2,
  },
  progressText: {
    color: '#888',
    fontSize: 13,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  timeframe: {
    color: '#888',
    fontSize: 14,
    marginBottom: 24,
    lineHeight: 20,
  },
  questionText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 30,
    marginBottom: 40,
  },
  optionsContainer: {
    gap: 12,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1A1A2E',
    backgroundColor: '#0F0F24',
  },
  optionButtonSelected: {
    borderColor: '#5E72E4',
    backgroundColor: '#1A1A3E',
  },
  optionCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#444',
    marginRight: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCircleSelected: {
    borderColor: '#5E72E4',
  },
  optionCircleFill: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#5E72E4',
  },
  optionLabel: {
    color: '#CCC',
    fontSize: 16,
  },
  optionLabelSelected: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  navigationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 32,
    paddingTop: 16,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 4,
  },
  navButtonDisabled: {
    opacity: 0.4,
  },
  navButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  navButtonTextDisabled: {
    color: '#555',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#5E72E4',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  // Result styles
  resultContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  resultCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  resultScore: {
    fontSize: 48,
    fontWeight: '700',
  },
  resultOutOf: {
    color: '#888',
    fontSize: 14,
    marginTop: -4,
  },
  resultSeverity: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 32,
  },
  subscaleRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 32,
  },
  subscaleCard: {
    flex: 1,
    backgroundColor: '#0F0F24',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  subscaleLabel: {
    color: '#888',
    fontSize: 14,
    marginBottom: 8,
  },
  subscaleScore: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  resultNote: {
    color: '#888',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  rewardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A2E',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    marginBottom: 40,
  },
  rewardText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '500',
  },
  doneButton: {
    backgroundColor: '#5E72E4',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 25,
  },
  doneButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default PHQ4AssessmentScreen;
