import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Slot } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  Jost_400Regular,
  Jost_400Regular_Italic,
  Jost_700Bold,
  Jost_700Bold_Italic,
} from '@expo-google-fonts/jost';
import { AuthProvider } from '../contexts/AuthContext';
import { COLORS } from '../constants/theme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Jost_400Regular,
    Jost_400Regular_Italic,
    Jost_700Bold,
    Jost_700Bold_Italic,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.accent} accessibilityLabel="Loading application" />
      </View>
    );
  }

  return (
    <AuthProvider>
      <View style={styles.root}>
        <Slot />
      </View>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
});
