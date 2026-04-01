import React, { useState, useRef, useEffect } from 'react';
import { Animated } from 'react-native';
import { COLORS, FONTS, DARK_MAP_STYLE } from '../constants/theme';

const FALLBACK_ASAP_GOOGLE_MAP_ID = '3fe46109bcc2ed9619385395';
const ASAP_GOOGLE_MAP_ID = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_ID || FALLBACK_ASAP_GOOGLE_MAP_ID).trim();

export default function PitchMap({ opacity, lat, lng }: { opacity: Animated.Value; lat: number; lng: number }) {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Inject CSS to hide Google Maps branding / controls
    const styleId = 'pitch-map-hide-ui';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = [
        '.pitch-map .gm-style-cc { display:none!important }',
        '.pitch-map .gmnoprint { display:none!important }',
        '.pitch-map a[href*="maps.google.com"] { display:none!important }',
        '.pitch-map a[title="Open this area in Google Maps (opens a new window)"] { display:none!important }',
        '.pitch-map .gm-style > div > a { display:none!important }',
      ].join('\n');
      document.head.appendChild(style);
    }

    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '';
    if (!apiKey) return;

    const initMap = () => {
      const google = (window as any).google;
      if (!google?.maps || !mapDivRef.current) return;
      createMap(google, lat, lng);
    };

    // Load Google Maps JS API if not already loaded
    if ((window as any).google?.maps) {
      initMap();
    } else {
      // Check if script is already being loaded by another component
      const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
      if (existing) {
        existing.addEventListener('load', initMap);
        // If it already loaded, try init directly
        if ((window as any).google?.maps) initMap();
      } else {
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
        script.async = true;
        script.onload = initMap;
        document.head.appendChild(script);
      }
    }
    return () => {
      // Clean up map instance to stop background timers
      markersRef.current.forEach(m => m.setMap(null));
      markersRef.current = [];
      mapRef.current = null;
    };
  }, []);

  const createMap = (google: any, lat: number, lng: number) => {
    if (!mapDivRef.current || mapRef.current) return;

    const mapOptions: any = {
      center: { lat, lng },
      zoom: 15,
      disableDefaultUI: true,
      zoomControl: false,
      gestureHandling: 'none',
      backgroundColor: '#0b1220',
    };

    if (ASAP_GOOGLE_MAP_ID) {
      mapOptions.mapId = ASAP_GOOGLE_MAP_ID;
      mapOptions.colorScheme = google.maps.ColorScheme?.DARK || 'DARK';
      mapOptions.renderingType = google.maps.RenderingType?.VECTOR;
    } else {
      mapOptions.styles = DARK_MAP_STYLE;
    }

    const map = new google.maps.Map(mapDivRef.current, mapOptions);
    mapRef.current = map;

    // User location marker (blue dot)
    new google.maps.Marker({
      position: { lat, lng },
      map,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        fillColor: '#4285F4',
        fillOpacity: 1,
        strokeColor: '#FFFFFF',
        strokeWeight: 2,
        scale: 7,
      },
      title: 'You',
      zIndex: 100,
    });

    // Search for nearby businesses using Places API
    if (google.maps.places) {
      const service = new google.maps.places.PlacesService(map);
      const request = {
        location: { lat, lng },
        radius: 25000, // 25km
        type: 'establishment',
      };

      service.nearbySearch(request, (results: any[], status: string) => {
        if (status !== google.maps.places.PlacesServiceStatus.OK || !results) return;

        // Clear old markers
        markersRef.current.forEach(m => m.setMap(null));
        markersRef.current = [];

        // Show up to 20 businesses
        const places = results.slice(0, 20);
        places.forEach((place: any) => {
          if (!place.geometry?.location) return;

          const pos = {
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng(),
          };

          // Dark-mode styled marker
          const marker = new google.maps.Marker({
            position: pos,
            map,
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              fillColor: '#4CAF50',
              fillOpacity: 0.9,
              strokeColor: '#2E7D32',
              strokeWeight: 1.5,
              scale: 6,
            },
          });

          // Dark label overlay
          const label = new google.maps.InfoWindow({
            content: `<div style="background:#1a1a1a;color:#e0e0e0;padding:4px 8px;border-radius:6px;font-family:sans-serif;font-size:11px;white-space:nowrap;border:1px solid #333;">${
              place.name ? place.name.replace(/</g, '&lt;') : 'Business'
            }${place.rating ? ` <span style="color:#FFD600">★${place.rating}</span>` : ''}</div>`,
            disableAutoPan: true,
          });

          // Show label on hover
          marker.addListener('mouseover', () => label.open(map, marker));
          marker.addListener('mouseout', () => label.close());

          markersRef.current.push(marker);
        });

        setReady(true);
      });
    } else {
      setReady(true);
    }
  };

  return (
    <Animated.View style={{
      opacity,
      alignItems: 'center',
      marginTop: 20,
    }}>
      <div className="pitch-map" style={{
        width: '75%',
        height: '40vh',
        borderRadius: 16,
        overflow: 'hidden' as const,
        border: `8px solid ${COLORS.backgroundLight}`,
        position: 'relative' as const,
      }}>
        <div
          ref={mapDivRef}
          style={{ width: '100%', height: '100%' }}
        />
        {!ready && (
          <div style={{
            position: 'absolute' as const,
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#1a1a1a',
            color: 'rgba(255,255,255,0.4)',
            fontFamily: FONTS.regular,
            fontSize: 13,
          }}>
            Loading map…
          </div>
        )}
      </div>
    </Animated.View>
  );
}
