import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Text, StyleSheet, View, Pressable, Animated } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

interface TypewriterTextProps {
  text: string;
  delay?: number;
  speed?: number;
  scale?: number;
  started?: boolean;
  onComplete?: () => void;
}

export default function TypewriterText({
  text,
  delay = 500,
  speed = 80,
  scale = 1,
  started = true,
  onComplete,
}: TypewriterTextProps) {
  const [displayed, setDisplayed] = useState('');
  const indexRef = useRef(0);
  const completedRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintFade = useRef(new Animated.Value(0)).current;
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const skipToEnd = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (delayRef.current) clearTimeout(delayRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    Animated.timing(hintFade, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    setDisplayed(text);
    onComplete?.();
  }, [text, onComplete]);

  useEffect(() => {
    if (!started) return;

    // Respect prefers-reduced-motion: show full text immediately
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplayed(text);
      completedRef.current = true;
      onComplete?.();
      return;
    }

    // Show "tap to skip" hint after 1.5s
    hintTimerRef.current = setTimeout(() => {
      if (!completedRef.current) {
        Animated.timing(hintFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      }
    }, 1500);

    delayRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        indexRef.current += 1;
        if (indexRef.current <= text.length) {
          setDisplayed(text.slice(0, indexRef.current));
        } else {
          if (intervalRef.current) clearInterval(intervalRef.current);
          completedRef.current = true;
          if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
          Animated.timing(hintFade, { toValue: 0, duration: 200, useNativeDriver: true }).start();
          onComplete?.();
        }
      }, speed);
    }, delay);

    return () => {
      if (delayRef.current) clearTimeout(delayRef.current);
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, [text, delay, speed, started]);

  return (
    <Pressable onPress={skipToEnd} style={styles.container} accessibilityRole="text" aria-live="polite">
      <View style={{ position: 'relative' as const }}>
        {/* Invisible full text always present for stable layout */}
        <Text
          style={[styles.text, { fontSize: Math.max(16, 36 * scale), letterSpacing: Math.max(1, 3 * scale), opacity: 0 }]}
        >
          {text}
        </Text>
        {/* Visible typed text overlaid */}
        <Text
          style={[styles.text, { fontSize: Math.max(16, 36 * scale), letterSpacing: Math.max(1, 3 * scale), position: 'absolute' as const, top: 0, left: 0, right: 0 }]}
          accessibilityLabel={text}
        >
          {started ? displayed : ''}
        </Text>
      </View>
      <Animated.Text style={[styles.skipHint, { opacity: hintFade }]}>tap to skip</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  text: {
    fontFamily: FONTS.regular,
    fontSize: 24,
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 2,
  },
  skipHint: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.35)',
    textAlign: 'center',
    marginTop: 8,
  },
});
