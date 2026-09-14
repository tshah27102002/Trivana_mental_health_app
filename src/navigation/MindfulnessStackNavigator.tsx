import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import MindfulnessHomeScreen from '../screens/mindfulness/MindfulnessHomeScreen';
import BreathingExerciseScreen from '../screens/main/BreathingExerciseScreen';
import MeditationScreen from '../screens/mindfulness/MeditationScreen';
import MindfulWalkingScreen from '../screens/mindfulness/MindfulWalkingScreen';
import GuidedMeditationScreen from '../screens/mindfulness/GuidedMeditationScreen';
import MeditationPlayerScreen from '../screens/mindfulness/MeditationPlayerScreen';

export type MindfulnessStackParamList = {
    MindfulnessHome: undefined;
    BreathingExercise: undefined;
    /** Legacy timer screen — used only for Body Scan (mode: 'body_scan') */
    Meditation: { mode?: 'meditation' | 'body_scan' };
    MindfulWalking: undefined;
    /** Scrollable list of guided audio meditations */
    GuidedMeditation: undefined;
    /** Immersive audio player for a specific meditation track */
    MeditationPlayer: { trackId: string };
};

const Stack = createNativeStackNavigator<MindfulnessStackParamList>();

const MindfulnessStackNavigator: React.FC = () => {
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
            }}
        >
            <Stack.Screen name="MindfulnessHome" component={MindfulnessHomeScreen} />
            <Stack.Screen name="BreathingExercise" component={BreathingExerciseScreen} />
            <Stack.Screen name="Meditation" component={MeditationScreen} />
            <Stack.Screen name="MindfulWalking" component={MindfulWalkingScreen} />
            <Stack.Screen name="GuidedMeditation" component={GuidedMeditationScreen} />
            <Stack.Screen
                name="MeditationPlayer"
                component={MeditationPlayerScreen}
                options={{ animation: 'slide_from_bottom' }}
            />
        </Stack.Navigator>
    );
};

export default MindfulnessStackNavigator;
