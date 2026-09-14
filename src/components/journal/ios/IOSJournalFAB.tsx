import React from 'react';
import {
    TouchableOpacity,
    Text,
    StyleSheet,
    Animated,
} from 'react-native';

const IOS_COLORS = {
    primary: '#6366F1',
};

interface IOSJournalFABProps {
    onPress: () => void;
    onLongPress?: () => void;
    scale?: Animated.Value;
}

const IOSJournalFAB: React.FC<IOSJournalFABProps> = ({
    onPress,
    onLongPress,
    scale,
}) => {
    const animatedStyle = scale ? { transform: [{ scale }] } : {};

    return (
        <Animated.View style={[styles.container, animatedStyle]}>
            <TouchableOpacity
                style={styles.fab}
                onPress={onPress}
                onLongPress={onLongPress}
                activeOpacity={0.8}
            >
                <Text style={styles.fabIcon}>+</Text>
            </TouchableOpacity>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 30,
        right: 20,
        zIndex: 999,
    },
    fab: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: IOS_COLORS.primary,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
    },
    fabIcon: {
        fontSize: 28,
        fontWeight: '300',
        color: '#FFFFFF',
        marginTop: -2,
    },
});

export default IOSJournalFAB;
