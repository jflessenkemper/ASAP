import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { FONTS } from '../constants/theme';

interface BottomInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  type?: 'text' | 'email' | 'tel' | 'password' | 'textarea';
  onSubmit?: () => void;
  fade?: Animated.Value;
}

export default function BottomInput({
  value,
  onChangeText,
  placeholder = '',
  accessibilityLabel,
  type = 'text',
  onSubmit,
  fade,
}: BottomInputProps) {
  const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'rgba(255, 255, 255, 0.07)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    borderRadius: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: FONTS.regular,
    fontSize: 18,
    letterSpacing: 1,
    padding: '14px 20px',
    outline: 'none',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    // 3-D inset pressed look
    boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.45), inset 0 1px 0 rgba(0,0,0,0.25), 0 1px 0 rgba(255,255,255,0.08)',
    transition: 'box-shadow 80ms ease, transform 80ms ease',
  };

  const content = type === 'textarea' ? (
    <textarea
      value={value}
      onChange={e => onChangeText((e.target as HTMLTextAreaElement).value)}
      placeholder={placeholder}
      aria-label={accessibilityLabel || placeholder}
      style={{
        ...inputStyle,
        minHeight: 120,
        resize: 'vertical' as const,
      }}
    />
  ) : (
    <input
      type={type}
      value={value}
      onChange={e => onChangeText((e.target as HTMLInputElement).value)}
      onKeyDown={e => {
        if (e.key === 'Enter' && onSubmit) onSubmit();
      }}
      placeholder={placeholder}
      aria-label={accessibilityLabel || placeholder}
      style={inputStyle}
    />
  );

  return (
    <Animated.View style={[styles.container, fade ? { opacity: fade } : undefined]}>
      {content}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
});
