import React, { useEffect, useState, useRef } from 'react';
import { Text, StyleSheet, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

interface TypewriterTextProps {
  text: string;
  delay?: number;
  speed?: number;
  scale?: number;
  onComplete?: () => void;
}

export default function TypewriterText({
  text,
  delay = 500,
  speed = 80,
  scale = 1,
  onComplete,
}: TypewriterTextProps) {
  const [displayed, setDisplayed] = useState('');
  const indexRef = useRef(0);

  useEffect(() => {
    const delayTimer = setTimeout(() => {
      const interval = setInterval(() => {
        indexRef.current += 1;
        if (indexRef.current <= text.length) {
          setDisplayed(text.slice(0, indexRef.current));
        } else {
          clearInterval(interval);
          onComplete?.();
        }
      }, speed);

      return () => clearInterval(interval);
    }, delay);

    return () => clearTimeout(delayTimer);
  }, [text, delay, speed]);

  return (
    <View style={styles.container}>
      <Text style={[styles.text, { fontSize: 36 * scale, letterSpacing: 3 * scale }]}>
        {displayed}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    minHeight: 38,
  },
  text: {
    fontFamily: FONTS.regular,
    fontSize: 24,
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 2,
  },
});
