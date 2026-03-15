import React, { useEffect, useRef } from 'react';
import { View, Text, Image, StyleSheet, Animated } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { AUSTRALIAN_FLAG_URI } from '../assets/images/australian-flag';
import { FONTS } from '../constants/theme';

interface FlagHeadingProps {
  onFadeComplete?: () => void;
  scale?: number;
}

export default function FlagHeading({ onFadeComplete }: FlagHeadingProps) {
  const panAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    onFadeComplete?.();

    // Respect prefers-reduced-motion
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    Animated.loop(
      Animated.sequence([
        Animated.timing(panAnim, {
          toValue: -100,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(panAnim, {
          toValue: 0,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={styles.container} accessibilityRole="header" accessibilityLabel="ASAP">
      <MaskedView
        maskElement={
          <Text style={styles.heading}>ASAP</Text>
        }
      >
        <Animated.View style={{ transform: [{ translateX: panAnim }] }}>
          <Image
            source={{ uri: AUSTRALIAN_FLAG_URI }}
            style={styles.flagImage}
            resizeMode="cover"
          />
        </Animated.View>
      </MaskedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontFamily: FONTS.boldItalic,
    fontSize: 143,
    letterSpacing: 8,
    color: '#000',
    textAlign: 'center',
  },
  flagImage: {
    width: 600,
    height: 170,
  },
});
