import React, { useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Platform } from 'react-native';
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
      <circle cx="12" cy="12" r="10" /><path d="M12 16l4-4-4-4" /><line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  );
}

interface FloatingSearchBarProps {
  onSearch: (query: string) => void;
  onVoiceStart?: () => void;
  onVoiceStop?: () => void;
  isRecording?: boolean;
  isLoading?: boolean;
  placeholder?: string;
  containerStyle?: any;
}

export default function FloatingSearchBar({
  onSearch,
  onVoiceStart,
  onVoiceStop,
  isRecording = false,
  isLoading = false,
  placeholder = 'Search services, fuel or shops...',
  containerStyle,
}: FloatingSearchBarProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Mic pulse animation while recording
  React.useEffect(() => {
    if (isRecording) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.25, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording, pulseAnim]);

  const handleSubmit = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearch(trimmed);
  }, [query, onSearch]);

  const handleMicPress = useCallback(() => {
    if (isRecording) {
      onVoiceStop?.();
    } else {
      onVoiceStart?.();
    }
  }, [isRecording, onVoiceStart, onVoiceStop]);

  return (
    <View style={[styles.wrapper, containerStyle]}>
      <View style={[styles.bar, focused && styles.barFocused]}>
        <View style={styles.searchIcon}><SvgSearch color="rgba(255,255,255,0.5)" /></View>

        {Platform.OS === 'web' ? (
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e: any) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e: any) => { if (e.key === 'Enter') handleSubmit(); }}
            placeholder={placeholder}
            aria-label={placeholder}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: COLORS.text,
              fontFamily: FONTS.regular,
              fontSize: 16,
              letterSpacing: 0.5,
              padding: 0,
              margin: 0,
              width: '100%',
            } as any}
          />
        ) : null}

        {/* Mic button */}
        {onVoiceStart && (
          <Pressable
            onPress={handleMicPress}
            style={styles.iconBtn}
            accessibilityLabel={isRecording ? 'Stop recording' : 'Start voice search'}
            accessibilityRole="button"
          >
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              {isRecording ? <SvgStop color="#FF6B6B" /> : <SvgMic color={COLORS.accent} />}
            </Animated.View>
          </Pressable>
        )}

        {/* Send button — visible when query has text */}
        {query.trim().length > 0 && (
          <Pressable
            onPress={handleSubmit}
            style={styles.iconBtn}
            accessibilityLabel="Search"
            accessibilityRole="button"
            disabled={isLoading}
          >
            {isLoading
              ? <Text style={{ fontSize: 18, color: 'rgba(255,255,255,0.3)' }}>⏳</Text>
              : <SvgSend color={COLORS.accent} />
            }
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 96,
    left: 0,
    right: 0,
    zIndex: 20,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(33,33,33,0.82)',
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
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
