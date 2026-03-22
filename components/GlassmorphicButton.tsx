import React, { useState } from 'react';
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

function GlassContent({ label, pressed }: { label: string; pressed: boolean }) {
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
        <style>{`
          .dive-in-wrap {
            position: relative;
            border-radius: 10px;
            overflow: hidden;
            transition: box-shadow 0.2s;
          }
          .dive-in-wrap.pressed {
            box-shadow: 0 0 10px rgba(200, 200, 200, 0.2), 0 0 20px rgba(200, 200, 200, 0.08);
          }
          .dive-in-wrap:focus-within {
            outline: 2px solid #6B9EFF;
            outline-offset: 2px;
          }
          .dive-in-wrap::after {
            content: '';
            position: absolute;
            top: 0; left: -100%; width: 50%; height: 100%;
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent);
            animation: glass-shine-dive 4s ease-in-out infinite;
            pointer-events: none;
            z-index: 1;
          }
          @keyframes glass-shine-dive {
            0% { left: -100%; }
            100% { left: 200%; }
          }
          @media (prefers-reduced-motion: reduce) {
            .dive-in-wrap::after { animation: none; }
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
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={styles.pressable}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <div className={`dive-in-wrap${pressed ? ' pressed' : ''}`}>
        <View style={styles.borderWrap}>
          <GlassContent label={label} pressed={pressed} />
        </View>
      </div>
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
    color: 'rgba(255, 255, 255, 0.95)',
    letterSpacing: 2,
    textAlign: 'center',
  },
});
