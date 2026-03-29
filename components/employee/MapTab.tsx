import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Alert } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, DARK_MAP_STYLE } from '../../constants/theme';
import * as api from '../../services/api';
import usePageVisible from '../../hooks/usePageVisible';
import * as Location from 'expo-location';

// Module-level tracking to prevent duplicate Google Maps script loads
let googleMapsLoadPromise: Promise<void> | null = null;
declare const google: any;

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
  const [isLocating, setIsLocating] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const pageVisible = usePageVisible();

  const findMe = useCallback(async () => {
    if (isLocating) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLocationError(null);

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setLocationError('Location permissions are off. Enable in Settings.');
      return;
    }

    if (!privacyAccepted) {
      const confirmed = await new Promise((resolve) => {
        Alert.alert(
          'Location Privacy',
          'ASAP syncs your coordinates to our secure server to match you with jobs in your area. We do not share this data with third parties.',
          [{ text: 'Cancel', onPress: () => resolve(false), style: 'cancel' }, { text: 'I Agree', onPress: () => resolve(true) }]
        );
      });
      if (!confirmed) return;
      setPrivacyAccepted(true);
    }

    setIsLocating(true);
    try {
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = location.coords;

      // Persist location and consent
      try {
        await api.updateLocation({
          latitude,
          longitude,
          consentTimestamp: new Date().toISOString(),
          privacyPolicyVersion: 'APP-5-v1.0', // Audit-ready version code
        });
      } catch (apiError) {
        console.warn('Failed to sync location with server:', apiError);
        // Non-fatal, the map can still centre.
      }

      const lat = Math.max(-90, Math.min(90, latitude));
      const lng = Math.max(-180, Math.min(180, longitude));
      const pos = { lat, lng };
      
      if (mapInstanceRef.current) {
        mapInstanceRef.current.setCenter(pos);
        mapInstanceRef.current.setZoom(14);
      }
    } catch (err: any) {
      setLocationError(err.message || "Couldn't find your location.");
    } finally {
      setIsLocating(false);
    }
  }, [isLocating, privacyAccepted]);

  const initMap = async () => {
    if (!mapRef.current) return;
    try {
      if (!googleMapsLoadPromise) {
        googleMapsLoadPromise = new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=marker`;
          script.async = true;
          script.defer = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Google Maps script failed to load.'));
          document.head.appendChild(script);
        });
      }
      await googleMapsLoadPromise;

      const map = new google.maps.Map(mapRef.current, {
        center: { lat: -33.8688, lng: 151.2093 }, // Sydney
        zoom: 12,
        disableDefaultUI: true,
        styles: DARK_MAP_STYLE,
        gestureHandling: 'greedy',
      });
      mapInstanceRef.current = map;
    } catch (e: any) {
      setError(e.message || 'Map failed to load.');
    }
  };
  
  const fetchJobs = useCallback(async () => {
    try {
      const fetchedJobs = await api.getEmployeeJobs();
      setJobs(fetchedJobs);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Could not load jobs.');
    }
  }, []);

  useEffect(() => {
    if (pageVisible) {
      initMap();
      fetchJobs();
    }
  }, [pageVisible, fetchJobs]);

  useEffect(() => {
    if (!mapInstanceRef.current || !jobs.length) return;

    // Clear old markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    jobs.forEach(job => {
      if (job.latitude && job.longitude) {
        const marker = new google.maps.Marker({
          position: { lat: job.latitude, lng: job.longitude },
          map: mapInstanceRef.current,
          title: job.description,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: STATUS_MARKER_COLORS[job.status] || '#757575',
            fillOpacity: 0.9,
            strokeColor: '#fff',
            strokeWeight: 1.5,
          },
        });
        markersRef.current.push(marker);
      }
    });
  }, [jobs, mapInstanceRef.current]);

  return (
    <View style={styles.container}>
      <View ref={mapRef} style={styles.map} />
      {error && (
        <BlurView intensity={80} tint="dark" style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
        </BlurView>
      )}
      <TouchableOpacity onPress={findMe} style={styles.findMeButton}>
        {isLocating
          ? <Text style={styles.findMeIcon}>•••</Text>
          : <Text style={styles.findMeIcon}>📍</Text>
        }
      </TouchableOpacity>
      {locationError && (
        <BlurView intensity={80} tint="dark" style={styles.locationErrorWrap}>
          <Text style={styles.locationErrorText}>{locationError}</Text>
        </BlurView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#212121' },
  map: { ...StyleSheet.absoluteFillObject },
  errorWrap: {
    position: 'absolute',
    top: 50,
    left: 18,
    right: 18,
    backgroundColor: 'rgba(255,50,50,0.85)',
    borderRadius: 12,
    padding: 14,
  },
  errorText: { fontFamily: FONTS.bold, fontSize: 14, color: '#fff', textAlign: 'center' },
  findMeButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#34343d',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  findMeIcon: {
    fontSize: 24,
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  privacyNoticeText: {
    position: 'absolute',
    bottom: 80, // Adjusted to be above the button
    left: 24,
    right: 24,
    textAlign: 'center',
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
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
