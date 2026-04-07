// Shared constants and helpers used across multiple components
// Added a comment for smoke test

export const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';

// Detect Apple device (iOS, iPad, Mac) for MapKit JS
export const isAppleDevice = typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

// Detect mobile browser (iOS or Android)
export const isMobileDevice = typeof navigator !== 'undefined' &&
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

// Re-export API_BASE from the canonical source to avoid duplication
export { API_BASE } from '../services/api';

// ─── Cached IP geolocation (prevents duplicate ipapi.co calls) ───
let ipGeoCache: { lat: number; lng: number } | null = null;
let ipGeoPromise: Promise<{ lat: number; lng: number } | null> | null = null;
export function getIpGeolocation(): Promise<{ lat: number; lng: number } | null> {
  if (ipGeoCache) return Promise.resolve(ipGeoCache);
  if (ipGeoPromise) return ipGeoPromise;
  ipGeoPromise = fetch('https://ipapi.co/json/')
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data?.latitude && data?.longitude) {
        ipGeoCache = { lat: data.latitude, lng: data.longitude };
        return ipGeoCache;
      }
      return null;
    })
    .catch(() => null);
  return ipGeoPromise;
}
