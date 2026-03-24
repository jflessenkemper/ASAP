import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Animated } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

export interface Chip {
  label: string;
  emoji?: string;
  query: string;
}

const DEFAULT_CHIPS: Chip[] = [
  { label: 'Plumber', emoji: '🔧', query: 'plumber near me' },
  { label: 'Electrician', emoji: '⚡', query: 'electrician near me' },
  { label: 'Cleaner', emoji: '✨', query: 'house cleaner near me' },
  { label: 'Cheap Fuel', emoji: '⛽', query: 'cheapest petrol near me' },
  { label: 'Locksmith', emoji: '🔑', query: 'locksmith near me' },
  { label: 'Handyman', emoji: '🛠️', query: 'handyman near me' },
];

interface SuggestionChipsProps {
  chips?: Chip[];
  onSelect: (query: string) => void;
  visible?: boolean;
}

export default function SuggestionChips({
  chips = DEFAULT_CHIPS,
  onSelect,
  visible = true,
}: SuggestionChipsProps) {
  const fadeAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, fadeAnim]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]} pointerEvents={visible ? 'auto' : 'none'}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {chips.map((chip, i) => (
          <Pressable
            key={i}
            onPress={() => onSelect(chip.query)}
            style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
            accessibilityRole="button"
            accessibilityLabel={chip.label}
          >
            {chip.emoji && (
              <Text style={styles.chipIcon}>{chip.emoji}</Text>
            )}
            <Text style={styles.chipText}>{chip.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 94,
    left: 0,
    right: 0,
    zIndex: 19,
  },
  scroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(33,33,33,0.78)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    // @ts-ignore
    backdropFilter: 'blur(16px)',
    // @ts-ignore
    WebkitBackdropFilter: 'blur(16px)',
  },
  chipPressed: {
    backgroundColor: 'rgba(107,158,255,0.2)',
    borderColor: 'rgba(107,158,255,0.35)',
  },
  chipIcon: {
    marginRight: 6,
    fontSize: 14,
  },
  chipText: {
    color: COLORS.text,
    fontFamily: FONTS.regular,
    fontSize: 13,
    letterSpacing: 0.3,
  },
});
