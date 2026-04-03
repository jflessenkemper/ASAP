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
      ]),
    ).start();
  }, [bounceAnim]);

  return (
    <Animated.View style={{ transform: [{ translateY: bounceAnim }] }}>
      <Text style={{ fontSize: 24, color: 'white' }}>↓</Text>
    </Animated.View>
  );
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const { user } = useAuth();
  const [showScreen2, setShowScreen2] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(height)).current;
  const [isAnimating, setIsAnimating] = useState(false);

  const handleDiveIn = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      setShowScreen2(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.exp),
        useNativeDriver: true,
      }).start(() => {
        setIsAnimating(false);
      });
    }, 500);
  };

  const handleGoBack = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    Animated.timing(slideAnim, {
      toValue: height,
      duration: 800,
      easing: Easing.in(Easing.exp),
      useNativeDriver: true,
    }).start(() => {
      setShowScreen2(false);
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        setIsAnimating(false);
      });
    });
  };

  // Skip animations and go straight to the app if logged in
  useEffect(() => {
    if (user) {
      setShowScreen2(true);
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
    }
  }, [user, fadeAnim, slideAnim]);

  const memoizedThreeBackground = useCallback(() => <ThreeBackground />, []);

  if (user) {
    return <ClientDashboard />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {!showScreen2 ? (
        <View style={styles.screen1}>
          {memoizedThreeBackground()}
          <View style={styles.content}>
            <View>
              <FlagHeading />
              <View style={styles.subtitleContainer}>
                <TypewriterText text="Get any job done, anywhere, anytime." />
              </View>
            </View>
            {(isMobileDevice() || DEBUG_SHOW_DIVE_IN) && (
              <View style={styles.buttonContainer}>
                <GlassmorphicButton
                  width={width * 0.8}
                  height={60}
                  onPress={handleDiveIn}
                  title="Dive In"
                />
              </View>
            )}
          </View>
        </View>
      ) : (
        <Animated.View
          style={[
            styles.screen2,
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Screen2Map onGoBack={handleGoBack} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  screen1: {
    flex: 1,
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
  empPanel: {
    backgroundColor: COLORS.background,
  },
  storeLogos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
