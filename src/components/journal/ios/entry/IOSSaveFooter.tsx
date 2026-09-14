import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const IOS_COLORS = {
    primary: '#6366F1',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    disabled: '#94A3B8',
};

interface IOSSaveFooterProps {
    onSave: () => void;
    isLoading: boolean;
    buttonText: string;
    loadingText?: string;
    accentColor?: string;
}

const IOSSaveFooter: React.FC<IOSSaveFooterProps> = ({
    onSave,
    isLoading,
    buttonText,
    loadingText = 'Saving...',
    accentColor = IOS_COLORS.primary,
}) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
                style={[
                    styles.saveButton,
                    { backgroundColor: isLoading ? IOS_COLORS.disabled : accentColor }
                ]}
                onPress={onSave}
                disabled={isLoading}
            >
                {isLoading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={styles.saveButtonText}>{loadingText}</Text>
                    </View>
                ) : (
                    <Text style={styles.saveButtonText}>{buttonText}</Text>
                )}
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.surface,
        paddingHorizontal: 20,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: IOS_COLORS.border,
    },
    saveButton: {
        borderRadius: 14,
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    loadingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    saveButtonText: {
        fontSize: 17,
        color: '#FFFFFF',
        fontWeight: '600',
        fontFamily: 'System',
    },
});

export default IOSSaveFooter;
