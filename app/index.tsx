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
import DarkmorphismShowcase from '../components/DarkmorphismShowcase';
import ClientDashboard from '../components/ClientDashboard';
import Screen2Map from '../components/Screen2Map';
import MapAvatar from '../components/MapAvatar';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';
import { isMobileDevice } from '../utils/helpers';

const TOP_PANEL_SEQUENCE = ['TL', 'BL', 'BR', 'TR'] as const;

// Debug flag — set to true to show Dive In button on desktop
const DEBUG_SHOW_DIVE_IN = false;

// ─── Bouncing Arrow ───
function BouncingArrow() {
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: -10,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [bounceAnim]);

  return (
    <Animated.View style={{ transform: [{ translateY: bounceAnim }] }}>
      <Text style={{ fontSize: 24, color: 'white' }}>↓</Text>
    </Animated.View>
  );
}

// ─── Component ───
export default function OnboardingScreen() {
  const { width, height } = useWindowDimensions();
  const { isLoading, user } = useAuth();
  const [typingComplete, setTypingComplete] = useState(false);
  const [showDiveIn, setShowDiveIn] = useState(DEBUG_SHOW_DIVE_IN);

  const slideAnim = useRef(new Animated.Value(0)).current;

  // This will slide the screen up to reveal the map
  const slideUp = () => {
    Animated.timing(slideAnim, {
      toValue: -height,
      duration: 1200,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    if (Platform.OS === 'web' && !isMobileDevice()) {
      setShowDiveIn(true);
    }
  }, []);

  if (isLoading) {
    return (
      <View style={styles.screen1}>
        {/* Can show a loading spinner here if needed */}
      </View>
    );
  }

  // If user is logged in, skip onboarding
  if (user) {
    return <ClientDashboard />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar barStyle="light-content" />

      {/* Screen 2: Map (rendered underneath) */}
      <View style={[styles.screen2, { width, height }]}>
        <ThreeBackground />
        <Screen2Map />
        <MapAvatar />
      </View>

      {/* Screen 1: Onboarding (slides up) */}
      <Animated.View
        style={[
          styles.screen1,
          {
            width,
            height,
            position: 'absolute',
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <ThreeBackground />
        <View style={styles.screen1Content}>
          <FlagHeading />

          <View style={{ height: 120, justifyContent: 'center' }}>
            {Platform.OS === 'web' && (
              <DarkmorphismShowcase>
                <TypewriterText
                  text="Get it done, right now."
                  speed={50}
                  delay={500}
                  style={{ ...FONTS.h1, color: COLORS.text, textAlign: 'center' }}
                  onComplete={() => setTypingComplete(true)}
                />
              </DarkmorphismShowcase>
            )}
            {Platform.OS !== 'web' && (
              <TypewriterText
                text="Get anything done, right now."
                speed={50}
                delay={500}
                style={{ ...FONTS.h1, color: COLORS.text, textAlign: 'center' }}
                onComplete={() => setTypingComplete(true)}
              />
            )}
          </View>

          <View style={styles.subtitleContainer}>
            {typingComplete && (
              <TypewriterText
                text="Australia's most-loved platform for local services"
                speed={30}
                delay={0}
                style={{
                  ...FONTS.body3,
                  color: COLORS.textSecondary,
                  textAlign: 'center',
                }}
              />
            )}
          </View>
        </View>

        {showDiveIn && typingComplete && (
          <View style={styles.buttonContainer}>
            <GlassmorphicButton title="Dive In" onPress={slideUp} />
            <View style={{ height: 16 }} />
            <BouncingArrow />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  topPanelOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 100,
    backgroundColor: '#3a3a3a',
  },
  screen1: {
    backgroundColor: COLORS.background,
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
    bottom: 16,.
    alignSelf: 'center',
  },
  screen2: {
    backgroundColor: COLORS.backgroundLight,
  },
  empPanel: {
    backgroundColor: COLORS.background,
  },
  storeLogos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
