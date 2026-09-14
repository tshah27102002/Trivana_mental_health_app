import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSControlButtonsProps {
    isPlaying: boolean;
    isPaused?: boolean;
    onPlayPause: () => void;
    onStop?: () => void;
    onReset?: () => void;
    accentColor?: string;
    showStop?: boolean;
    showReset?: boolean;
    disabled?: boolean;
    size?: 'small' | 'medium' | 'large';
}

const IOS_COLORS = {
    background: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    border: '#E2E8F0',
    primary: '#6366F1',
    danger: '#EF4444',
};

const SIZE_CONFIG = {
    small: { button: 44, icon: 20, secondary: 36 },
    medium: { button: 64, icon: 28, secondary: 44 },
    large: { button: 80, icon: 36, secondary: 52 },
};

const IOSControlButtons: React.FC<IOSControlButtonsProps> = ({
    isPlaying,
    isPaused = false,
    onPlayPause,
    onStop,
    onReset,
    accentColor = '#6366F1',
    showStop = true,
    showReset = false,
    disabled = false,
    size = 'large',
}) => {
    const sizeConfig = SIZE_CONFIG[size];

    return (
        <View style={styles.container}>
            {/* Stop Button */}
            {showStop && onStop && (
                <TouchableOpacity
                    style={[
                        styles.secondaryButton,
                        {
                            width: sizeConfig.secondary,
                            height: sizeConfig.secondary,
                            borderRadius: sizeConfig.secondary / 2,
                        },
                        disabled && styles.disabled,
                    ]}
                    onPress={onStop}
                    disabled={disabled}
                    activeOpacity={0.7}
                >
                    <Icon name="stop" size={sizeConfig.icon * 0.75} color={IOS_COLORS.danger} />
                </TouchableOpacity>
            )}

            {/* Play/Pause Button */}
            <TouchableOpacity
                style={[
                    styles.playButton,
                    {
                        width: sizeConfig.button,
                        height: sizeConfig.button,
                        borderRadius: sizeConfig.button / 2,
                        backgroundColor: accentColor,
                    },
                    disabled && styles.disabled,
                ]}
                onPress={onPlayPause}
                disabled={disabled}
                activeOpacity={0.7}
            >
                <Icon
                    name={isPlaying && !isPaused ? 'pause' : 'play'}
                    size={sizeConfig.icon}
                    color="#FFFFFF"
                    style={isPlaying && !isPaused ? {} : { marginLeft: 4 }}
                />
            </TouchableOpacity>

            {/* Reset Button */}
            {showReset && onReset && (
                <TouchableOpacity
                    style={[
                        styles.secondaryButton,
                        {
                            width: sizeConfig.secondary,
                            height: sizeConfig.secondary,
                            borderRadius: sizeConfig.secondary / 2,
                        },
                        disabled && styles.disabled,
                    ]}
                    onPress={onReset}
                    disabled={disabled}
                    activeOpacity={0.7}
                >
                    <Icon name="refresh" size={sizeConfig.icon * 0.75} color={accentColor} />
                </TouchableOpacity>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
    },
    playButton: {
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 8,
    },
    secondaryButton: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: IOS_COLORS.background,
        borderWidth: 1,
        borderColor: IOS_COLORS.border,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 3,
    },
    disabled: {
        opacity: 0.5,
    },
});

export default IOSControlButtons;
