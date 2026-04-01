import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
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
import useAutoAppUpdate from '../hooks/useAutoAppUpdate';

export default function RootLayout() {
  useAutoAppUpdate();

  const fontsLoaded = true; // TEMP: Disabled for harness timeout debug
  // const [fontsLoaded] = useFonts({
  //   Jost_400Regular,
  //   Jost_400Regular_Italic,
  //   Jost_700Bold,
  //   Jost_700Bold_Italic,
  // });

  // // Reveal #root once fonts are loaded (prevents Times New Roman flash)
  // useEffect(() => {
  //   if (fontsLoaded && Platform.OS === 'web' && typeof document !== 'undefined') {
  //     const root = document.getElementById('root');
  //     if (root) root.style.opacity = '1';
  //   }
  // }, [fontsLoaded]);

  // if (!fontsLoaded) {
  //   return (
  //     <View style={styles.loading}>
  //       <ActivityIndicator size="large" color={COLORS.accent} accessibilityLabel="Loading application" />
  //     </View>
  //   );
  // }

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
