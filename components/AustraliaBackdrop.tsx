import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function AustraliaBackdrop() {
  return <View style={styles.container} pointerEvents="none" />;
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
});
