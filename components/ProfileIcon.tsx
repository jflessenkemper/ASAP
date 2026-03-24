import React from 'react';
import { StyleSheet, Pressable, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

function SvgPerson({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
    </svg>
  );
}

interface ProfileIconProps {
  isLoggedIn: boolean;
  userName?: string;
  onPress: () => void;
}

export default function ProfileIcon({ isLoggedIn, userName, onPress }: ProfileIconProps) {
  const initial = userName ? userName.charAt(0).toUpperCase() : null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.btn, pressed && styles.btnPressed]}
      accessibilityRole="button"
      accessibilityLabel={isLoggedIn ? 'Open profile' : 'Sign in'}
    >
      {isLoggedIn && initial ? (
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
      ) : (
        <SvgPerson color="rgba(255,255,255,0.7)" />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    position: 'absolute',
    top: 52,
    right: 16,
    zIndex: 25,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(33,33,33,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    // @ts-ignore
    backdropFilter: 'blur(16px)',
    // @ts-ignore
    WebkitBackdropFilter: 'blur(16px)',
  },
  btnPressed: {
    backgroundColor: 'rgba(107,158,255,0.2)',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
});
