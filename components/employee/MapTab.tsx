import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, DARK_MAP_STYLE } from '../../constants/theme';
import * as api from '../../services/api';
import usePageVisible from '../../hooks/usePageVisible';
import * as Location from 'expo-location';

// Module-level tracking to prevent duplicate Google Maps script loads
let googleMapsLoadPromise: Promise<void> | null = null;

const STATUS_MARKER_COLORS: Record<string, string> = {
  pending: '#FF9800',
  assigned: '#2196F3',
  in_progress: '#012169',
};

export default function MapTab() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const pageVisible = usePageVisible();

  const findMe = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLocationError(null);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setLocationError('Location permissions are off. Enable in Settings.');
      return;
    }

    try {
      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;
      const pos = { lat: latitude, lng: longitude };
      
      if (mapInstanceRef.current) {
        mapInstanceRef.current.panTo(pos);
        mapInstanceRef.current.setZoom(15);
      }

      // Sync location with backend for better job matching
      await api.updateLocation(latitude, longitude);

    } catch (error) {
      setLocationError('Could not get your location. Please try again.');
      console.error('Error getting location', error);
    }
  }, [mapInstanceRef]);

  useEffect(() => {
    loadMap();
    fetchJobs();
  }, []);

  // Polling: pause when page is hidden, resume when visible
  useEffect(() => {
    if (!pageVisible) return;
    fetchJobs();
    const interval = setInterval(fetchJobs, 30000);
    return () => clearInterval(interval);
  }, [pageVisible]);

  // Clean up map instance on unmount
  useEffect(() => {
    return () => {
      markersRef.current.forEach(m => m.setMap(null));
      markersRef.current = [];
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapInstanceRef.current && jobs.length > 0) {
      updateMarkers();
    }
  }, [jobs]);

  const fetchJobs = async () => {
    try {
      const data = await api.getEmployeeJobs();
      setJobs(data.filter(j => j.address)); // Only show jobs with an address
    } catch (err) {
      setError('Could not fetch jobs.');
      console.error('Failed to fetch jobs', err);
    }
  };

  const loadMap = async () => {
    if (typeof window === 'undefined' || !mapRef.current) return;
    if (mapInstanceRef.current) return;

    try {
      await loadGoogleMapsScript();
      if (!mapRef.current) return; // Check again after await

      const google = window.google;
      const map = new google.maps.Map(mapRef.current, {
        center: { lat: -25.2744, lng: 133.7751 }, // Australia center
        zoom: 4,
        disableDefaultUI: true,
        styles: DARK_MAP_STYLE,
      });
      mapInstanceRef.current = map;
    } catch (err) {
      console.error('Failed to load Google Maps', err);
      setError('Failed to load map.');
    }
  };

  const updateMarkers = () => {
    if (!mapInstanceRef.current) return;

    const google = window.google;
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];

    jobs.forEach(job => {
      if (!job.address_lat || !job.address_lng) return;

      const marker = new google.maps.Marker({
        position: { lat: job.address_lat, lng: job.address_lng },
        map: mapInstanceRef.current,
        title: job.description,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: STATUS_MARKER_COLORS[job.status] || '#9E9E9E',
          fillOpacity: 1,
          strokeColor: '#FFF',
          strokeWeight: 2,
        },
      });
      markersRef.current.push(marker);
    });
  };

  return (
    <View style={styles.container}>
      <View ref={mapRef} style={styles.map} />
      {error && <Text style={styles.errorText}>{error}</Text>}
      
      <TouchableOpacity
        style={styles.findMeBtn}
        onPress={findMe}
        accessibilityLabel="Recentre map to my location"
        accessibilityRole="button"
      >
        <BlurView intensity={80} tint="dark" style={styles.blurContainer}>
          <Text style={styles.findMeText}>Locate me</Text>
        </BlurView>
      </TouchableOpacity>

      {locationError && (
        <View style={styles.locationErrorWrap}>
          <Text style={styles.locationErrorText}>{locationError}</Text>
        </View>
      )}
    </View>
  );
}

function loadGoogleMapsScript(): Promise<void> {
  if (googleMapsLoadPromise) {
    return googleMapsLoadPromise;
  }
  googleMapsLoadPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      return reject(new Error("Can't load Google Maps in non-browser env"));
    }
    if (window.google && window.google.maps) {
      return resolve();
    }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google Maps script failed to load.'));
    document.head.appendChild(script);
  });
  return googleMapsLoadPromise;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: 10,
  },
  findMeBtn: {
    position: 'absolute',
    bottom: 24,
    right: 18,
    width: 120,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden', // Required for BlurView border radius
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
      },
      default: {
        elevation: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
      },
    }),
  },
  blurContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  findMeText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  locationErrorWrap: {
    position: 'absolute',
    bottom: 76,
    right: 18,
    left: 18,
    backgroundColor: 'rgba(26,26,31,0.92)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  locationErrorText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.95)',
    textAlign: 'center',
  },
});
