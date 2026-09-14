import React from 'react';
import { View, ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../contexts';

interface LunaProps {
  size?: number;
  mood?: 'default' | 'happy' | 'excited' | 'concerned' | 'thinking' | 'encouraging';
  animated?: boolean;
  style?: ViewStyle;
}

const AnimatedView = Animated.createAnimatedComponent(View);

const Luna: React.FC<LunaProps> = ({ 
  size = 80, 
  mood = 'default', 
  animated = true, 
  style 
}) => {
  const { theme } = useTheme();
  
  // Animation values
  const breathingScale = useSharedValue(1);
  const floatY = useSharedValue(0);
  
  // Start animations
  React.useEffect(() => {
    if (animated) {
      // Breathing animation
      breathingScale.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 2000 }),
          withTiming(1, { duration: 2000 })
        ),
        -1,
        false
      );
      
      // Floating animation
      floatY.value = withRepeat(
        withSequence(
          withTiming(-3, { duration: 1500 }),
          withTiming(3, { duration: 1500 })
        ),
        -1,
        true
      );
    }
  }, [animated, breathingScale, floatY]);
  
  // Animated styles
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: animated ? breathingScale.value : 1 },
      { translateY: animated ? floatY.value : 0 }
    ],
  }));
  
  // Eye styles based on mood
  const getEyeStyle = () => {
    switch (mood) {
      case 'happy':
      case 'excited':
        return { scaleY: 0.6 }; // Squinted happy eyes
      case 'concerned':
        return { scaleY: 1.2 }; // Wider concerned eyes
      case 'thinking':
        return { scaleY: 0.8 }; // Slightly narrowed thinking eyes
      default:
        return { scaleY: 1 };
    }
  };
  
  // Colors based on theme
  const colors = {
    primary: theme.colors.primary[400],
    secondary: theme.colors.secondary[300],
    accent: theme.colors.accent[300],
    face: theme.isDark ? '#FFE4B5' : '#FFEAA7',
    shadow: theme.isDark ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.1)',
  };

  return (
    <AnimatedView style={[animatedStyle, style]}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="faceGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={colors.face} />
              <Stop offset="100%" stopColor="#FFD700" />
            </LinearGradient>
            <LinearGradient id="bodyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={colors.primary} />
              <Stop offset="100%" stopColor={colors.secondary} />
            </LinearGradient>
          </Defs>
          
          {/* Shadow */}
          <Ellipse
            cx="50"
            cy="95"
            rx="25"
            ry="3"
            fill={colors.shadow}
            opacity="0.3"
          />
          
          {/* Body */}
          <Circle
            cx="50"
            cy="60"
            r="20"
            fill="url(#bodyGradient)"
          />
          
          {/* Head */}
          <Circle
            cx="50"
            cy="35"
            r="22"
            fill="url(#faceGradient)"
            stroke={colors.primary}
            strokeWidth="1"
          />
          
          {/* Eyes */}
          <G style={getEyeStyle()}>
            <Circle
              cx="43"
              cy="30"
              r="3"
              fill="#2C3E50"
            />
            <Circle
              cx="57"
              cy="30"
              r="3"
              fill="#2C3E50"
            />
          </G>
          
          {/* Eye highlights */}
          <Circle cx="44" cy="29" r="1" fill="white" opacity="0.8" />
          <Circle cx="58" cy="29" r="1" fill="white" opacity="0.8" />
          
          {/* Nose */}
          <Circle
            cx="50"
            cy="37"
            r="1.5"
            fill="#E17055"
          />
          
          {/* Mouth based on mood */}
          {mood === 'happy' || mood === 'excited' ? (
            <Path
              d="M 45 42 Q 50 47 55 42"
              stroke="#E17055"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          ) : mood === 'concerned' ? (
            <Path
              d="M 45 45 Q 50 40 55 45"
              stroke="#E17055"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          ) : mood === 'thinking' ? (
            <Circle
              cx="50"
              cy="42"
              r="1"
              fill="#E17055"
            />
          ) : (
            <Path
              d="M 46 42 Q 50 44 54 42"
              stroke="#E17055"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          )}
          
          {/* Cheeks */}
          <Circle cx="38" cy="37" r="3" fill="#FF6B6B" opacity="0.3" />
          <Circle cx="62" cy="37" r="3" fill="#FF6B6B" opacity="0.3" />
          
          {/* Antennae/Hair tuft */}
          <Path
            d="M 45 15 Q 47 8 45 5"
            stroke={colors.accent}
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d="M 55 15 Q 53 8 55 5"
            stroke={colors.accent}
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          
          {/* Antennae tips */}
          <Circle cx="45" cy="5" r="2" fill={colors.accent} />
          <Circle cx="55" cy="5" r="2" fill={colors.accent} />
          
          {/* Arms */}
          <Ellipse
            cx="28"
            cy="55"
            rx="8"
            ry="4"
            fill="url(#bodyGradient)"
            transform="rotate(-20 28 55)"
          />
          <Ellipse
            cx="72"
            cy="55"
            rx="8"
            ry="4"
            fill="url(#bodyGradient)"
            transform="rotate(20 72 55)"
          />
          
          {/* Hands */}
          <Circle cx="22" cy="50" r="4" fill={colors.face} />
          <Circle cx="78" cy="50" r="4" fill={colors.face} />
          
          {/* Legs */}
          <Ellipse
            cx="42"
            cy="78"
            rx="4"
            ry="8"
            fill="url(#bodyGradient)"
          />
          <Ellipse
            cx="58"
            cy="78"
            rx="4"
            ry="8"
            fill="url(#bodyGradient)"
          />
          
          {/* Feet */}
          <Ellipse cx="42" cy="88" rx="6" ry="3" fill={colors.primary} />
          <Ellipse cx="58" cy="88" rx="6" ry="3" fill={colors.primary} />
          
          {/* Special effects for excited mood */}
          {mood === 'excited' && (
            <G>
              <G>
                <Circle cx="25" cy="25" r="2" fill={colors.accent} opacity="0.6" />
                {/* <animate attributeName="opacity" values="0.6;0;0.6" dur="1s" repeatCount="indefinite" /> */}
              </G>
              <G>
                <Circle cx="75" cy="25" r="2" fill={colors.accent} opacity="0.6" />
                {/* <animate attributeName="opacity" values="0;0.6;0" dur="1s" repeatCount="indefinite" /> */}
              </G>
            </G>
          )}
        </Svg>
      </View>
    </AnimatedView>
  );
};

export default Luna;