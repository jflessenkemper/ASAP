import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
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

  const findMe = async () => {
    setLocationError(null);
    let { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setLocationError('Location off');
      return;
    }

    try {
      let location = await Location.getCurrentPositionAsync({});
      const pos = {
        lat: location.coords.latitude,
        lng: location.coords.longitude,
      };
      mapInstanceRef.current?.panTo(pos);
      mapInstanceRef.current?.setZoom(15);
    } catch (error) {
      setLocationError('Location off');
      console.error('Error getting location', error);
    }
  };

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
      setError(err.message || 'Couldn\u2019t load jobs');
    }
  };

  const loadMap = () => {
    if (typeof window === 'undefined') return;

    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '';
    if (!apiKey) {
      setError('Google Maps API key is not configured');
      return;
    }

    // Check if already loaded
    if ((window as any).google?.maps) {
      initMap();
      return;
    }

    // Use module-level promise to prevent duplicate script loads
    if (!googleMapsLoadPromise) {
      googleMapsLoadPromise = new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Couldn\u2019t load Google Maps'));
        document.head.appendChild(script);
      });
    }

    googleMapsLoadPromise
      .then(() => initMap())
      .catch(() => setError('Couldn\u2019t load Google Maps'));
  };

  const initMap = () => {
    if (!mapRef.current || !(window as any).google) return;

    const google = (window as any).google;

    // Try to get user location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          createMap(google, pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          // Default to Sydney, Australia
          createMap(google, -33.8688, 151.2093);
        }
      );
    } else {
      createMap(google, -33.8688, 151.2093);
    }
  };

  const createMap = (google: any, lat: number, lng: number) => {
    if (!mapRef.current) return;

    mapInstanceRef.current = new google.maps.Map(mapRef.current, {
      center: { lat, lng },
      zoom: 12,
      styles: DARK_MAP_STYLE,
      disableDefaultUI: true,
      zoomControl: true,
    });

    updateMarkers();
  };

  const updateMarkers = () => {
    const google = (window as any).google;
    if (!google || !mapInstanceRef.current) return;

    // Clear old markers
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];

    jobs.forEach(job => {
      const lat = parseFloat(job.client_latitude as any);
      const lng = parseFloat(job.client_longitude as any);
      if (!lat || !lng) return;

      const position = { lat, lng };
      const color = STATUS_MARKER_COLORS[job.status] || '#666';

      const marker = new google.maps.Marker({
        position,
        map: mapInstanceRef.current,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: color,
          fillOpacity: 1,
          strokeColor: '#fff',
          strokeWeight: 2,
          scale: 10,
        },
        title: job.description?.slice(0, 50),
      });

      const distanceText = job.distance_km ? `${job.distance_km} km away` : '';
      const fuelText = job.fuel_cost ? `⛽ $${Number(job.fuel_cost).toFixed(2)}` : '';
      const diffText = job.difficulty_rating ? `Difficulty: ${job.difficulty_rating}/10` : '';
      const destParam = `${lat},${lng}`;

      // Escape HTML to prevent XSS
      const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const safeName = esc(job.client_name || 'Client');
      const safeDesc = esc((job.description || '').slice(0, 80));

      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div style="font-family: sans-serif; min-width: 200px;">
            <strong>${safeName}</strong><br/>
            <span style="color: #666;">${safeDesc}</span><br/>
            ${distanceText ? `<small>${distanceText}</small><br/>` : ''}
            ${diffText ? `<small>${diffText}</small><br/>` : ''}
            ${fuelText ? `<small>${fuelText}</small><br/>` : ''}
            <a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destParam)}"
               target="_blank" rel="noopener noreferrer"
               style="color: #012169; text-decoration: none; font-weight: bold;">
              Navigate →
            </a>
          </div>
        `,
      });

      marker.addListener('click', () => {
        infoWindow.open(mapInstanceRef.current, marker);
      });

      markersRef.current.push(marker);
    });
  };

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <div
        ref={mapRef}
        role="application"
        aria-label="Job locations map"
        style={{ width: '100%', height: '100%' }}
      />
      {jobs.length > 0 && (
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#FF9800' }]} aria-hidden accessibilityElementsHidden />
            <Text style={styles.legendText}>Pending</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#2196F3' }]} aria-hidden accessibilityElementsHidden />
            <Text style={styles.legendText}>Assigned</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#012169' }]} aria-hidden accessibilityElementsHidden />
            <Text style={styles.legendText}>In Progress</Text>
          </View>
        </View>
      )}
      <Pressable
        onPress={findMe}
        style={({ pressed }) => [styles.findMeBtn, pressed && styles.findMeBtnPressed]}
        accessibilityRole="button"
        accessibilityLabel="Find my location"
      >
        <Text style={styles.findMeText}>Find me</Text>
      </Pressable>
      {!!locationError && (
        <View style={styles.locationErrorWrap}>
          <Text style={styles.locationErrorText}>{locationError}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative', backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontFamily: FONTS.regular, color: '#EF5350', fontSize: 16 },
  legend: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    flexDirection: 'row',
    backgroundColor: 'rgba(33,33,33,0.9)',
    borderRadius: 8,
    padding: 8,
    gap: 12,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontFamily: FONTS.regular, fontSize: 11, color: 'rgba(255,255,255,0.7)' },
  findMeBtn: {
    position: 'absolute',
    bottom: 100,
    right: 24,
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      web: {
        // @ts-ignore - web-only style keys for glass effect
        backdropFilter: 'blur(12px)',
        boxShadow:
          '0 10px 24px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -2px 0 rgba(0,0,0,0.3)',
      },
      default: {
        elevation: 7,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.36,
        shadowRadius: 6,
      },
    }),
  },
  findMeBtnPressed: {
    transform: [{ translateY: 3 }, { scale: 0.97 }],
  },
  findMeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: '#FFF',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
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
