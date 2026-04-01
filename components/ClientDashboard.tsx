import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import SignInModal from './SignInModal';
import FloatingSearchBar from './FloatingSearchBar';
import SuggestionChips, { Chip } from './SuggestionChips';

type MapMarker = {
  lat: number;
  lng: number;
  label: string;
  color?: string;
};

type ClientDashboardProps = {
  onMarkersChange?: React.Dispatch<React.SetStateAction<MapMarker[]>>;
  mapLocation?: { lat: number; lng: number } | null;
};

function Spinner() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: COLORS.text }}>Loading...</Text>
    </View>
  );
}

const DEFAULT_CHIPS: Chip[] = [
  { label: 'Cheap Fuel', emoji: '⛽️', query: 'fuel' },
  { label: 'Local Specials', emoji: '✨', query: 'specials' },
  { label: 'Top Rated Tradies', emoji: '⭐️', query: 'tradies' },
  { label: 'Quick Jobs', emoji: '⚡️', query: 'jobs' },
];

export default function ClientDashboard({ onMarkersChange }: ClientDashboardProps) {
  const auth = useAuth();
  const [signInVisible, setSignInVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [searchSummary, setSearchSummary] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);

  const getLocation = useCallback(async () => {
    return { latitude: -33.8688, longitude: 151.2093 };
  }, []);

  const getDisplayName = () => {
    if (!auth.user) return 'guest';
    switch (auth.userType) {
      case 'client':
        return (auth.user as api.ClientUser).first_name;
      case 'employee':
        return (auth.user as api.EmployeeUser).username;
      case 'business':
        return (auth.user as api.BusinessProfile).name;
      default:
        return 'guest';
    }
  };

  const handleChipSelect = useCallback(async (chip: Chip) => {
    if (!auth.user) {
      setSignInVisible(true);
      return;
    }
    setSearchResults(null);
    setSearchSummary('');
    setSearchError(null);
    setIsLoading(true);

    try {
      const location = await getLocation();
      if (!location) {
        setSearchError('Could not get your location.');
        onMarkersChange?.([]);
        setIsLoading(false);
        return;
      }

      if (chip.query === 'fuel') {
        const { prices, summary } = await api.getFuelPrices(location.latitude, location.longitude);
        setSearchResults(prices);
        setSearchSummary(summary ?? '');
        onMarkersChange?.(
          prices
            .filter((item) => typeof item.stationLat === 'number' && typeof item.stationLng === 'number')
            .slice(0, 8)
            .map((item) => ({
              lat: item.stationLat as number,
              lng: item.stationLng as number,
              label: `${item.stationName} · ${item.pricePerLitre.toFixed(1)}c/L`,
              color: '#57f287',
            }))
        );
      } else {
        setSearchError(`'${chip.label}' feature is not yet implemented.`);
        setSearchResults([]);
        onMarkersChange?.([]);
      }
    } catch (err) {
      console.error('Search failed', err);
      onMarkersChange?.([]);
      setSearchError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  }, [auth.user, getLocation]);

  const renderContent = () => {
    if (isLoading) return <Spinner />;
    if (searchError) return <Text style={styles.errorText}>{searchError}</Text>;
    if (searchResults) {
      return (
        <ScrollView>
          {searchSummary ? <Text style={styles.summaryCard}>{searchSummary}</Text> : null}
          {searchResults.map((item, index) => (
            <Pressable key={index} style={styles.resultCard}>
              <Text style={styles.resultTitle}>{item.name || 'Result'}</Text>
              <Text style={styles.resultDesc}>{item.address || 'Details...'}</Text>
            </Pressable>
          ))}
        </ScrollView>
      );
    }
    return <Text style={styles.placeholderText}>Welcome, {getDisplayName()}. Select a service.</Text>;
  };

  return (
    <View style={styles.container}>
      <FloatingSearchBar onSearch={(q) => console.log('Search:', q)} />
      <View style={{ position: 'absolute', bottom: 156, left: 0, right: 0, zIndex: 21 }}>
        <SuggestionChips chips={DEFAULT_CHIPS} onSelect={handleChipSelect} />
      </View>
      <View style={styles.contentArea}>{renderContent()}</View>
      <SignInModal visible={signInVisible} onClose={() => setSignInVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  contentArea: { flex: 1, paddingTop: 220 },
  errorText: { color: 'red', textAlign: 'center', marginTop: 20, fontFamily: FONTS.regular },
  placeholderText: { color: COLORS.text, textAlign: 'center', marginTop: 20, fontFamily: FONTS.regular },
  resultCard: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 16, marginHorizontal: 16, marginBottom: 12 },
  resultTitle: { color: COLORS.text, fontFamily: FONTS.bold, fontSize: 16 },
  resultDesc: { color: COLORS.text, fontFamily: FONTS.regular, marginTop: 4 },
  summaryCard: { backgroundColor: 'rgba(56,142,60,0.08)', borderRadius: 16, padding: 16, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(56,142,60,0.25)', color: COLORS.text, fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
});
