import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, Pressable, ScrollView, TextInput, useWindowDimensions, Platform, Alert } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import usePageVisible from '../hooks/usePageVisible';
import SignInModal from './SignInModal';
import FloatingSearchBar from './FloatingSearchBar';
import SuggestionChips from './SuggestionChips';
import ProfileIcon from './ProfileIcon';
import MapView from './MapView';
import BusinessCard from './BusinessCard';
import FuelPriceCard from './FuelPriceCard';

// In-app browser for external links
let WebBrowser: { openBrowserAsync: (url: string) => Promise<any> } | null = null;
try { WebBrowser = require('expo-web-browser'); } catch {}
function openLink(url: string) {
  if (WebBrowser && /^https?:\/\//.test(url)) {
    WebBrowser.openBrowserAsync(url);
  }
}

const BOTTOM_BAR_HEIGHT = 64;

// ── Reusable spinner ──
function Spinner({ size = 32, color = '#388E3C' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        width: size, height: size,
        border: `3px solid rgba(255,255,255,0.12)`,
        borderTopColor: color,
        borderRadius: '50%',
        animation: 'dash-spin 0.8s linear infinite',
      } as any} />
      <style>{`@keyframes dash-spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { [style*="dash-spin"] { animation: none !important; } }`}</style>
    </View>
  );
}

export default function ClientDashboard() {
  const { user, token } = useAuth();
  const isLoggedIn = !!user;
  const { width, height } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState<'Search' | 'Jobs' | 'Fuel'>('Search');
  const [businesses, setBusinesses] = useState<api.Business[]>([]);
  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [fuelPrices, setFuelPrices] = useState<api.FuelPriceCard[]>([]);
  const [isSignInModalVisible, setSignInModalVisible] = useState(false);
  const [mapLocation, setMapLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapMarkers, setMapMarkers] = useState<api.MapMarker[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isVisible = usePageVisible();

  useEffect(() => {
    if (isVisible && isLoggedIn) {
      // fetchJobs();
      // fetchFuelPrices();
    }
  }, [isVisible, isLoggedIn]);

  const handleSearch = async (query: string) => {
    if (!mapLocation) {
      Alert.alert("Location not available", "We need your location to search for businesses.");
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await api.searchBusinesses(query, mapLocation.lat, mapLocation.lng);
      setBusinesses(result.businesses);
    } catch (err: any) {
      setError(err.message || "An error occurred during search.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <View style={styles.container}>
      {isSignInModalVisible && <SignInModal visible={isSignInModalVisible} onClose={() => setSignInModalVisible(false)} />}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>ASAP</Text>
        <ProfileIcon isLoggedIn={isLoggedIn} onPress={() => setSignInModalVisible(true)} />
      </View>

      <View style={{ zIndex: 10, paddingHorizontal: SPACING.m, paddingTop: SPACING.m }}>
        <FloatingSearchBar onSearch={handleSearch} />
        <SuggestionChips
          chips={[
            { label: 'Cheapest Unleaded 91', query: 'Cheapest Unleaded 91', emoji: '⛽' },
            { label: 'Closest Diesel', query: 'Closest Diesel', emoji: '⛽' },
          ]}
          onSelect={handleSearch}
        />
      </View>

      <MapView markers={mapMarkers} />

      {/* Main content area */}
      <ScrollView
        style={styles.contentArea}
        contentContainerStyle={{ paddingBottom: BOTTOM_BAR_HEIGHT + 20 }}
      >
        {activeTab === 'Search' && businesses.map(b => <BusinessCard key={b.id} business={b} />)}
        {activeTab === 'Fuel' && fuelPrices.map((p, i) => <FuelPriceCard key={i} price={p} />)}
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomBar}>
         {/* ... bottom bar tabs ... */}
      </View>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.m,
    paddingTop: Platform.OS === 'web' ? SPACING.m : (SPACING.l + 20),
    paddingBottom: SPACING.s,
    backgroundColor: COLORS.background,
    zIndex: 20,
  },
  headerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    color: COLORS.text,
  },
  contentArea: {
    flex: 1,
    paddingHorizontal: SPACING.m,
  },
  bottomBar: {
    height: BOTTOM_BAR_HEIGHT,
    backgroundColor: 'rgba(33,33,33,0.85)',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  }
});