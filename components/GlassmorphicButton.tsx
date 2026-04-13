import React, { useRef } from 'react';
import {
  Text,
  StyleSheet,
  Pressable,
  View,
  Platform,
  Animated,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { FONTS, SPACING } from '../constants/theme';

interface GlassmorphicButtonProps {
  label: string;
  onPress: () => void;
  /** Optional width override (default: auto) */
  width?: number | string;
}

// ─── Shared CSS injected once on web ─────────────────────────────────────────
const WEB_STYLES = `
  .glass3d-btn {
    position: relative;
    display: inline-block;
    border-radius: 12px;
    overflow: hidden;
    /* Raised 3-D look */
    box-shadow:
      0 8px 24px rgba(0,0,0,0.55),
      0 2px 6px rgba(0,0,0,0.4),
      inset 0 1px 0 rgba(255,255,255,0.18),
      inset 0 -2px 0 rgba(0,0,0,0.35);
    transform: translateY(0) scale(1);
    transition: transform 80ms ease, box-shadow 80ms ease;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
  }
  .glass3d-btn:focus-visible {
    outline: 2px solid #6B9EFF;
    outline-offset: 3px;
  }
  /* Pressed: sink down + flatten shadow */
  .glass3d-btn.pressed {
    box-shadow:
      0 2px 8px rgba(0,0,0,0.5),
      inset 0 3px 8px rgba(0,0,0,0.55),
      inset 0 1px 0 rgba(0,0,0,0.2);
    transform: translateY(4px) scale(0.975);
  }
  /* Shine sweep */
  .glass3d-btn::after {
    content: '';
    position: absolute;
    top: 0; left: -100%; width: 50%; height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent);
    animation: glass3d-shine 5s ease-in-out infinite;
    pointer-events: none;
    border-radius: inherit;
  }
  .glass3d-btn.pressed::after { animation: none; }
  @keyframes glass3d-shine {
    0%   { left: -100%; }
    100% { left: 220%; }
  }
  @media (prefers-reduced-motion: reduce) {
    .glass3d-btn, .glass3d-btn.pressed { transition: none; }
    .glass3d-btn::after { animation: none; }
  }
  /* 3-D inputs / textareas */
  .glass3d-input {
    background: rgba(255,255,255,0.07) !important;
    border: 1px solid rgba(255,255,255,0.14) !important;
    border-radius: 12px !important;
    box-shadow:
      inset 0 2px 6px rgba(0,0,0,0.45),
      inset 0 1px 0 rgba(0,0,0,0.25),
      0 1px 0 rgba(255,255,255,0.08) !important;
    transition: box-shadow 80ms ease, transform 80ms ease !important;
  }
  .glass3d-input:focus {
    outline: none !important;
    box-shadow:
      inset 0 3px 8px rgba(0,0,0,0.55),
      inset 0 1px 0 rgba(0,0,0,0.3),
      0 0 0 2px rgba(107,158,255,0.45) !important;
    transform: scale(0.995);
  }
`;

let webStylesInjected = false;
function ensureWebStyles() {
  if (webStylesInjected || Platform.OS !== 'web' || typeof document === 'undefined') return;
  webStylesInjected = true;
  const tag = document.createElement('style');
  tag.textContent = WEB_STYLES;
  document.head.appendChild(tag);
}

// ─── Web implementation ───────────────────────────────────────────────────────
function WebButton({ label, onPress }: { label: string; onPress: () => void }) {
  ensureWebStyles();
  const [pressed, setPressed] = React.useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={label}
      className={`glass3d-btn${pressed ? ' pressed' : ''}`}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => { setPressed(false); onPress(); }}
      onMouseLeave={() => setPressed(false)}
      onTouchStart={() => setPressed(true)}
      onTouchEnd={() => { setPressed(false); onPress(); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPressed(true); } }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') { setPressed(false); onPress(); } }}
    >
      <View
        style={[
          styles.glassInner,
          {
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
          } as any,
        ]}
      >
        <Text style={styles.label}>{label}</Text>
      </View>
    </div>
  );
}

// ─── Native implementation ────────────────────────────────────────────────────
function NativeButton({ label, onPress }: { label: string; onPress: () => void }) {
  const pressAnim = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    Animated.spring(pressAnim, { toValue: 1, useNativeDriver: true, speed: 50, bounciness: 0 }).start();
  };
  const handlePressOut = () => {
    Animated.spring(pressAnim, { toValue: 0, useNativeDriver: true, speed: 30, bounciness: 4 }).start();
  };

  const translateY = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  const scale = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.975] });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.pressable}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View style={{ transform: [{ translateY }, { scale }] }}>
        <BlurView intensity={40} tint="dark" style={styles.glassInner}>
          <Text style={styles.label}>{label}</Text>
        </BlurView>
      </Animated.View>
    </Pressable>
  );
}

// ─── Exported component ───────────────────────────────────────────────────────
export default function GlassmorphicButton({ label, onPress }: GlassmorphicButtonProps) {
  if (Platform.OS === 'web') return <WebButton label={label} onPress={onPress} />;
  return <NativeButton label={label} onPress={onPress} />;
}

const styles = StyleSheet.create({
  pressable: {
    alignSelf: 'center',
    minHeight: 48,
    minWidth: 48,
  },
  glassInner: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl + SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  label: {
    fontFamily: FONTS.regular,
    fontWeight: '700',
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.95)',
    letterSpacing: 2,
    textAlign: 'center',
  },
});
