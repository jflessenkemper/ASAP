import React from 'react';
import { StyleSheet, View } from 'react-native';

const AUSTRALIA_SHAPE_PATH =
  'M143 184 L126 175 L112 176 L98 170 L83 158 L77 144 L66 136 L65 121 L54 111 L57 95 L70 82 L77 68 L94 61 L108 49 L127 46 L149 52 L162 65 L183 71 L199 83 L213 93 L228 108 L247 116 L260 130 L258 145 L244 156 L244 173 L232 184 L217 186 L198 196 L180 204 L164 200 L151 191 Z';

export default function AustraliaBackdrop() {
  return (
    <View
      pointerEvents="none"
      style={styles.wrapper}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <svg viewBox="0 0 320 240" style={styles.svg as any}>
        <defs>
          <linearGradient id="ausFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(116, 192, 252, 0.28)" />
            <stop offset="100%" stopColor="rgba(3, 105, 161, 0.1)" />
          </linearGradient>
        </defs>
        <path d={AUSTRALIA_SHAPE_PATH} fill="url(#ausFill)" stroke="rgba(186, 230, 253, 0.34)" strokeWidth="2.6" />
      </svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.6,
  },
  svg: {
    width: '66%',
    maxWidth: 520,
    filter: 'drop-shadow(0 16px 48px rgba(8, 47, 73, 0.45))',
  },
});
