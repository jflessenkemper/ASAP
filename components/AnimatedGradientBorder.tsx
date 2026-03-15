import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/theme';

interface AnimatedGradientBorderProps {
  children: React.ReactNode;
  borderRadius?: number;
  borderWidth?: number;
}

export default function AnimatedGradientBorder({
  children,
  borderRadius = 16,
  borderWidth = 1.5,
}: AnimatedGradientBorderProps) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Respect prefers-reduced-motion
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const anim = Animated.loop(
      Animated.timing(animValue, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, []);

  // Translate a wide gradient across the border area to create a "shine" sweep
  const translateX = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [-300, 300],
  });

  return (
    <View style={[styles.outerContainer, { borderRadius }]}>
      {/* Animated gradient border — a wide gradient strip that sweeps across */}
      <Animated.View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius,
            overflow: 'hidden',
            transform: [{ translateX }],
          },
        ]}
      >
        <LinearGradient
          colors={['transparent', COLORS.accent, '#1a3a8a', COLORS.accent, 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ width: 600, height: '100%' }}
        />
      </Animated.View>
      {/* Static subtle border as fallback */}
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius,
            borderWidth: borderWidth,
            borderColor: `${COLORS.accent}40`,
          },
        ]}
      />
      {/* Inner content with margin to reveal the gradient border */}
      <View
        style={[
          styles.innerContainer,
          {
            borderRadius: borderRadius - borderWidth,
            margin: borderWidth,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    overflow: 'hidden',
  },
  innerContainer: {
    overflow: 'hidden',
  },
});
