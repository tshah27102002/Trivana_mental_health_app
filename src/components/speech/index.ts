export { default as SpeechButton } from './SpeechButton';
export { default as SpeechInput } from './SpeechInput';
export { default as AdvancedSpeechInput } from './AdvancedSpeechInput';
export { default as AudioVisualizer } from './AudioVisualizer';
export { default as JournalSpeechHelper } from './JournalSpeechHelper';
export { default as JournalSpeechIntegration } from './JournalSpeechIntegration';

// Re-export types and contexts
export * from '../../types/speech';
export { default as useSpeechToText } from '../../hooks/useSpeechToText';
export { SpeechProvider, useSpeechContext } from '../../contexts/SpeechContext';