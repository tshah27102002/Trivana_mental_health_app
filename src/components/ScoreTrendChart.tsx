/**
 * SCORE TREND CHART
 * Pure SVG line chart showing 5 activity score trends across collected days.
 * No external charting library required.
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import Svg, { Path, Circle, Line, Text as SvgText, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';

export interface ScoreDataPoint {
    date: string;
    leisure_score: number;
    me_score: number;
    phone_score: number;
    sleep_score: number;
    social_score: number;
}

interface ScoreTrendChartProps {
    data: ScoreDataPoint[];
}

const SCORE_LINES = [
    { key: 'leisure_score', label: 'Leisure', color: '#8B5CF6' },
    { key: 'me_score', label: 'Me Time', color: '#EC4899' },
    { key: 'phone_score', label: 'Phone', color: '#F59E0B' },
    { key: 'sleep_score', label: 'Sleep', color: '#3B82F6' },
    { key: 'social_score', label: 'Social', color: '#10B981' },
] as const;

const CHART_HEIGHT = 160;
const PADDING_LEFT = 36;
const PADDING_RIGHT = 12;
const PADDING_TOP = 12;
const PADDING_BOTTOM = 28;
const PLOT_H = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;

const formatDisplayDate = (dateStr: string): string => {
    if (dateStr.length !== 8) return dateStr;
    const month = dateStr.substring(4, 6);
    const day = dateStr.substring(6, 8);
    return `${month}/${day}`;
};

const ScoreTrendChart: React.FC<ScoreTrendChartProps> = ({ data }) => {
    const [activeLines, setActiveLines] = useState<Set<string>>(
        new Set(['leisure_score', 'sleep_score', 'social_score'])
    );

    const toggleLine = (key: string) => {
        setActiveLines(prev => {
            const next = new Set(prev);
            if (next.has(key)) {
                if (next.size > 1) next.delete(key); // keep at least 1
            } else {
                next.add(key);
            }
            return next;
        });
    };

    if (data.length === 0) {
        return (
            <View style={styles.emptyChart}>
                <Text style={styles.emptyChartText}>No score history yet</Text>
                <Text style={styles.emptyChartSub}>Collect data and run predictions to see trends</Text>
            </View>
        );
    }

    // Determine chart width based on data points
    const screenWidth = Dimensions.get('window').width - 32 - 32; // card margins + padding
    const minWidth = screenWidth;
    const pointSpacing = Math.max(48, (screenWidth - PADDING_LEFT - PADDING_RIGHT) / Math.max(data.length - 1, 1));
    const chartWidth = PADDING_LEFT + PADDING_RIGHT + pointSpacing * (data.length - 1);
    const PLOT_W = chartWidth - PADDING_LEFT - PADDING_RIGHT;

    const getX = (index: number) => PADDING_LEFT + (data.length === 1 ? PLOT_W / 2 : index * pointSpacing);
    const getY = (value: number) => PADDING_TOP + PLOT_H * (1 - Math.max(0, Math.min(1, value)));

    const buildPath = (key: keyof ScoreDataPoint): string => {
        return data
            .map((point, i) => {
                const x = getX(i);
                const y = getY(point[key] as number);
                return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
            })
            .join(' ');
    };

    // Y-axis labels
    const yLabels = [1.0, 0.75, 0.5, 0.25, 0.0];

    return (
        <View style={styles.container}>
            {/* Legend toggles */}
            <View style={styles.legendRow}>
                {SCORE_LINES.map(line => {
                    const active = activeLines.has(line.key);
                    return (
                        <TouchableOpacity
                            key={line.key}
                            onPress={() => toggleLine(line.key)}
                            style={[styles.legendChip, active && { backgroundColor: line.color + '22', borderColor: line.color }]}
                        >
                            <View style={[styles.legendDot, { backgroundColor: active ? line.color : '#D1D5DB' }]} />
                            <Text style={[styles.legendLabel, active && { color: line.color, fontWeight: '600' }]}>
                                {line.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Scrollable chart */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Svg width={Math.max(minWidth, chartWidth)} height={CHART_HEIGHT}>
                    {/* Y-axis gridlines + labels */}
                    {yLabels.map((val, i) => {
                        const y = getY(val);
                        return (
                            <React.Fragment key={i}>
                                <Line
                                    x1={PADDING_LEFT}
                                    y1={y}
                                    x2={Math.max(minWidth, chartWidth) - PADDING_RIGHT}
                                    y2={y}
                                    stroke="#E5E7EB"
                                    strokeWidth={1}
                                    strokeDasharray={i === 0 || i === yLabels.length - 1 ? undefined : '4,3'}
                                />
                                <SvgText
                                    x={PADDING_LEFT - 4}
                                    y={y + 4}
                                    fontSize={9}
                                    fill="#9CA3AF"
                                    textAnchor="end"
                                >
                                    {val.toFixed(0) === '1' ? '1.0' : val.toFixed(1).replace('0.', '.')}
                                </SvgText>
                            </React.Fragment>
                        );
                    })}

                    {/* Score lines */}
                    {SCORE_LINES.filter(l => activeLines.has(l.key)).map(line => (
                        <Path
                            key={line.key}
                            d={buildPath(line.key as keyof ScoreDataPoint)}
                            stroke={line.color}
                            strokeWidth={2.5}
                            fill="none"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    ))}

                    {/* Data points + X-axis labels */}
                    {data.map((point, i) => {
                        const x = getX(i);
                        return (
                            <React.Fragment key={point.date}>
                                {SCORE_LINES.filter(l => activeLines.has(l.key)).map(line => {
                                    const y = getY(point[line.key as keyof ScoreDataPoint] as number);
                                    return (
                                        <Circle key={line.key} cx={x} cy={y} r={3.5} fill={line.color} />
                                    );
                                })}
                                <SvgText
                                    x={x}
                                    y={CHART_HEIGHT - 4}
                                    fontSize={9}
                                    fill="#6B7280"
                                    textAnchor="middle"
                                >
                                    {formatDisplayDate(point.date)}
                                </SvgText>
                            </React.Fragment>
                        );
                    })}
                </Svg>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginTop: 4,
    },
    legendRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 12,
    },
    legendChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        backgroundColor: '#F9FAFB',
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    legendLabel: {
        fontSize: 11,
        color: '#6B7280',
    },
    emptyChart: {
        height: 100,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#F8FAFC',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderStyle: 'dashed',
        paddingHorizontal: 16,
    },
    emptyChartText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#9CA3AF',
        marginBottom: 4,
    },
    emptyChartSub: {
        fontSize: 12,
        color: '#D1D5DB',
        textAlign: 'center',
    },
});

export default ScoreTrendChart;
