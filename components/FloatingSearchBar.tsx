import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, TextInput } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

function SvgSearch({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}
function SvgMic({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}
function SvgStop({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill={color} stroke="none">
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  );
}
function SvgSend({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><line x1="22" y1="2" x2="12" y2="12" /><line x1="12" y1="12" x2="2" y2="22" />
    </svg>
  );
}


export default function FloatingSearchBar({
  onSearch,
  onMicToggle,
  isMicActive,
  position = 'top',
}: {
  onSearch: (query: string) => void;
  onMicToggle?: () => void;
  isMicActive?: boolean;
  position?: 'top' | 'bottom';
}) {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleSearch = () => {
    if (query.trim().length > 0) {
      onSearch(query);
    }
  };
  
  const focusAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focusAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isFocused]);

  const barStyles = [
    styles.bar,
    isFocused && styles.barFocused,
    {
      borderColor: focusAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['rgba(107,158,255,0.0)', 'rgba(107,158,255,0.35)'],
      }),
      shadowOpacity: focusAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.3, 0.45],
      }),
      transform: [{
        scale: focusAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.02],
        }),
      }],
    }
  ];
  
  return (
    // @ts-ignore
    <Animated.View style={[barStyles, position === 'bottom' ? styles.barBottom : styles.barTop]}>
      <View style={styles.searchIcon}>
        <SvgSearch color={COLORS.text} />
      </View>
      <TextInput
        ref={inputRef}
        style={styles.input}
        placeholder="Find local pros"
        placeholderTextColor="rgba(235, 235, 245, 0.6)"
        onChangeText={setQuery}
        onSubmitEditing={handleSearch}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        value={query}
        returnKeyType="search"
      />
      <Pressable
        onPress={onMicToggle || (() => {})}
        style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
      >
        {isMicActive ? <SvgStop color={COLORS.accent} /> : <SvgMic color={COLORS.text} />}
      </Pressable>
      <Pressable
        onPress={handleSearch}
        style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.6 : 1 }]}
      >
        <SvgSend color={COLORS.text} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  bar: {
    position: 'absolute',
    left: '5%',
    right: '5%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(28,40,58,0.7)',
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(107,158,255,0.0)',
    width: '90%',
    maxWidth: 460,
    // @ts-ignore — web only
    backdropFilter: 'blur(24px)',
    // @ts-ignore
    WebkitBackdropFilter: 'blur(24px)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  barTop: {
    top: 16,
  },
  barBottom: {
    bottom: 22,
    top: 'auto',
    alignSelf: 'center',
  },
  barFocused: {
    borderColor: 'rgba(107,158,255,0.35)',
  },
  searchIcon: {
    marginRight: 10,
  },
  iconBtn: {
    marginLeft: 8,
    padding: 4,
  },
});
