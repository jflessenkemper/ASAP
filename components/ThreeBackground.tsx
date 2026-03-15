import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';

interface ThreeBackgroundProps {
  onReady?: () => void;
  paused?: boolean;
}

export default function ThreeBackground({ onReady }: ThreeBackgroundProps) {
  useEffect(() => {
    onReady?.();
  }, []);

  return <View style={styles.container} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.background,
  },
});
