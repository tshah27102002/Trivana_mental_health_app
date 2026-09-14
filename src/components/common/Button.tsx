import React from 'react';
import { TouchableOpacity, Text, ViewStyle, TextStyle, ActivityIndicator } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from '../../contexts';
import { BorderRadius } from '../../theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  style,
  textStyle,
  icon,
  iconPosition = 'left',
}) => {
  const { theme } = useTheme();
  
  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      borderRadius: BorderRadius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
    };
    
    // Size styles
    switch (size) {
      case 'small':
        baseStyle.paddingHorizontal = theme.spacing.md;
        baseStyle.paddingVertical = theme.spacing.xs;
        baseStyle.minHeight = 36;
        break;
      case 'large':
        baseStyle.paddingHorizontal = theme.spacing.xl;
        baseStyle.paddingVertical = theme.spacing.md;
        baseStyle.minHeight = 56;
        break;
      default: // medium
        baseStyle.paddingHorizontal = theme.spacing.lg;
        baseStyle.paddingVertical = theme.spacing.sm;
        baseStyle.minHeight = 48;
    }
    
    // Variant styles
    switch (variant) {
      case 'secondary':
        baseStyle.backgroundColor = theme.colors.secondary[500];
        break;
      case 'outline':
        baseStyle.backgroundColor = 'transparent';
        baseStyle.borderWidth = 2;
        baseStyle.borderColor = theme.colors.primary[500];
        break;
      case 'ghost':
        baseStyle.backgroundColor = 'transparent';
        break;
      default: // primary
        // Will use gradient
        break;
    }
    
    // Disabled style
    if (disabled || loading) {
      baseStyle.opacity = 0.6;
    }
    
    return baseStyle;
  };
  
  const getTextStyle = (): TextStyle => {
    const baseTextStyle: TextStyle = {
      fontFamily: theme.typography.fontFamily.semibold,
      textAlign: 'center',
    };
    
    // Size styles
    switch (size) {
      case 'small':
        baseTextStyle.fontSize = theme.typography.fontSize.sm;
        baseTextStyle.lineHeight = theme.typography.lineHeight.sm;
        break;
      case 'large':
        baseTextStyle.fontSize = theme.typography.fontSize.lg;
        baseTextStyle.lineHeight = theme.typography.lineHeight.lg;
        break;
      default: // medium
        baseTextStyle.fontSize = theme.typography.fontSize.base;
        baseTextStyle.lineHeight = theme.typography.lineHeight.base;
    }
    
    // Variant colors
    switch (variant) {
      case 'outline':
        baseTextStyle.color = theme.colors.primary[500];
        break;
      case 'ghost':
        baseTextStyle.color = theme.colors.primary[500];
        break;
      default: // primary, secondary
        baseTextStyle.color = 'white';
    }
    
    return baseTextStyle;
  };
  
  const buttonStyle = getButtonStyle();
  const titleStyle = getTextStyle();
  
  const renderContent = () => (
    <>
      {loading && (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'ghost' ? theme.colors.primary[500] : 'white'}
          style={{ marginRight: theme.spacing.xs }}
        />
      )}
      {icon && iconPosition === 'left' && !loading && (
        <>{icon}</>
      )}
      <Text style={[titleStyle, textStyle, icon && { marginHorizontal: theme.spacing.xs }]}>
        {title}
      </Text>
      {icon && iconPosition === 'right' && !loading && (
        <>{icon}</>
      )}
    </>
  );
  
  if (variant === 'primary' && !style?.backgroundColor) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        style={[buttonStyle, style]}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={[theme.colors.primary[500], theme.colors.primary[600]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={buttonStyle}
        >
          {renderContent()}
        </LinearGradient>
      </TouchableOpacity>
    );
  }
  
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      style={[buttonStyle, style]}
      activeOpacity={0.8}
    >
      {renderContent()}
    </TouchableOpacity>
  );
};

export default Button;