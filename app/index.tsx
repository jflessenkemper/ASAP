import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  useWindowDimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { Easing } from 'react-native';
import FlagHeading from '../components/FlagHeading';
import TypewriterText from '../components/TypewriterText';
import GlassmorphicButton from '../components/GlassmorphicButton';
import ThreeBackground from '../components/ThreeBackground';
import ClientDashboard from '../components/ClientDashboard';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';

export default function HomeScreen() {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [webViewport, setWebViewport] = useState({ height: windowHeight, width: windowWidth });
  const viewportHeight = Platform.OS === 'web' ? webViewport.height : windowHeight;
  const viewportWidth = Platform.OS === 'web' ? webViewport.width : windowWidth;
  const { user } = useAuth();
  const appFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(appFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ThreeBackground />
      <Animated.View style={{ flex: 1, opacity: appFade }}>
        {user ? <ClientDashboard /> : <LandingScreen />}
      </Animated.View>
    </View>
  );
}

const LandingScreen = () => {
  return (
    <View style={styles.screen1}>
      <View style={styles.screen1Content}>
        <FlagHeading scale={1} />
        <View style={styles.subtitleContainer}>
          <TypewriterText 
            text="Get it done. ASAP." 
            delay={100} 
            style={{ fontFamily: FONTS.regular, fontSize: 22, color: 'rgba(255,255,255,0.7)' }}
          />
        </View>
      </View>
      <View style={styles.buttonContainer}>
        <GlassmorphicButton
          title="DIVE IN"
          onPress={() => { /* Navigate to login/dashboard */ }}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
  screen1: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  screen1Content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtitleContainer: {
    marginTop: -18,
    minHeight: 0,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
  },
});
