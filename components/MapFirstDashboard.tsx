import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import Screen2Map from './Screen2Map';
import { GlassmorphicPanel, GlassmorphicTabBar } from './glassmorphic';
import FloatingSearchBar from './FloatingSearchBar';
import SignInModal from './SignInModal';
import ProfileIcon from './ProfileIcon';
import * as api from '../services/api';

const TABS = [
  { key: 'explore', label: 'Explore', icon: '🗺️' },
  { key: 'services', label: 'Services', icon: '🛠️' },
  { key: 'fuel', label: 'Fuel', icon: '⛽' },
  { key: 'business', label: 'Business', icon: '🏢' },
];

export default function MapFirstDashboard() {
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState('explore');
  const [showPanel, setShowPanel] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [mapType, setMapType] = useState<'google' | 'apple'>('google');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Fake service providers for demo
  const [providers] = useState([
    { id: '1', name: 'Quick Clean Pro', type: 'Cleaning', lat: -33.8688, lng: 151.2093, rating: 4.8 },
    { id: '2', name: 'HandyFix Solutions', type: 'Handyman', lat: -33.8650, lng: 151.2094, rating: 4.9 },
    { id: '3', name: 'Green Thumb Gardens', type: 'Gardening', lat: -33.8720, lng: 151.2050, rating: 4.7 },
  ]);

  const handleMarkerPress = (provider: any) => {
    setSelectedService(provider);
    setShowPanel(true);
    setActiveTab('services');
  };

  const handleTabPress = (key: string) => {
    setActiveTab(key);
    if (key === 'explore') {
      setShowPanel(false);
    } else {
      setShowPanel(true);
    }
  };

  const handleBookService = () => {
    if (!user) {
      setShowSignIn(true);
    } else {
      // Navigate to booking flow
      console.log('Booking service:', selectedService);
    }
  };

  return (
    <View style={styles.container}>
      {/* Full-screen map as base layer */}
      <View style={StyleSheet.absoluteFillObject}>
        <Screen2Map 
          mapType={mapType}
          markers={providers.map(p => ({
            id: p.id,
            coordinate: { latitude: p.lat, longitude: p.lng },
            title: p.name,
            description: p.type,
            onPress: () => handleMarkerPress(p),
          }))}
        />
      </View>

      {/* Top bar with search and profile */}
      <GlassmorphicPanel position="top" fullWidth visible>
        <View style={styles.topBar}>
          <View style={styles.searchContainer}>
            <FloatingSearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSearch={(query) => console.log('Search:', query)}
              placeholder="Search services or locations..."
            />
          </View>
          <ProfileIcon 
            user={user} 
            onPress={() => user ? console.log('Profile') : setShowSignIn(true)}
          />
        </View>
      </GlassmorphicPanel>

      {/* Bottom tab bar */}
      <View style={styles.bottomContainer}>
        <GlassmorphicTabBar
          tabs={TABS}
          activeTab={activeTab}
          onTabPress={handleTabPress}
        />
      </View>

      {/* Content panel that slides up */}
      <GlassmorphicPanel 
        position="bottom" 
        fullWidth 
        visible={showPanel}
        style={styles.contentPanel}
      >
        {activeTab === 'services' && selectedService && (
          <View>
            <Text style={styles.panelTitle}>{selectedService.name}</Text>
            <Text style={styles.panelSubtitle}>{selectedService.type}</Text>
            <View style={styles.ratingContainer}>
              <Text style={styles.rating}>⭐ {selectedService.rating}</Text>
            </View>
            <Pressable 
              style={styles.bookButton}
              onPress={handleBookService}
            >
              <Text style={styles.bookButtonText}>Book Service</Text>
            </Pressable>
          </View>
        )}
        
        {activeTab === 'fuel' && (
          <View>
            <Text style={styles.panelTitle}>Fuel Prices Near You</Text>
            <Text style={styles.panelSubtitle}>Find the cheapest fuel in your area</Text>
            {/* Fuel content here */}
          </View>
        )}
        
        {activeTab === 'business' && (
          <View>
            <Text style={styles.panelTitle}>Business Directory</Text>
            <Text style={styles.panelSubtitle}>Discover local service providers</Text>
            {/* Business content here */}
          </View>
        )}
      </GlassmorphicPanel>

      {/* Auth modal */}
      {showSignIn && (
        <SignInModal 
          onClose={() => setShowSignIn(false)}
          onSuccess={() => {
            setShowSignIn(false);
            // Continue with intended action
            if (selectedService) {
              handleBookService();
            }
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  searchContainer: {
    flex: 1,
  },
  bottomContainer: {
    position: 'absolute',
    bottom: SPACING.xl,
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 10,
  },
  contentPanel: {
    maxHeight: '50%',
  },
  panelTitle: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  panelSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    color: COLORS.text,
    opacity: 0.7,
    marginBottom: SPACING.lg,
  },
  ratingContainer: {
    flexDirection: 'row',
    marginBottom: SPACING.lg,
  },
  rating: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: COLORS.accent,
  },
  bookButton: {
    backgroundColor: COLORS.accent,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.xl,
    borderRadius: 12,
    alignItems: 'center',
  },
  bookButtonText: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: COLORS.text,
  },
});