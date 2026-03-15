import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function AquaGradientBackground() {
  return (
    <View style={StyleSheet.absoluteFill} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <div className="aqua-gradient-bg" />
      <style>{`
        .aqua-gradient-bg {
          position: absolute;
          inset: 0;
          background-image: linear-gradient(180deg, #222222, #3e3e3e, #222222);
          background-size: 100% 600%;
          animation: aquaGradientShift 30s ease infinite;
        }
        @keyframes aquaGradientShift {
          0% { background-position: 50% 0%; }
          50% { background-position: 50% 100%; }
          100% { background-position: 50% 0%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .aqua-gradient-bg { animation: none; }
        }
      `}</style>
    </View>
  );
}
