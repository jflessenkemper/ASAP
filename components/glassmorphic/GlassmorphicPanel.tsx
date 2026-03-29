import React from 'react';
import { View, ViewProps, StyleSheet, Platform, Animated } from 'react-native';
import { GLASSMORPHISM, BORDER_RADIUS, SPACING } from '../../constants/theme';
import GlassmorphicCard from './GlassmorphicCard';

interface GlassmorphicPanelProps extends ViewProps {
  position?: 'top' | 'bottom' | 'center';
  fullWidth?: boolean;
  animated?: boolean;
  visible?: boolean;
  children: React.ReactNode;
}

export default function GlassmorphicPanel({
  position = 'bottom',
  fullWidth = false,
  animated = true,
  visible = true,
  style,
  children,
  ...props
}: GlassmorphicPanelProps) {
  const animValue = React.useRef(new Animated.Value(visible ? 1 : 0)).current;

  React.useEffect(() => {
    if (animated) {
      Animated.timing(animValue, {
        toValue: visible ? 1 : 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, animated]);

  const positionStyles = {
    top: {
      top: SPACING.lg,
      left: fullWidth ? SPACING.md : SPACING.lg,
      right: fullWidth ? SPACING.md : SPACING.lg,
    },
    bottom: {
      bottom: SPACING.lg,
      left: fullWidth ? SPACING.md : SPACING.lg,
      right: fullWidth ? SPACING.md : SPACING.lg,
    },
    center: {
      top: '50%',
      left: '50%',
      transform: [
        { translateX: '-50%' },
        { translateY: '-50%' },
      ],
      ...(fullWidth && {
        left: SPACING.lg,
        right: SPACING.lg,
        transform: [{ translateY: '-50%' }],
      }),
    },
  };

  const AnimatedCard = Animated.createAnimatedComponent(GlassmorphicCard);

  return (
    <AnimatedCard
      variant="heavy"
      borderVariant="medium"
      shadow="float"
      {...props}
      style={[
        styles.panel,
        positionStyles[position],
        animated && {
          opacity: animValue,
          transform: [
            ...((positionStyles[position] as any).transform || []),
            {
              translateY: animValue.interpolate({
                inputRange: [0, 1],
                outputRange: position === 'bottom' ? [50, 0] : position === 'top' ? [-50, 0] : [0, 0],
              }),
            },
          ],
        },
        style,
      ]}
    >
      <View style={styles.content}>
        {children}
      </View>
    </AnimatedCard>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    zIndex: 10,
    maxWidth: 600,
    width: '100%',
  },
  content: {
    padding: SPACING.lg,
  },
});