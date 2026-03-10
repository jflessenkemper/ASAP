import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';

interface ThreeBackgroundProps {
  onReady?: () => void;
}

export default function ThreeBackground({ onReady }: ThreeBackgroundProps) {
  useEffect(() => {
    onReady?.();
  }, []);

  return <View style={styles.container} />;
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.background,
  },
});
