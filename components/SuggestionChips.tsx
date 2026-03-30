import React, { useRef, useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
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
const SCROLL_SPEED = 30; // pixels per second

export default function SuggestionChips({
  chips = DEFAULT_CHIPS,
  onSelect,
  visible = true,
}: SuggestionChipsProps) {
  const fadeAnim = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const scrollX = useRef(new Animated.Value(0)).current;
  const [halfWidth, setHalfWidth] = useState(0);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, fadeAnim]);

  // Start marquee loop once we know the content width
  useEffect(() => {
    if (halfWidth <= 0 || !visible) {
      animRef.current?.stop();
      return;
    }
    const duration = (halfWidth / SCROLL_SPEED) * 1000;
    scrollX.setValue(0);
    const loop = Animated.loop(
      Animated.timing(scrollX, {
        toValue: -halfWidth,
        duration,
        useNativeDriver: true,
        // @ts-ignore - linear easing
        easing: (t: number) => t,
      }),
    );
    animRef.current = loop;
    loop.start();
    return () => loop.stop();
  }, [halfWidth, visible, scrollX]);

  const onHalfLayout = useCallback((e: any) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setHalfWidth(w);
  }, []);

  const renderChips = (keyPrefix: string) =>
    chips.map((chip, i) => (
      <Pressable
        key={`${keyPrefix}-${i}`}
        onPress={() => onSelect(chip)}
        style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
        accessibilityRole="button"
        accessibilityLabel={chip.label}
      >
        {chip.emoji && <Text style={styles.chipIcon}>{chip.emoji}</Text>}
        <Text style={styles.chipText}>{chip.label}</Text>
      </Pressable>
    ));

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]} pointerEvents={visible ? 'auto' : 'none'}>
      <View style={styles.marqueeClip}>
        <Animated.View style={[styles.marqueeTrack, { transform: [{ translateX: scrollX }] }]}>  
          <View style={styles.scroll} onLayout={onHalfLayout}>
            {renderChips('a')}
          </View>
          <View style={styles.scroll}>
            {renderChips('b')}
          </View>
        </Animated.View>
      </View>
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
  marqueeClip: {
    overflow: 'hidden',
  },
  marqueeTrack: {
    flexDirection: 'row',
  },
  scroll: {
    flexDirection: 'row',
    paddingRight: CHIP_GAP,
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
