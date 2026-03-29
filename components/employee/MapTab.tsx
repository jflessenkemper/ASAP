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
      setJobs(data.filter(j => !['completed', 'cancelled'].includes(j.status)));
    } catch (err: any) {
      setError(err.message || 'Couldn’t load jobs');
    }
  };

  const loadMap = () => {
    if (typeof window === 'undefined') return;

    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      console.error('Google Maps API key is missing');
      setError('Maps is unavailable right now');
      return;
    }

    if (!googleMapsLoadPromise) {
      googleMapsLoadPromise = new Promise(resolve => {
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry,marker`;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        document.head.appendChild(script);
      });
    }

    googleMapsLoadPromise.then(() => {
      if (!mapRef.current || mapInstanceRef.current) return;

      const map = new google.maps.Map(mapRef.current, {
        center: { lat: -25.2744, lng: 133.7751 }, // Australia center
        zoom: 4,
        styles: DARK_MAP_STYLE,
        disableDefaultUI: true,
      });
      mapInstanceRef.current = map;
      updateMarkers();
    });
  };

  const updateMarkers = () => {
    if (!mapInstanceRef.current || !window.google) return;

    const map = mapInstanceRef.current;
    const existingJobIds = markersRef.current.map(m => m.get('jobId'));
    const newJobIds = jobs.map(j => j.id);

    // Remove markers for jobs that are no longer present
    markersRef.current = markersRef.current.filter(marker => {
      if (!newJobIds.includes(marker.get('jobId'))) {
        marker.setMap(null);
        return false;
      }
      return true;
    });

    // Add/update markers for new jobs
    jobs.forEach(job => {
      if (existingJobIds.includes(job.id)) return; // Already have a marker

      const pos = { lat: job.latitude, lng: job.longitude };

      const marker = new google.maps.Marker({
        position: pos,
        map: map,
        title: job.description,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: STATUS_MARKER_COLORS[job.status] || '#777',
          fillOpacity: 0.9,
          strokeColor: '#fff',
          strokeWeight: 2,
        },
      });

      marker.set('jobId', job.id);
      markersRef.current.push(marker);
    });
  };

  return (
    <>
      <View style={styles.container} ref={mapRef} />
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      {locationError && (
        <View style={styles.locationErrorWrap}>
          <Text style={styles.locationErrorText}>{locationError}</Text>
        </View>
      )}
      <Pressable
        style={({ pressed }) => [styles.findMeBtn, pressed && styles.findMeBtnPressed]}
        onPress={findMe}
        accessibilityLabel="Recentre map to my location"
      >
        <Text style={styles.findMeText}>Locate me</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  errorContainer: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    backgroundColor: 'red',
    padding: 10,
    borderRadius: 5,
  },
  errorText: {
    color: 'white',
    textAlign: 'center',
  },
  findMeBtn: {
    position: 'absolute',
    bottom: 24,
    right: 18,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 6px rgba(0,0,0,0.1), 0 1px 3px rgba(0,0,0,0.08)',
        backdropFilter: 'blur(10px)',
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
  findMeBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.35)',
    transform: [{ scale: 0.98 }],
  },
  findMeText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#FFF',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  locationErrorWrap: {
    position: 'absolute',
    bottom: 76,
    right: 18,
    backgroundColor: 'rgba(26,26,31,0.88)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  locationErrorText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: 'rgba(255,255,255,0.9)',
  },
});
