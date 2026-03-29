import React from 'react';
import { View, ViewProps, StyleSheet, Platform } from 'react-native';
import { GLASSMORPHISM, BORDER_RADIUS } from '../../constants/theme';

interface GlassmorphicCardProps extends ViewProps {
  variant?: 'light' | 'medium' | 'heavy';
  borderVariant?: 'subtle' | 'light' | 'medium';
  shadow?: 'card' | 'float' | 'glow' | 'none';
  blur?: boolean;
  children: React.ReactNode;
}

export default function GlassmorphicCard({
  variant = 'medium',
  borderVariant = 'light',
  shadow = 'card',
  blur = true,
  style,
  children,
  ...props
}: GlassmorphicCardProps) {
  const surfaceColors = {
    light: GLASSMORPHISM.surfaceLight,
    medium: GLASSMORPHISM.surfaceMedium,
    heavy: GLASSMORPHISM.surfaceHeavy,
  };

  const borderColors = {
    subtle: GLASSMORPHISM.borderSubtle,
    light: GLASSMORPHISM.borderLight,
    medium: GLASSMORPHISM.borderMedium,
  };

  const shadows = {
    card: GLASSMORPHISM.shadowCard,
    float: GLASSMORPHISM.shadowFloat,
    glow: GLASSMORPHISM.shadowGlow,
    none: undefined,
  };

  const backdropFilters = {
    light: GLASSMORPHISM.backdropLight,
    medium: GLASSMORPHISM.backdropMedium,
    heavy: GLASSMORPHISM.backdropHeavy,
  };

  const webStyle = Platform.OS === 'web' && blur ? {
    backdropFilter: backdropFilters[variant],
    WebkitBackdropFilter: backdropFilters[variant],
  } : {};

  return (
    <View
      {...props}
      style={[
        styles.container,
        {
          backgroundColor: surfaceColors[variant],
          borderColor: borderColors[borderVariant],
        },
        shadow !== 'none' && Platform.OS === 'web' && { boxShadow: shadows[shadow] },
        webStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
});