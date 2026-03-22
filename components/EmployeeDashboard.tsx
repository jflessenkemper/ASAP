import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, Pressable } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import { useLocationTracking } from '../hooks/useLocationTracking';
import MapTab from './employee/MapTab';
import JobsTab from './employee/JobsTab';
import ProfileTab from './employee/ProfileTab';
import EarningsTab from './employee/EarningsTab';

const TABS = [
  { key: 'map', label: '🗺️ Map' },
  { key: 'jobs', label: '📋 Jobs' },
  { key: 'profile', label: '👤 Profile' },
  { key: 'profit', label: '💰 Profit' },
] as const;

type TabKey = typeof TABS[number]['key'];

export default function EmployeeDashboard() {
  const auth = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('jobs');
  const fadeIn = useRef(new Animated.Value(0)).current;

  // Track location every 10 minutes
  useLocationTracking(true);

  useEffect(() => {
    Animated.timing(fadeIn, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  const renderTab = () => {
    switch (activeTab) {
      case 'map': return <MapTab />;
      case 'jobs': return <JobsTab />;
      case 'profile': return <ProfileTab />;
      case 'profit': return <EarningsTab />;
    }
  };

  return (
    <Animated.View style={[styles.container, { opacity: fadeIn }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">ASAP</Text>
        <Pressable onPress={auth.logout} style={styles.logoutBtn} accessibilityRole="button" accessibilityLabel="Log out">
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </View>

      {/* Tab content */}
      <View style={styles.content}>
        {renderTab()}
      </View>

      {/* Bottom tab bar */}
      <View style={styles.tabBar} accessibilityRole="tablist">
        {TABS.map(tab => (
          <Pressable
            key={tab.key}
            onPress={() => setActiveTab(tab.key)}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityLabel={`${tab.label} tab`}
            accessibilityState={{ selected: activeTab === tab.key }}
          >
            <Text style={[styles.tabLabel, activeTab === tab.key && styles.tabLabelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    color: COLORS.accent,
    letterSpacing: 3,
  },
  logoutBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    minHeight: 44,
    justifyContent: 'center',
  },
  logoutText: { fontFamily: FONTS.regular, color: COLORS.text, fontSize: 14, letterSpacing: 1 },
  content: { flex: 1, backgroundColor: COLORS.background },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingBottom: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    minHeight: 48,
    justifyContent: 'center',
  },
  tabActive: {
    borderTopWidth: 2,
    borderTopColor: COLORS.accent,
  },
  tabLabel: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
  },
  tabLabelActive: {
    color: COLORS.accent,
    fontFamily: FONTS.bold,
  },
});
