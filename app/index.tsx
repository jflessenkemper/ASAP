import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, useWindowDimensions, StatusBar } from 'react-native';
import { Easing } from 'react-native';
import FlagHeading from '../components/FlagHeading';
import TypewriterText from '../components/TypewriterText';
import GlassmorphicButton from '../components/GlassmorphicButton';
import ThreeBackground from '../components/ThreeBackground';
import AustraliaBackdrop from '../components/AustraliaBackdrop';
import ClientDashboard from '../components/ClientDashboard';
import SignInModal from '../components/SignInModal';
import { useAuth } from '../contexts/AuthContext';
import { COLORS } from '../constants/theme';
import { isMobileDevice } from '../utils/helpers';



// Debug flag — set to true to show Dive In button on desktop
const DEBUG_SHOW_DIVE_IN = false;

// ─── Bouncing Arrow ───
function BouncingArrow() {
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: 10,
          duration: 800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 0,
          duration: 800,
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

export default function Page() {
  const { width, height } = useWindowDimensions();
  const { user } = useAuth();
  const [showClientLogin, setShowClientLogin] = useState(false);
  const [showDiveIn, setShowDiveIn] = useState(DEBUG_SHOW_DIVE_IN);

  if (user) {
    return <ClientDashboard />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ThreeBackground />
      <AustraliaBackdrop />
      <View style={[styles.screen1, { width, height }]}>
        <View style={styles.content}>
          <FlagHeading />
          <View style={styles.subtitleContainer}>
            <TypewriterText
              text="As Soon As Possible"
              onComplete={() => {
                if (isMobileDevice || DEBUG_SHOW_DIVE_IN) {
                  setShowDiveIn(true);
                }
              }}
            />
          </View>
        </View>

        {(showDiveIn || !isMobileDevice) && (
          <View style={styles.buttonContainer}>
            <GlassmorphicButton
              label="DIVE IN"
              onPress={() => setShowClientLogin(true)}
            />
            <BouncingArrow />
          </View>
        )}
      </View>
      <SignInModal
        visible={showClientLogin}
        onClose={() => setShowClientLogin(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  screen1: {
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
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
  screen2: {
    backgroundColor: COLORS.backgroundLight,
  },
  storeLogos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
