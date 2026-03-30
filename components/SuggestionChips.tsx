import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, ScrollView } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

export interface Chip {
  label: string;
  emoji?: string;
  query: string;
}

const DEFAULT_CHIPS: Chip[] = [
  { label: 'Plumber', emoji: '🔧', query: 'plumber near me' },
  { label: 'Electrician', emoji: '⚡', query: 'electrician near me' },
  { label: 'Cheap Fuel', emoji: '⛽', query: 'cheapest petrol near me' },
  { label: 'Best Deals', emoji: '🛒', query: 'cheapest products near me' },
  { label: 'Cleaner', emoji: '✨', query: 'house cleaner near me' },
  { label: 'Handyman', emoji: '🛠️', query: 'handyman near me' },
];

interface SuggestionChipsProps {
  chips?: Chip[];
  onSelect: (chip: Chip) => void;
  visible?: boolean;
}

const CHIP_GAP = 8;
const HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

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
    <Animated.View style={[styles.wrapper, { opacity: fadeAnim, transform: [{ translateY: fadeAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {chips.map((chip, i) => (
          <Pressable
            key={i}
            onPress={() => onSelect(chip)}
            style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
            accessibilityRole="button"
            accessibilityLabel={chip.label}
            hitSlop={HIT_SLOP}
          >
            {chip.emoji && <Text style={styles.chipIcon}>{chip.emoji}</Text>}
            <Text style={styles.chipText}>{chip.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 156, // Clears the search bar and nav pill
    left: 0,
    right: 0,
    zIndex: 19,
  },
  scrollContent: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: CHIP_GAP,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(1, 13, 38, 0.78)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(107, 158, 255, 0.2)',
    // @ts-ignore
    backdropFilter: 'blur(16px)',
    // @ts-ignore
    WebkitBackdropFilter: 'blur(16px)',
  },
  chipPressed: {
    backgroundColor: 'rgba(107, 158, 255, 0.2)',
    borderColor: 'rgba(107, 158, 255, 0.45)',
  },
  chipIcon: {
    marginRight: 6,
    fontSize: 14,
  },
  chipText: {
    color: '#6B9EFF',
    fontFamily: FONTS.bold,
    fontSize: 13,
    letterSpacing: 0.3,
  },
});
