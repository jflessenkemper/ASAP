import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import * as Location from 'expo-location';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import SignInModal from './SignInModal';
import FloatingSearchBar from './FloatingSearchBar';
import SuggestionChips, { Chip } from './SuggestionChips';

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

interface ClientDashboardProps {
  onMarkersChange?: (markers: any[]) => void;
  mapLocation?: { lat: number; lng: number } | null;
}

export default function ClientDashboard({ onMarkersChange, mapLocation }: ClientDashboardProps) {
  const auth = useAuth();
  const [signInVisible, setSignInVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [searchSummary, setSearchSummary] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Permission to access location was denied. Please enable it in your settings to find local services.');
        // Default to Sydney for users who deny, but show error
        setLocation({ coords: { latitude: -33.8688, longitude: 151.2093, accuracy: null, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: 0 });
        return;
      }

      try {
        let location = await Location.getCurrentPositionAsync({});
        setLocation(location);
        setLocationError(null);
      } catch (error) {
          setLocationError('Could not determine your location. Please ensure GPS is enabled.');
          // Default to Sydney on error, but show error
          setLocation({ coords: { latitude: -33.8688, longitude: 151.2093, accuracy: null, altitude: null, altitudeAccuracy: null, heading: null, speed: null }, timestamp: 0 });
      }
    })();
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
  }

  const handleChipSelect = useCallback(async (chip: Chip) => {
    if (!auth.user) {
      setSignInVisible(true);
      return;
    }
    setSearchResults(null);
    setSearchSummary('');
    setSearchError(null);
    setIsLoading(true);

    if (!location) {
        setSearchError(locationError || 'Detecting your location... please wait a moment and try again.');
        setIsLoading(false);
        return;
    }

    try {
      if (chip.query === 'fuel') {
        const { prices, summary } = await api.getFuelPrices(location.coords.latitude, location.coords.longitude);
        setSearchResults(prices);
        setSearchSummary(summary ?? '');
      } else {
        setSearchError(`'${chip.label}' feature is not yet implemented.`);
        setSearchResults([]);
      }
    } catch (err) {
      console.error('Search failed:', err);
      const message = err instanceof Error ? err.message : 'An unknown error occurred.';
      setSearchError(`Search failed: ${message}`);
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  }, [auth.user, location, locationError]);

  const handleSearch = (query: string) => {
    // Implement general search logic here
    console.log('Search for:', query);
    setSearchError(`Search for "${query}" is not yet implemented.`);
    setSearchResults([]);
    setSearchSummary('');
  };

  const renderContent = () => {
    if (isLoading) {
      return <Spinner />;
    }
    const errorToShow = searchError || locationError;
    if (errorToShow && !searchResults) { // Only show location error if there are no results to see
      return <Text style={styles.errorText}>{errorToShow}</Text>;
    }
    if (searchResults) {
      return (
        <ScrollView>
          {searchSummary && <Text style={styles.summaryCard}>{searchSummary.replace('Sydney', 'your area')}</Text>}
          {searchResults.map((item, index) => (
            <View key={index} style={styles.resultCard}>
              <Text style={styles.resultTitle}>{item.name} - ${item.price}</Text>
              <Text style={styles.resultDesc}>{item.address}</Text>
            </View>
          ))}
        </ScrollView>
      );
    }
    return <Text style={styles.placeholderText}>What are you looking for, {getDisplayName()}?</Text>;
  };

  return (
    <View style={styles.container}>
      <FloatingSearchBar onSearch={handleSearch} />
      <SuggestionChips onSelect={handleChipSelect} />
      <View style={styles.contentArea}>
        {renderContent()}
      </View>
      <SignInModal visible={signInVisible} onClose={() => setSignInVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  contentArea: { flex: 1, paddingTop: 220 },
  errorText: { color: 'red', textAlign: 'center', marginTop: 20, fontFamily: FONTS.regular, marginHorizontal: 16 },
  placeholderText: { color: COLORS.text, textAlign: 'center', marginTop: 20, fontFamily: FONTS.regular },
  resultCard: { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 16, marginHorizontal: 16, marginBottom: 12 },
  resultTitle: { color: COLORS.text, fontFamily: FONTS.bold, fontSize: 16 },
  resultDesc: { color: COLORS.text, fontFamily: FONTS.regular, marginTop: 4 },
  summaryCard: { backgroundColor: 'rgba(56,142,60,0.08)', borderRadius: 16, padding: 16, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(56,142,60,0.25)', color: COLORS.text, fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
});
