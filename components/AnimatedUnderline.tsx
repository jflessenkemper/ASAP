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
    Animated.loop(
      Animated.timing(animValue, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const translateX = animValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-100, 100, -100],
  });

  return (
    <View style={[styles.container, { width: width as any }]}>
      <Animated.View
        style={[
          styles.gradientWrapper,
          { transform: [{ translateX }] },
        ]}
      >
        <LinearGradient
          colors={['transparent', COLORS.accent, '#80DEEA', COLORS.accent, 'transparent']}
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
