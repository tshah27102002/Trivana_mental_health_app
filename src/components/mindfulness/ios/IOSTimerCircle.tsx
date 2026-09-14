import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    Animated,
    Dimensions,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';

interface IOSTimerCircleProps {
    size?: number;
    progress: number; // 0-1
    duration: number; // seconds remaining
    phase?: 'inhale' | 'hold' | 'exhale' | 'holdEmpty' | 'idle';
    phaseText?: string;
    accentColor?: string;
    breathingScale?: Animated.Value;
    showBreathingAnimation?: boolean;
    centerContent?: React.ReactNode;
}

const IOS_COLORS = {
    background: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    border: '#E2E8F0',
    primary: '#6366F1',
};

const PHASE_COLORS: Record<string, string> = {
    inhale: '#10B981',
    hold: '#F59E0B',
    exhale: '#3B82F6',
    holdEmpty: '#8B5CF6',
    idle: '#6366F1',
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const IOSTimerCircle: React.FC<IOSTimerCircleProps> = ({
    size = 280,
    progress,
    duration,
    phase = 'idle',
    phaseText,
    accentColor = '#6366F1',
    breathingScale,
    showBreathingAnimation = true,
    centerContent,
}) => {
    const strokeWidth = 8;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference * (1 - progress);

    const phaseColor = PHASE_COLORS[phase] || accentColor;

    const formatTime = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    // Animated scale for breathing effect
    const animatedStyle = showBreathingAnimation && breathingScale
        ? { transform: [{ scale: breathingScale }] }
        : {};

    return (
        <View style={[styles.container, { width: size, height: size }]}>
            {/* Progress Ring */}
            <Svg width={size} height={size} style={styles.svg}>
                {/* Background Circle */}
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={IOS_COLORS.border}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                />
                {/* Progress Circle */}
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={phaseColor}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    rotation="-90"
                    origin={`${size / 2}, ${size / 2}`}
                />
            </Svg>

            {/* Breathing Circle (animated) */}
            <Animated.View style={[styles.breathingCircle, animatedStyle, {
                width: size - 60,
                height: size - 60,
                borderRadius: (size - 60) / 2,
                borderColor: phaseColor,
            }]}>
                {/* Center Content */}
                <View style={styles.centerContent}>
                    {centerContent || (
                        <>
                            <Text style={styles.timeText}>{formatTime(duration)}</Text>
                            {phaseText && (
                                <Text style={[styles.phaseText, { color: phaseColor }]}>
                                    {phaseText}
                                </Text>
                            )}
                        </>
                    )}
                </View>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    svg: {
        position: 'absolute',
    },
    breathingCircle: {
        backgroundColor: IOS_COLORS.background,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        elevation: 5,
    },
    centerContent: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    timeText: {
        fontSize: 48,
        fontWeight: '300',
        color: IOS_COLORS.text,
        fontFamily: 'System',
        letterSpacing: -1,
    },
    phaseText: {
        fontSize: 18,
        fontWeight: '600',
        marginTop: 8,
        textTransform: 'uppercase',
        letterSpacing: 2,
        fontFamily: 'System',
    },
});

export default IOSTimerCircle;
