import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Alert, ActivityIndicator, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS, DARK_MAP_STYLE } from '../../constants/theme';
import * as api from '../../services/api';
import usePageVisible from '../../hooks/usePageVisible';
import * as Location from 'expo-location';

let Haptics: { impactAsync: (style: unknown) => Promise<unknown>; ImpactFeedbackStyle: { Medium: unknown } } | null = null;
try { Haptics = require('expo-haptics'); } catch {}

let googleMapsLoadPromise: Promise<void> | null = null;
declare const google: any;

const STATUS_MARKER_COLORS: Record<string, string> = {
  pending: '#FF9800',
  assigned: '#2196F3',
  in_progress: '#00BCD4',
  paused: '#9E9E9E',
  completed: '#4CAF50',
  cancelled: '#F44336',
};

const DEFAULT_CENTER = { lat: -33.8688, lng: 151.2093 }; // Sydney

function isValidCoord(lat?: number | null, lng?: number | null): lat is number {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
}

export default function MapTab() {
  const insets = useSafeAreaInsets();
  const pageVisible = usePageVisible();

  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const [jobs, setJobs] = useState<api.Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);

  const jobsWithCoords = useMemo(
    () => jobs.filter((job) => isValidCoord(job.latitude, job.longitude)),
    [jobs]
  );

  const clearMarkers = useCallback(() => {
    markersRef.current.forEach((marker) => marker?.setMap?.(null));
    markersRef.current = [];
  }, []);

  const fitMapToMarkers = useCallback((gMap: any, gMaps: any, points: Array<{ lat: number; lng: number }>) => {
    if (!points.length) {
      gMap.setCenter(DEFAULT_CENTER);
      gMap.setZoom(11);
      return;
    }
    if (points.length === 1) {
      gMap.setCenter(points[0]);
      gMap.setZoom(14);
      return;
    }

    const bounds = new gMaps.LatLngBounds();
    points.forEach((p) => bounds.extend(p));
    gMap.fitBounds(bounds, 80);
  }, []);

  const renderMarkers = useCallback(() => {
    const gMap = mapInstanceRef.current;
    if (!gMap || typeof google === 'undefined' || !google.maps) return;

    clearMarkers();

    const points: Array<{ lat: number; lng: number }> = [];

    jobsWithCoords.forEach((job) => {
      const lat = job.latitude as number;
      const lng = job.longitude as number;
      points.push({ lat, lng });

      const marker = new google.maps.Marker({
        map: gMap,
        position: { lat, lng },
        title: job.description || 'Job',
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: STATUS_MARKER_COLORS[job.status] || '#6B9EFF',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
        },
      });

      const info = new google.maps.InfoWindow({
        content: `<div style="max-width:220px;color:#111;font-family:Arial,sans-serif;"><strong>${(job.description || 'Job').slice(0, 80)}</strong><br/><span>Status: ${job.status}</span></div>`,
      });

      marker.addListener('click', () => info.open({ map: gMap, anchor: marker }));
      markersRef.current.push(marker);
    });

    fitMapToMarkers(gMap, google.maps, points);
  }, [clearMarkers, fitMapToMarkers, jobsWithCoords]);

  const initGoogleMap = useCallback(() => {
    if (Platform.OS !== 'web') return;
    if (!mapRef.current || !google?.maps || mapInstanceRef.current) return;

    const map = new google.maps.Map(mapRef.current, {
      center: DEFAULT_CENTER,
      zoom: 11,
      styles: DARK_MAP_STYLE as any,
      disableDefaultUI: true,
      zoomControl: true,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      clickableIcons: false,
      gestureHandling: 'greedy',
      backgroundColor: '#010d26',
    });

    mapInstanceRef.current = map;
    setIsMapReady(true);
  }, []);

  const loadGoogleMaps = useCallback(async () => {
    if (Platform.OS !== 'web') return;
    if (google?.maps) {
      initGoogleMap();
      return;
    }

    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '';
    if (!apiKey) {
      setError('Google Maps key is missing. Set EXPO_PUBLIC_GOOGLE_MAPS_KEY.');
      return;
    }

    if (!googleMapsLoadPromise) {
      googleMapsLoadPromise = new Promise<void>((resolve, reject) => {
        const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]') as HTMLScriptElement | null;
        if (existing) {
          existing.addEventListener('load', () => resolve(), { once: true });
          existing.addEventListener('error', () => reject(new Error('Google Maps failed to load')), { once: true });
          return;
        }

        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Google Maps failed to load'));
        document.head.appendChild(script);
      });
    }

    try {
      await googleMapsLoadPromise;
      initGoogleMap();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Map failed to load');
    }
  }, [initGoogleMap]);

  const loadJobs = useCallback(async () => {
    try {
      setError(null);
      const [available, mine] = await Promise.all([api.getAvailableJobs(), api.getMyJobs()]);
      const combined = [...available.jobs, ...mine.jobs];
      const deduped = Array.from(new Map(combined.map((j) => [j.id, j])).values());
      setJobs(deduped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load jobs');
    }
  }, []);

  const findMe = useCallback(async () => {
    if (isLocating) return;
    Haptics?.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setLocationError(null);

    const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setLocationError('Location permissions are required to find nearby jobs.');
      if (Platform.OS === 'ios' && !canAskAgain) {
        Alert.alert(
          'Permissions Required',
          'We need your location to show nearby jobs. Please enable this in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
      }
      return;
    }

    if (!privacyAccepted) {
      const confirmed = await new Promise<boolean>((resolve) => {
        Alert.alert(
          'Location Privacy (APP 5)',
          'By locating yourself, you agree to share your position with ASAP to match you with nearby jobs. Data is handled per our Privacy Policy.',
          [
            { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
            { text: 'I Agree', onPress: () => resolve(true) },
          ]
        );
      });

      if (!confirmed) return;
      setPrivacyAccepted(true);
    }

    setIsLocating(true);
    try {
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = location.coords;

      await api.updateLocation({
        latitude,
        longitude,
        consentGiven: true,
        privacyPolicyVersion: '1.0',
      });

      const gMap = mapInstanceRef.current;
      if (gMap && google?.maps) {
        gMap.panTo({ lat: latitude, lng: longitude });
        gMap.setZoom(14);
        const meMarker = new google.maps.Marker({
          map: gMap,
          position: { lat: latitude, lng: longitude },
          title: 'You are here',
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: '#00E5FF',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 3,
          },
        });
        markersRef.current.push(meMarker);
      }
    } catch (err) {
      console.error('Failed to get location:', err);
      setLocationError('Could not determine your location.');
    } finally {
      setIsLocating(false);
    }
  }, [isLocating, privacyAccepted]);

  useEffect(() => {
    if (!pageVisible) return;
    loadJobs();
  }, [pageVisible, loadJobs]);

  useEffect(() => {
    if (!pageVisible || Platform.OS !== 'web') return;
    loadGoogleMaps();
  }, [pageVisible, loadGoogleMaps]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !isMapReady) return;
    renderMarkers();
  }, [isMapReady, renderMarkers]);

  useEffect(() => {
    return () => {
      clearMarkers();
      mapInstanceRef.current = null;
    };
  }, [clearMarkers]);

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <div ref={mapRef} style={styles.webMap as any} className="employee-map-dark" />
      ) : (
        <View style={styles.nativeFallback}>
          <Text style={styles.nativeFallbackTitle}>Google Dark Map</Text>
          <Text style={styles.nativeFallbackText}>
            The employee map uses Google dark mode on web. Mobile fallback is active in this build.
          </Text>
        </View>
      )}

      {!isMapReady && Platform.OS === 'web' && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator color="#fff" size="small" />
          <Text style={styles.loadingText}>Loading Google dark map...</Text>
        </View>
      )}

      {error && <Text style={[styles.noticeText, { bottom: 124, color: '#FF8A80' }]}>{error}</Text>}
      {locationError && <Text style={[styles.noticeText, { bottom: 96, color: '#FFD180' }]}>{locationError}</Text>}
      {!privacyAccepted && (
        <Text style={[styles.noticeText, { bottom: 70 }]}>We require your location to show nearby jobs.</Text>
      )}

      <TouchableOpacity
        style={[styles.findMeButton, { bottom: Math.max(24, insets.bottom + 8) }]}
        onPress={findMe}
        disabled={isLocating}
        accessibilityRole="button"
        accessibilityLabel="Recentre map to my location"
      >
        {isLocating && <ActivityIndicator color="#fff" size="small" style={{ marginRight: 8 }} />}
        <Text style={styles.findMeButtonText}>{isLocating ? 'Locating...' : 'Locate me'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#010d26',
  },
  webMap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#010d26',
  },
  nativeFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#010d26',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  nativeFallbackTitle: {
    fontFamily: FONTS.bold,
    color: '#E3F2FD',
    fontSize: 20,
    marginBottom: 8,
  },
  nativeFallbackText: {
    fontFamily: FONTS.regular,
    color: 'rgba(227,242,253,0.8)',
    fontSize: 14,
    textAlign: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  loadingText: {
    fontFamily: FONTS.regular,
    color: '#fff',
    fontSize: 13,
  },
  findMeButton: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(1, 22, 61, 0.92)',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(107, 158, 255, 0.55)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  findMeButtonText: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    color: '#fff',
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  noticeText: {
    position: 'absolute',
    left: 24,
    right: 24,
    textAlign: 'center',
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.86)',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
