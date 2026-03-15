import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function AquaGradientBackground() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#012169' }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
  );
}
