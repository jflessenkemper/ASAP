import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';

export type Chip = string | { label: string; emoji?: string; query: string };

interface SuggestionChipsProps {
  chips: Chip[];
  active?: string;
  onPress: (chip: any) => void;
  style?: any;
}

export default function SuggestionChips({ chips, active, onPress, style }: SuggestionChipsProps) {
  return (
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={false} 
      contentContainerStyle={[styles.container, style]}
    >
      {chips.map((chip, i) => {
        const label = typeof chip === 'string' ? chip : chip.label;
        const isActive = active === label;
        
        return (
          <Pressable
            key={i}
            onPress={() => onPress(chip)}
            style={[
              styles.chip,
              isActive && styles.activeChip
            ]}
          >
            {typeof chip !== 'string' && chip.emoji && (
              <Text style={styles.emoji}>{chip.emoji}</Text>
            )}
            <Text style={[
              styles.label,
              isActive && styles.activeLabel
            ]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  activeChip: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  emoji: {
    marginRight: 6,
    fontSize: 14,
  },
  label: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
  activeLabel: {
    fontFamily: FONTS.bold,
    color: '#fff',
  },
});
