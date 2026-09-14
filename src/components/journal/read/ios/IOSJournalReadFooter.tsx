import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface IOSJournalReadFooterProps {
    onEdit: () => void;
    onDelete: () => void;
    entryType?: string;
}

export const IOSJournalReadFooter: React.FC<IOSJournalReadFooterProps> = ({
    onEdit,
    onDelete,
    entryType,
}) => {
    const insets = useSafeAreaInsets();

    const handleDelete = () => {
        Alert.alert(
            'Delete Entry',
            'Are you sure you want to delete this journal entry? This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: onDelete
                }
            ]
        );
    };

    return (
        <View style={[styles.container, { paddingBottom: insets.bottom || 20 }]}>
            <View style={styles.content}>
                <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={handleDelete}
                    activeOpacity={0.7}
                >
                    <Icon name="trash-outline" size={20} color="#EF4444" />
                </TouchableOpacity>

                {entryType !== 'therapeutic' && (
                    <TouchableOpacity
                        style={styles.editButton}
                        onPress={onEdit}
                        activeOpacity={0.8}
                    >
                        <Icon name="create-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.editText}>Edit Entry</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 16,
        gap: 16,
    },
    deleteButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#FEF2F2',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#FEE2E2',
    },
    editButton: {
        flex: 1,
        height: 48,
        backgroundColor: '#6366F1',
        borderRadius: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#6366F1',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    editText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#FFFFFF',
        marginLeft: 8,
    },
});
