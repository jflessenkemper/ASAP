import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as api from '../services/api';

const INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

function getWebLocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation not supported'));
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      reject,
      { timeout: 10000, enableHighAccuracy: false }
    );
  });
}

async function sendLocation() {
  try {
    if (Platform.OS === 'web') {
      const { latitude, longitude } = await getWebLocation();
      await api.updateLocation(latitude, longitude);
    } else {
      // Native: use expo-location
      const Location = require('expo-location');
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await api.updateLocation(loc.coords.latitude, loc.coords.longitude);
    }
  } catch {}
}

export function useLocationTracking(enabled: boolean = true) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    // Send immediately
    sendLocation();

    // Then every 10 minutes
    intervalRef.current = setInterval(sendLocation, INTERVAL_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [enabled]);
}
