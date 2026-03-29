import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { GLASSMORPHISM, COLORS, FONTS, SPACING, BORDER_RADIUS } from '../../constants/theme';

interface Tab {
  key: string;
  label: string;
  icon?: string;
}

interface GlassmorphicTabBarProps {
  tabs: Tab[];
  activeTab: string;
  onTabPress: (key: string) => void;
  style?: any;
}

export default function GlassmorphicTabBar({
  tabs,
  activeTab,
  onTabPress,
  style,
}: GlassmorphicTabBarProps) {
  return (
    <View style={[styles.container, style]}>
      {tabs.map((tab) => {
        const isActive = tab.key === activeTab;
        
        return (
          <Pressable
            key={tab.key}
            style={({ pressed, hovered }) => [
              styles.tab,
              isActive && styles.activeTab,
              pressed && styles.pressedTab,
              hovered && !isActive && styles.hoveredTab,
            ]}
            onPress={() => onTabPress(tab.key)}
          >
            {tab.icon && (
              <Text style={[styles.icon, isActive && styles.activeIcon]}>
                {tab.icon}
              </Text>
            )}
            <Text style={[styles.label, isActive && styles.activeLabel]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: GLASSMORPHISM.surfaceLight,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: GLASSMORPHISM.borderLight,
    padding: SPACING.xs,
    ...Platform.select({
      web: {
        backdropFilter: GLASSMORPHISM.backdropHeavy,
        WebkitBackdropFilter: GLASSMORPHISM.backdropHeavy,
        boxShadow: GLASSMORPHISM.shadowFloat,
      } as any,
    }),
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg - 4,
    gap: SPACING.sm,
  },
  activeTab: {
    backgroundColor: GLASSMORPHISM.surfaceMedium,
  },
  hoveredTab: {
    backgroundColor: GLASSMORPHISM.surfaceUltraLight,
  },
  pressedTab: {
    backgroundColor: GLASSMORPHISM.surfaceLight,
  },
  icon: {
    fontSize: 20,
    color: COLORS.text,
    opacity: 0.7,
  },
  activeIcon: {
    opacity: 1,
    color: COLORS.accent,
  },
  label: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.text,
    opacity: 0.7,
  },
  activeLabel: {
    fontFamily: FONTS.bold,
    opacity: 1,
    color: COLORS.accent,
  },
});