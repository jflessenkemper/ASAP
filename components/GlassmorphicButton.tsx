import React from 'react';
import {
  Text,
  StyleSheet,
  Pressable,
  View,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { COLORS, FONTS, SPACING } from '../constants/theme';

interface GlassmorphicButtonProps {
  label: string;
  onPress: () => void;
}

function GlassContent({ label }: { label: string }) {
  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.glassInner,
          {
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          } as any,
        ]}
      >
        <Text style={styles.label}>{label}</Text>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute' as const,
            top: 0,
            left: '-100%',
            width: '50%',
            height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent)',
            animation: 'glass-shine 8s ease-in-out infinite',
            pointerEvents: 'none' as const,
          }}
        />
        <style>{`
          @keyframes glass-shine {
            0% { left: -100%; }
            100% { left: 200%; }
          }
          @media (prefers-reduced-motion: reduce) {
            @keyframes glass-shine { 0%, 100% { left: -100%; } }
          }
        `}</style>
      </View>
    );
  }

  return (
    <BlurView intensity={40} tint="dark" style={styles.glassInner}>
      <Text style={styles.label}>{label}</Text>
    </BlurView>
  );
}

export default function GlassmorphicButton({
  label,
  onPress,
}: GlassmorphicButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.pressable}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={styles.borderWrap}>
        <GlassContent label={label} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    alignSelf: 'center',
    minHeight: 48,
    minWidth: 48,
  },
  borderWrap: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    overflow: 'hidden',
  },
  glassInner: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl + SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: {
    fontFamily: FONTS.regular,
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.8)',
    letterSpacing: 2,
    textAlign: 'center',
  },
});
