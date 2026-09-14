import React, { createContext, useContext, useState, ReactNode } from 'react';
import { CardType, TriggerActivity } from '../services/WellnessProbeService';
import type { ComfortAnimalType } from '../components/WellnessCard/ComfortAnimalSVGs';

export interface ActivityRoute {
  stack: string;           // e.g. 'Mindfulness', 'Journal'
  screen: string;          // e.g. 'BreathingExercise', 'Meditation'
  params?: Record<string, any>;
  label: string;           // e.g. 'Try a Breathing Exercise'
}

export interface WellnessCard {
  id: string;
  type: CardType;
  triggerActivity: TriggerActivity;
  insight: string;
  benefit: string;
  encouragement: string;
  distressScore: number;
  signals: string[];
  generatedAt: number;
  animal: ComfortAnimalType;
  activity: ActivityRoute;
  // Crisis cards bypass LLM — show predefined content + helpline
  isCrisis?: boolean;
  helplineText?: string;
  helplineNumber?: string;
}

interface WellnessCardContextType {
  pendingCard: WellnessCard | null;
  showCard: (card: WellnessCard) => void;
  dismissCard: () => void;
}

const WellnessCardContext = createContext<WellnessCardContextType>({
  pendingCard: null,
  showCard: () => {},
  dismissCard: () => {},
});

export function WellnessCardProvider({ children }: { children: ReactNode }) {
  const [pendingCard, setPendingCard] = useState<WellnessCard | null>(null);

  const showCard = (card: WellnessCard) => setPendingCard(card);
  const dismissCard = () => setPendingCard(null);

  return (
    <WellnessCardContext.Provider value={{ pendingCard, showCard, dismissCard }}>
      {children}
    </WellnessCardContext.Provider>
  );
}

export function useWellnessCard() {
  return useContext(WellnessCardContext);
}

export default WellnessCardContext;
