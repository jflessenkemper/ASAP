import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/theme';

interface AnimatedUnderlineProps {
  width?: number | string;
}

export default function AnimatedUnderline({ width = '100%' }: AnimatedUnderlineProps) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Respect prefers-reduced-motion
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const anim = Animated.loop(
      Animated.timing(animValue, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, []);

  const translateX = animValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-100, 100, -100],
  });

  return (
    <View style={[styles.container, { width: width as any }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={[
          styles.gradientWrapper,
          { transform: [{ translateX }] },
        ]}
      >
        <LinearGradient
          colors={['transparent', COLORS.accent, '#1a3a8a', COLORS.accent, 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.gradient}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 2,
    overflow: 'hidden',
    marginTop: 2,
  },
  gradientWrapper: {
    width: 300,
    height: '100%',
    position: 'absolute',
    left: -100,
  },
  gradient: {
    flex: 1,
  },
});
