import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';

interface SummaryItem {
    emoji?: string;
    value: string | number;
    label: string;
}

interface IOSSummaryBarProps {
    items: SummaryItem[];
    backgroundColor?: string;
}

const IOSSummaryBar: React.FC<IOSSummaryBarProps> = ({
    items,
    backgroundColor = '#FFFFFF',
}) => {
    return (
        <View style={[styles.container, { backgroundColor }]}>
            {items.map((item, index) => (
                <View key={index} style={styles.item}>
                    <View style={styles.valueRow}>
                        {item.emoji && <Text style={styles.emoji}>{item.emoji}</Text>}
                        <Text style={styles.value}>{String(item.value)}</Text>
                    </View>
                    <Text style={styles.label}>{item.label}</Text>
                </View>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        borderRadius: 14,
        padding: 16,
        marginHorizontal: 20,
        marginVertical: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
    },
    item: {
        flex: 1,
        alignItems: 'center',
    },
    valueRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    emoji: {
        fontSize: 14,
        marginRight: 4,
    },
    value: {
        fontSize: 18,
        fontWeight: '700',
        color: '#0F172A',
        fontFamily: 'System',
    },
    label: {
        fontSize: 11,
        color: '#64748B',
        fontWeight: '500',
        marginTop: 4,
        fontFamily: 'System',
    },
});

export default IOSSummaryBar;
