import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  useWindowDimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { Easing } from 'react-native';
import FlagHeading from '../components/FlagHeading';
import TypewriterText from '../components/TypewriterText';
import GlassmorphicButton from '../components/GlassmorphicButton';
import ThreeBackground from '../components/ThreeBackground';
import DarkmorphismShowcase from '../components/DarkmorphismShowcase';
import ClientDashboard from '../components/ClientDashboard';
import EmployeeDashboard from '../components/EmployeeDashboard';
import BottomInput from '../components/BottomInput';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';

const TOP_PANEL_SEQUENCE = ['TL', 'BL', 'BR', 'TR'] as const;
const EMP_PANEL_SEQUENCE = ['TL', 'TR', 'BR', 'BL'] as const;

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '';

// Detect Apple device (iOS, iPad, Mac) for MapKit JS
const isAppleDevice = typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

// Detect mobile browser (iOS or Android)
const isMobileDevice = typeof navigator !== 'undefined' &&
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

// Debug flag — set to true to show Dive In button on desktop
const DEBUG_SHOW_DIVE_IN = false;

// API base for MapKit token endpoint
const API_BASE = process.env.EXPO_PUBLIC_API_URL || (typeof window !== 'undefined' && window.location?.origin !== 'http://localhost:8081' ? '' : 'http://localhost:3001');

// ─── Dark-mode map styles (shared with MapTab) ───
const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#757575' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#2a2a2a' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#2f2f2f' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#3d3d3d' }] },
];

// ─── Pitch Map: small dark-mode Google Map showing nearby businesses ───
function PitchMap({ opacity, lat, lng }: { opacity: Animated.Value; lat: number; lng: number }) {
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

    const map = new google.maps.Map(mapDivRef.current, {
      center: { lat, lng },
      zoom: 15,
      styles: DARK_MAP_STYLE,
      disableDefaultUI: true,
      zoomControl: false,
      gestureHandling: 'none',
    });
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

// ─── Screen 2 Background Map: dark-mode Apple Maps (Apple devices) or Google Maps ───
function Screen2Map({ location, zoom = 11, tilt = 0, interactive = false }: { location?: { lat: number; lng: number } | null; zoom?: number; tilt?: number; interactive?: boolean }) {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const [useApple, setUseApple] = useState(false);

  // ── Apple MapKit JS ──
  useEffect(() => {
    if (typeof window === 'undefined' || !isAppleDevice) return;

    const initAppleMap = async () => {
      const mapkit = (window as any).mapkit;
      if (!mapkit || !mapDivRef.current || mapRef.current) return;

      // Fetch token from server
      try {
        const res = await fetch(`${API_BASE}/api/mapkit/token`);
        if (!res.ok) return; // Fall back to Google Maps
        const { token } = await res.json();

        mapkit.init({ authorizationCallback: (done: (token: string) => void) => done(token) });

        const center = location
          ? new mapkit.Coordinate(location.lat, location.lng)
          : new mapkit.Coordinate(-33.8688, 151.2093);

        const map = new mapkit.Map(mapDivRef.current, {
          center,
          colorScheme: mapkit.Map.ColorSchemes.Dark,
          mapType: mapkit.Map.MapTypes.Standard,
          showsCompass: mapkit.FeatureVisibility.Hidden,
          showsZoomControl: false,
          showsMapTypeControl: false,
          isScrollEnabled: interactive,
          isZoomEnabled: interactive,
          isRotateEnabled: interactive,
          showsPointsOfInterest: true,
        });
        map.setCameraDistanceAnimated(50000); // ~zoom 11 equivalent
        mapRef.current = map;
        setUseApple(true);

        // IP geolocation fallback
        if (!location) {
          fetch('https://ipapi.co/json/')
            .then(r => r.ok ? r.json() : null)
            .then(data => {
              if (data?.latitude && data?.longitude && mapRef.current) {
                mapRef.current.setCenterAnimated(
                  new mapkit.Coordinate(data.latitude, data.longitude)
                );
              }
            })
            .catch(() => {});
        }
      } catch {
        // MapKit token failed — fall back to Google Maps
      }
    };

    // Load MapKit JS if not already loaded
    if ((window as any).mapkit) {
      initAppleMap();
    } else {
      const existing = document.querySelector('script[src*="cdn.apple-mapkit.com"]');
      if (existing) {
        existing.addEventListener('load', () => initAppleMap());
        if ((window as any).mapkit) initAppleMap();
      } else {
        const script = document.createElement('script');
        script.src = 'https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.js';
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.onload = () => initAppleMap();
        document.head.appendChild(script);
      }
    }
  }, []);

  // ── Google Maps fallback (non-Apple or if MapKit token unavailable) ──
  useEffect(() => {
    if (typeof window === 'undefined' || mapRef.current) return;
    // On Apple devices, wait a moment for MapKit to try first
    const delay = isAppleDevice ? 2000 : 0;
    const timer = setTimeout(() => {
      if (mapRef.current) return; // Apple Maps succeeded
      initGoogleMap();
    }, delay);
    return () => clearTimeout(timer);
  }, []);

  const initGoogleMap = () => {
    // Inject CSS to hide Google Maps branding / controls
    const styleId = 'screen2-map-hide-ui';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = [
        '.screen2-map .gm-style-cc { display:none!important }',
        '.screen2-map .gmnoprint { display:none!important }',
        '.screen2-map a[href*="maps.google.com"] { display:none!important }',
        '.screen2-map a[title="Open this area in Google Maps (opens a new window)"] { display:none!important }',
        '.screen2-map .gm-style > div > a { display:none!important }',
        '.screen2-map .gm-style iframe + div { display:none!important }',
      ].join('\n');
      document.head.appendChild(style);
    }

    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '';
    if (!apiKey) return;

    const init = () => {
      const google = (window as any).google;
      if (!google?.maps || !mapDivRef.current || mapRef.current) return;
      mapRef.current = new google.maps.Map(mapDivRef.current, {
        center: location || { lat: -33.8688, lng: 151.2093 },
        zoom,
        disableDefaultUI: true,
        styles: DARK_MAP_STYLE,
        gestureHandling: interactive ? 'auto' : 'none',
        keyboardShortcuts: false,
      });
      if (!location) {
        fetch('https://ipapi.co/json/')
          .then(r => r.ok ? r.json() : null)
          .then(data => {
            if (data?.latitude && data?.longitude && mapRef.current) {
              mapRef.current.panTo({ lat: data.latitude, lng: data.longitude });
            }
          })
          .catch(() => {});
      }
    };

    if ((window as any).google?.maps) {
      init();
    } else {
      const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
      if (existing) {
        existing.addEventListener('load', init);
        if ((window as any).google?.maps) init();
      } else {
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
        script.async = true;
        script.onload = init;
        document.head.appendChild(script);
      }
    }
  };

  // Pan to precise location when it changes
  useEffect(() => {
    if (!location || !mapRef.current) return;
    if (useApple) {
      const mapkit = (window as any).mapkit;
      if (mapkit) {
        mapRef.current.setCenterAnimated(
          new mapkit.Coordinate(location.lat, location.lng)
        );
      }
    } else {
      mapRef.current.panTo(location);
    }
  }, [location, useApple]);

  // Toggle map interactivity dynamically
  useEffect(() => {
    if (!mapRef.current) return;
    if (useApple) {
      mapRef.current.isScrollEnabled = interactive;
      mapRef.current.isZoomEnabled = false;
      mapRef.current.isRotateEnabled = interactive;
    } else {
      if (interactive) {
        const currentZoom = mapRef.current.getZoom();
        mapRef.current.setOptions({
          gestureHandling: 'auto',
          scrollwheel: false,
          minZoom: currentZoom,
          maxZoom: currentZoom,
        });
      } else {
        mapRef.current.setOptions({
          gestureHandling: 'none',
          scrollwheel: false,
          minZoom: undefined,
          maxZoom: undefined,
        });
      }
    }
  }, [interactive, useApple]);

  // Animate zoom level gradually when it changes, then apply tilt
  const prevZoomRef = useRef(zoom);
  useEffect(() => {
    if (!mapRef.current) return;
    const prevZoom = prevZoomRef.current;
    prevZoomRef.current = zoom;
    if (prevZoom === zoom) return;

    if (useApple) {
      const dist = Math.max(500, 50000 / Math.pow(2, zoom - 11));
      mapRef.current.setCameraDistanceAnimated(dist);
      // Apply tilt after zoom animation settles
      if (tilt) {
        setTimeout(() => {
          const mapkit = (window as any).mapkit;
          if (mapkit && mapRef.current) {
            const cam = new mapkit.MapCamera();
            cam.centerCoordinate = mapRef.current.center;
            cam.distance = dist;
            cam.pitch = tilt;
            mapRef.current.setCameraAnimated(cam);
          }
        }, 2500);
      }
    } else {
      // Step through zoom levels gradually (~500ms per level)
      const diff = zoom - prevZoom;
      const steps = Math.abs(diff);
      let i = 0;
      const timer = setInterval(() => {
        i++;
        mapRef.current.setZoom(prevZoom + (diff > 0 ? i : -i));
        if (i >= steps) {
          clearInterval(timer);
          if (tilt) {
            mapRef.current.setTilt(tilt);
          }
        }
      }, 500);
      return () => clearInterval(timer);
    }
  }, [zoom, tilt, useApple]);

  return (
    <div
      className="screen2-map"
      ref={mapDivRef}
      style={{
        position: 'absolute' as const,
        inset: 0,
        width: '100%',
        height: '100%',
      }}
    />
  );
}

// ─── 3D Orbit Cloud: flat horizontal rings viewed from above ───
const ORBIT_TILT = 72; // degrees — shared tilt so all rings are in the same horizontal plane
const ORBIT_RINGS = [
  {
    // Ring 1: major job categories
    items: ['💻 Tech Support','🚗 Car Servicing','🌿 Gardening','🔧 Plumbing','⚡ Electrical','🏠 Cleaning'],
    radius: 85, period: 24, fontSize: 16, baseOpacity: 1.0,
    color: 'rgba(255,255,255,0.9)', bg: 'rgba(255,255,255,0.10)',
    border: 'rgba(255,255,255,0.18)', pad: '6px 14px', br: 12,
  },
  {
    // Ring 2: specific jobs within those categories
    items: ['PC Repair','Battery Replace','Tree Trimming','Tap Repair','Light Install','Deep Clean','Wall Touch-up','Furniture Assembly','Appliance Fix','Brake Service','Hedge Cutting'],
    radius: 150, period: -36, fontSize: 14, baseOpacity: 0.9,
    color: 'rgba(255,255,255,0.7)', bg: 'rgba(255,255,255,0.07)',
    border: 'rgba(255,255,255,0.12)', pad: '5px 12px', br: 10,
  },
  {
    // Ring 3: more specific sub-jobs
    items: ['Wi-Fi Setup','Tyre Change','Lawn Mowing','Drain Unblock','Rewiring','Window Wash','Deck Staining','Heavy Lifting','Door Hinge Fix','TV Mounting','Gutter Clean','Pest Control','Oil Change','Fence Repair','Oven Clean','Sprinkler Install','Tile Grouting','Pressure Wash'],
    radius: 210, period: 50, fontSize: 12, baseOpacity: 0.75,
    color: 'rgba(255,255,255,0.5)', bg: 'rgba(255,255,255,0.05)',
    border: 'rgba(255,255,255,0.09)', pad: '4px 10px', br: 8,
  },
];

const OrbitCloud = React.memo(function OrbitCloud({ opacity, scale = 1, accentColor = '#4CAF50', containerWidth }: { opacity: Animated.Value; scale?: number; accentColor?: string; containerWidth?: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const labelsRef = useRef<HTMLDivElement[]>([]);
  const startTimeRef = useRef(0);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  // Build flat list of all labels with their ring config + index within ring
  const allLabels = useRef(
    ORBIT_RINGS.flatMap((ring) =>
      ring.items.map((label, idx) => ({
        label,
        ring,
        angleOffset: (idx / ring.items.length) * Math.PI * 2,
      }))
    )
  ).current;

  // Total label count for pre-allocated cache arrays
  const labelCount = allLabels.length;

  // Pre-compute tilt constants (never change)
  const tiltRad = (ORBIT_TILT * Math.PI) / 180;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  // Pre-compute per-ring speed/direction/baseOpacity
  const ringMeta = useRef(
    ORBIT_RINGS.map((ring) => ({
      speed: (Math.PI * 2) / Math.abs(ring.period),
      dir: ring.period > 0 ? 1 : -1,
      baseOpacity: ring.baseOpacity,
    }))
  ).current;

  // Previous z-index cache — only update zIndex when it changes (avoids layout thrash)
  const prevZ = useRef(new Int8Array(labelCount)).current;

  useEffect(() => {
    startTimeRef.current = performance.now();
    const labels = labelsRef.current;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const animate = (now: number) => {
      const elapsed = prefersReduced ? 0 : (now - startTimeRef.current) / 1000;

      let labelIdx = 0;
      for (let ri = 0; ri < ORBIT_RINGS.length; ri++) {
        const ring = ORBIT_RINGS[ri];
        const { speed, dir, baseOpacity } = ringMeta[ri];

        for (let i = 0; i < ring.items.length; i++) {
          const el = labels[labelIdx];
          if (!el || !allLabels[labelIdx]) { labelIdx++; continue; }

          const angle = allLabels[labelIdx].angleOffset + elapsed * speed * dir;

          const s = scaleRef.current;
          const ox = Math.cos(angle) * ring.radius * s;
          const oz = Math.sin(angle) * ring.radius * s;

          const screenX = ox;
          const screenY = -oz * sinT;
          const depth = oz * cosT;

          const maxD = ring.radius * s * cosT;
          const depthNorm = (depth + maxD) / (2 * maxD);

          // Depth-based opacity modulated by ring's base opacity
          const depthOpacity = baseOpacity * (1.0 - 0.6 * depthNorm);
          const depthScale = (0.8 + 0.2 * (1 - depthNorm)) * s;

          // GPU-composited transform — raw float precision, no rounding.
          // translate3d triggers hardware acceleration for jitter-free motion.
          el.style.transform = `translate(-50%,-50%) translate3d(${screenX}px, ${screenY}px, 0) scale(${depthScale})`;
          el.style.opacity = String(depthOpacity);

          const zNorm = depth / maxD;
          const newZ = zNorm < 0
            ? Math.round(60 + (-zNorm) * 39)
            : Math.round(40 - zNorm * 39);
          if (prevZ[labelIdx] !== newZ) {
            prevZ[labelIdx] = newZ;
            el.style.zIndex = String(newZ);
          }

          labelIdx++;
        }
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    if (prefersReduced) {
      // Render one frame at t=0 then stop
      return () => cancelAnimationFrame(rafRef.current);
    }
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  let refIdx = 0;

  const rawSize = 660 * scale;
  const size = containerWidth ? Math.min(rawSize, containerWidth - 16) : rawSize;

  return (
    <Animated.View style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      opacity,
      alignItems: 'center', justifyContent: 'center',
    }}>
      <div ref={containerRef} style={{
        position: 'relative' as const,
        width: size,
        height: size,
      }}>
        {/* Center: Jobs (nucleus) — zIndex 50 so labels pass in front (60-99) and behind (1-40) */}
        <div style={{
          position: 'absolute' as const,
          left: '50%', top: '50%',
          transform: `translate(-50%, -50%) scale(${scale})`,
          fontFamily: 'Arial, sans-serif', fontWeight: 'bold' as const, fontSize: 18, color: '#FFFFFF',
          backgroundColor: accentColor,
          border: `2px solid ${accentColor}`,
          borderRadius: 18, padding: '7px 20px',
          whiteSpace: 'nowrap' as const,
          zIndex: 100,
          boxShadow: `0 0 0 3px ${accentColor}44`,
        }}>JOBS</div>

        {/* All orbit labels */}
        {ORBIT_RINGS.map((ring, ri) =>
          ring.items.map((label, li) => {
            const idx = refIdx++;
            return (
              <div
                key={`${ri}-${li}`}
                ref={(el) => { if (el) labelsRef.current[idx] = el; }}
                style={{
                  position: 'absolute' as const,
                  left: '50%', top: '50%',
                  fontFamily: FONTS.regular,
                  fontSize: ring.fontSize,
                  color: ring.color,
                  background: ring.bg,
                  border: `1px solid ${ring.border}`,
                  borderRadius: ring.br,
                  padding: ring.pad,
                  whiteSpace: 'nowrap' as const,
                  willChange: 'transform, opacity',
                  pointerEvents: 'none' as const,
                }}
              >{label}</div>
            );
          })
        )}
      </div>
    </Animated.View>
  );
});

function SupportIntake({
  visible,
  onComplete,
  onBack,
  onLocationUpdate,
  skipToSignIn,
}: {
  visible: boolean;
  onComplete: (location?: { lat: number; lng: number } | null) => void;
  onBack: () => void;
  onLocationUpdate?: (loc: { lat: number; lng: number }) => void;
  skipToSignIn?: boolean;
}) {
  const auth = useAuth();
  const { height: vh, width: vw } = useWindowDimensions();
  const vScale = Math.min(vh / 900, 1);
  const hScale = Math.min(vw / 600, 1);
  const cloudScale = Math.min(hScale, vScale, 1);
  const hour = new Date().getHours();
  let word: string, emoji: string, gradientClass: string, underlineColor: string;
  if (hour < 12) { word = 'Morning'; emoji = ' ☀️'; gradientClass = 'greeting-morning'; underlineColor = '#FF9800'; }
  else if (hour < 18) { word = 'Afternoon'; emoji = ' ⛅'; gradientClass = 'greeting-afternoon'; underlineColor = '#2196F3'; }
  else { word = 'Evening'; emoji = ' 🌙'; gradientClass = 'greeting-evening'; underlineColor = '#CE93D8'; }

  const fullText = 'Good ';
  const coloredText = word;
  const totalLength = fullText.length + coloredText.length;

  // ── Greeting + Pitch state ──
  const [charIndex, setCharIndex] = useState(0);
  const [greetingDone, setGreetingDone] = useState(false);
  const [pitchCharIndex, setPitchCharIndex] = useState(0);
  const [pitchDone, setPitchDone] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const buttonsFade = useRef(new Animated.Value(0)).current;
  const pitchText = 'Would you like to know the Best Prices on Fuel ⛽, Food 🍔, Goods 📦, and Services 🔧 in your local area?';

  // ── Multi-question pitch flow ──
  const [pitchStep, setPitchStep] = useState<'q1' | 'q1yes' | 'q2' | 'q2yes' | 'q3' | 'q3yes' | 'signin'>(skipToSignIn ? 'signin' : 'q1');
  const q2Text = 'Do you need Help now or in the future with the following...';
  const q3Text = 'Sign up to get Access to...';
  const q3Points = [
    '📍 Personalised recommendations for your area',
    '🔧 Vetted local service providers on demand',
    '⛽ Real-time fuel price comparisons nearby',
    '📦 Best prices on goods & essentials',
    '🍔 Exclusive deals on food & dining',
    '� Save & track your favourite finds',
  ];
  const [q2CharIndex, setQ2CharIndex] = useState(0);
  const [q2Done, setQ2Done] = useState(false);
  const [q3CharIndex, setQ3CharIndex] = useState(0);
  const [q3Done, setQ3Done] = useState(false);
  const q1Fade = useRef(new Animated.Value(1)).current;
  const mapFade = useRef(new Animated.Value(0)).current;
  const [preciseLocation, setPreciseLocation] = useState<{ lat: number; lng: number } | null>(null);
  const preciseLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  const q2ButtonsFade = useRef(new Animated.Value(0)).current;
  const q3ButtonsFade = useRef(new Animated.Value(0)).current;
  const topicCloudFade = useRef(new Animated.Value(0)).current;
  const q2Fade = useRef(new Animated.Value(0)).current;
  const q3Fade = useRef(new Animated.Value(0)).current;
  const signInFade = useRef(new Animated.Value(0)).current;

  // ── Phase: 'pitch' or 'loggingIn' ──
  const [phase, setPhase] = useState<'pitch' | 'loggingIn'>('pitch');
  const pitchFade = useRef(new Animated.Value(1)).current;
  const loggingInFade = useRef(new Animated.Value(0)).current;

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loggingInDots, setLoggingInDots] = useState('');
  const [locationPrompt, setLocationPrompt] = useState(false);

  const loginInProgressRef = useRef(false);

  // ── Interval refs for tap-to-skip ──
  const greetingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pitchIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pitchDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q2IntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const q2DelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q3IntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const q3DelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSkipTypewriter = useCallback(() => {
    if (!pitchDone && (pitchStep === 'q1' || pitchStep === 'q1yes')) {
      if (pitchDelayRef.current) clearTimeout(pitchDelayRef.current);
      if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current);
      setPitchCharIndex(pitchText.length);
      setPitchDone(true);
      return;
    }
    if (!q2Done && (pitchStep === 'q2' || pitchStep === 'q2yes')) {
      if (q2DelayRef.current) clearTimeout(q2DelayRef.current);
      if (q2IntervalRef.current) clearInterval(q2IntervalRef.current);
      setQ2CharIndex(q2Text.length);
      setQ2Done(true);
      return;
    }
    if (!q3Done && (pitchStep === 'q3' || pitchStep === 'q3yes')) {
      if (q3DelayRef.current) clearTimeout(q3DelayRef.current);
      if (q3IntervalRef.current) clearInterval(q3IntervalRef.current);
      setQ3CharIndex(q3Text.length);
      setQ3Done(true);
      return;
    }
  }, [greetingDone, pitchDone, q2Done, q3Done, pitchStep, totalLength, pitchText.length, q2Text.length, q3Text.length]);

  // ── Reset all pitch state (for No press) ──
  const resetPitch = useCallback(() => {
    setCharIndex(0);
    setGreetingDone(false);
    setPitchCharIndex(0);
    setPitchDone(false);
    setUserLocation(null);
    buttonsFade.setValue(0);
    setPitchStep('q1');
    setQ2CharIndex(0);
    setQ2Done(false);
    setQ3CharIndex(0);
    setQ3Done(false);
    setQ3PointsVisible(0);
    q3PointFades.forEach(f => f.setValue(0));
    setPreciseLocation(null);
    q2ButtonsFade.setValue(0);
    q3ButtonsFade.setValue(0);
    q1Fade.setValue(1);
    mapFade.setValue(0);
    q2Fade.setValue(0);
    q3Fade.setValue(0);
    topicCloudFade.setValue(0);
    signInFade.setValue(0);
    pitchFade.setValue(1);
    setError('');
    onBack();
  }, [onBack]);

  // ── Greeting — show instantly ──
  useEffect(() => {
    if (!visible) return;
    setCharIndex(totalLength);
    setGreetingDone(true);
  }, [visible]);

  // ── Pitch typewriter ──
  useEffect(() => {
    if (!greetingDone) return;
    pitchDelayRef.current = setTimeout(() => {
      let i = 0;
      pitchIntervalRef.current = setInterval(() => {
        i++;
        setPitchCharIndex(i);
        if (i >= pitchText.length) { if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current); setPitchDone(true); }
      }, 32);
    }, 400);
    return () => { if (pitchDelayRef.current) clearTimeout(pitchDelayRef.current); if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current); };
  }, [greetingDone]);

  // ── Request location after Q1 finishes typing ──
  useEffect(() => {
    if (!pitchDone || pitchStep !== 'q1') return;
    // Show buttons immediately
    Animated.timing(buttonsFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    // IP-based geolocation (no permission prompt)
    (async () => {
      try {
        const res = await fetch('https://ipapi.co/json/');
        if (res.ok) {
          const data = await res.json();
          if (data.latitude && data.longitude) {
            setUserLocation({ lat: data.latitude, lng: data.longitude });
            return;
          }
        }
      } catch {}
      // Silent fallback — no map shown if IP geolocation fails
    })();
  }, [pitchDone, pitchStep]);

  // ── Fade in map once location is known ──
  useEffect(() => {
    if (!userLocation || pitchStep !== 'q1') return;
    Animated.timing(mapFade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [userLocation, pitchStep]);

  // ── Q2 typewriter ──
  useEffect(() => {
    if (pitchStep !== 'q2') return;
    setQ2CharIndex(0);
    setQ2Done(false);
    q2ButtonsFade.setValue(0);
    Animated.timing(q2Fade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    q2DelayRef.current = setTimeout(() => {
      let i = 0;
      q2IntervalRef.current = setInterval(() => {
        i++;
        setQ2CharIndex(i);
        if (i >= q2Text.length) {
          if (q2IntervalRef.current) clearInterval(q2IntervalRef.current);
          setQ2Done(true);
        }
      }, 32);
    }, 300);
    return () => { if (q2DelayRef.current) clearTimeout(q2DelayRef.current); if (q2IntervalRef.current) clearInterval(q2IntervalRef.current); };
  }, [pitchStep]);

  // ── Show Q2 orbit cloud + buttons after typing done ──
  useEffect(() => {
    if (!q2Done) return;
    Animated.timing(topicCloudFade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    Animated.timing(q2ButtonsFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [q2Done]);

  // ── Q3 typewriter ──
  useEffect(() => {
    if (pitchStep !== 'q3') return;
    setQ3CharIndex(0);
    setQ3Done(false);
    q3ButtonsFade.setValue(0);
    Animated.timing(q3Fade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    q3DelayRef.current = setTimeout(() => {
      let i = 0;
      q3IntervalRef.current = setInterval(() => {
        i++;
        setQ3CharIndex(i);
        if (i >= q3Text.length) {
          if (q3IntervalRef.current) clearInterval(q3IntervalRef.current);
          setQ3Done(true);
        }
      }, 32);
    }, 300);
    return () => { if (q3DelayRef.current) clearTimeout(q3DelayRef.current); if (q3IntervalRef.current) clearInterval(q3IntervalRef.current); };
  }, [pitchStep]);

  // ── Show Q3 bullet points sequentially + buttons after last point ──
  const [q3PointsVisible, setQ3PointsVisible] = useState(0);
  const q3PointFades = useRef(q3Points.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!q3Done) return;
    let cancelled = false;
    const showNext = (idx: number) => {
      if (cancelled || idx >= q3Points.length) {
        if (!cancelled) {
          // All points shown — fade in buttons
          Animated.timing(q3ButtonsFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
        }
        return;
      }
      setTimeout(() => {
        if (cancelled) return;
        Animated.timing(q3PointFades[idx], { toValue: 1, duration: 400, useNativeDriver: true }).start();
        setQ3PointsVisible(idx + 1);
        showNext(idx + 1);
      }, 500);
    };
    showNext(0);
    return () => { cancelled = true; };
  }, [q3Done]);

  // ── Skip typewriter handlers ──
  const skipQ1Typewriter = useCallback(() => {
    if (pitchDone) return;
    if (pitchDelayRef.current) clearTimeout(pitchDelayRef.current);
    if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current);
    setPitchCharIndex(pitchText.length);
    setPitchDone(true);
  }, [pitchDone]);

  const skipQ2Typewriter = useCallback(() => {
    if (q2Done) return;
    if (q2DelayRef.current) clearTimeout(q2DelayRef.current);
    if (q2IntervalRef.current) clearInterval(q2IntervalRef.current);
    setQ2CharIndex(q2Text.length);
    setQ2Done(true);
  }, [q2Done]);

  const skipQ3Typewriter = useCallback(() => {
    if (q3Done) return;
    if (q3DelayRef.current) clearTimeout(q3DelayRef.current);
    if (q3IntervalRef.current) clearInterval(q3IntervalRef.current);
    setQ3CharIndex(q3Text.length);
    setQ3Done(true);
  }, [q3Done]);

  // ── Handle Q1 Yes → request location, wait for prompt, fade out Q1, then Q2 ──
  const handleYes = () => {
    setPitchStep('q1yes');
    Animated.timing(buttonsFade, { toValue: 0, duration: 400, useNativeDriver: true }).start();

    const proceedToQ2 = () => {
      Animated.parallel([
        Animated.timing(q1Fade, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(mapFade, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start(() => {
        setPitchStep('q2');
      });
    };

    // Request browser geolocation — wait for user to accept/deny before moving on
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setPreciseLocation(loc);
          preciseLocationRef.current = loc;
          onLocationUpdate?.(loc);
          setTimeout(proceedToQ2, 400);
        },
        () => {
          // Permission denied or error — still proceed
          setTimeout(proceedToQ2, 400);
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    } else {
      // No geolocation API — proceed immediately
      setTimeout(proceedToQ2, 800);
    }
  };

  // ── Handle Q1 No → reset and go back ──
  const handleNo = () => {
    // Skip Q1 → go directly to Q2
    Animated.timing(buttonsFade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
      Animated.parallel([
        Animated.timing(q1Fade, { toValue: 0, duration: 400, useNativeDriver: true }),
        Animated.timing(mapFade, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start(() => {
        setPitchStep('q2');
      });
    });
  };

  // ── Handle Q2 Yes → show "Yes", fade out Q2 + cloud, then Q3 ──
  const handleQ2Yes = () => {
    setPitchStep('q2yes');
    Animated.timing(q2ButtonsFade, { toValue: 0, duration: 400, useNativeDriver: true }).start();
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(q2Fade, { toValue: 0, duration: 400, useNativeDriver: true }),
        Animated.timing(topicCloudFade, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start(() => {
        setPitchStep('q3');
      });
    }, 600);
  };

  // ── Handle Q2 No → go back to Q1 ──
  const handleQ2No = () => {
    q2Fade.setValue(0);
    topicCloudFade.setValue(0);
    setQ2CharIndex(0);
    setQ2Done(false);
    q2ButtonsFade.setValue(0);
    q1Fade.setValue(1);
    setPitchStep('q1');
    setPitchDone(true);
    buttonsFade.setValue(1);
  };

  // ── Handle Q3 Yes → show "✓", fade out Q3 + points, then sign-in ──
  const handleQ3Yes = () => {
    setPitchStep('q3yes');
    Animated.timing(q3ButtonsFade, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
      setTimeout(() => {
        Animated.timing(q3Fade, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
          setPitchStep('signin');
        });
      }, 600);
    });
  };

  // ── Handle Q3 No → go back to Q2 ──
  const handleQ3No = () => {
    q3Fade.setValue(0);
    setQ3CharIndex(0);
    setQ3Done(false);
    setQ3PointsVisible(0);
    q3PointFades.forEach(f => f.setValue(0));
    q3ButtonsFade.setValue(0);
    q2Fade.setValue(1);
    topicCloudFade.setValue(1);
    setPitchStep('q2');
    setQ2Done(true);
    q2ButtonsFade.setValue(1);
  };

  // ── Fade in sign-in buttons ──
  useEffect(() => {
    if (pitchStep !== 'signin') return;
    signInFade.setValue(0);
    Animated.timing(signInFade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [pitchStep]);

  // ── Google Sign-In (web) — opens Google popup directly ──
  const handleGoogleSignIn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const google = (window as any).google;
        if (!google?.accounts?.oauth2) {
          throw new Error('Google Identity Services not loaded');
        }
        const tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'openid email profile',
          callback: async (tokenResponse: any) => {
            if (tokenResponse.error) {
              setError('Sign-in failed');
              setLoading(false);
              return;
            }
            if (tokenResponse.access_token && !loginInProgressRef.current) {
              loginInProgressRef.current = true;
              await performSocialLogin('google', '', undefined, undefined, tokenResponse.access_token);
            }
          },
          error_callback: () => {
            setLoading(false);
          },
        });
        tokenClient.requestAccessToken();
      } else {
        // Native (Android) — use expo-auth-session
        const { makeRedirectUri } = await import('expo-auth-session');
        const WebBrowser = await import('expo-web-browser');
        const AuthSession = await import('expo-auth-session');
        WebBrowser.maybeCompleteAuthSession();

        const redirectUri = makeRedirectUri({ scheme: 'asap' });
        const discovery = {
          authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
          tokenEndpoint: 'https://oauth2.googleapis.com/token',
        };

        const request = new AuthSession.AuthRequest({
          clientId: GOOGLE_CLIENT_ID,
          redirectUri,
          scopes: ['openid', 'profile', 'email'],
          responseType: AuthSession.ResponseType.Code,
        });

        const result = await request.promptAsync(discovery);
        if (result.type === 'success' && result.params?.id_token) {
          await performSocialLogin('google', result.params.id_token);
        } else {
          throw new Error('Sign-in cancelled');
        }
      }
    } catch (err: any) {
      if (err.message !== 'Sign-in cancelled') {
        setError(err.message || 'Sign-in failed');
      }
      setLoading(false);
    }
  }, []);

  // ── Apple Sign-In (iOS) ──
  const handleAppleSignIn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const AppleAuth = await import('expo-apple-authentication');
      const credential = await AppleAuth.signInAsync({
        requestedScopes: [
          AppleAuth.AppleAuthenticationScope.FULL_NAME,
          AppleAuth.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        throw new Error('No identity token received');
      }

      await performSocialLogin(
        'apple',
        credential.identityToken,
        credential.fullName?.givenName || undefined,
        credential.fullName?.familyName || undefined,
      );
    } catch (err: any) {
      if (err.code !== 'ERR_REQUEST_CANCELED') {
        setError(err.message || 'Sign-in failed');
      }
      setLoading(false);
    }
  }, []);

  // ── Common: send token to server, show logging-in animation ──
  const performSocialLogin = useCallback(async (
    provider: 'apple' | 'google' | 'facebook',
    idToken: string,
    firstName?: string,
    lastName?: string,
    accessToken?: string,
  ) => {
    Animated.timing(pitchFade, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
      setPhase('loggingIn');
      Animated.timing(loggingInFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    });

    try {
      await auth.socialLogin(provider, idToken, firstName, lastName, accessToken);
      setLoading(false);
      // Success — loggingIn timer will call onComplete()
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
      loginInProgressRef.current = false;
      setPhase('pitch');
      Animated.timing(pitchFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      Animated.timing(loggingInFade, { toValue: 0, duration: 300, useNativeDriver: true }).start();
    }
  }, [auth]);

  // ── Load Google Identity Services script on web ──
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if ((window as any).google?.accounts?.id) return;
    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) return;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    document.head.appendChild(script);
  }, []);

  // ── Load Facebook SDK on web ──
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if ((window as any).FB) return;
    const existing = document.querySelector('script[src*="connect.facebook.net"]');
    if (existing) return;
    (window as any).fbAsyncInit = () => {
      (window as any).FB.init({
        appId: process.env.EXPO_PUBLIC_FACEBOOK_APP_ID || '',
        cookie: true,
        xfbml: false,
        version: 'v19.0',
      });
    };
    const script = document.createElement('script');
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    document.head.appendChild(script);
  }, []);

  // ── Facebook Sign-In ──
  const handleFacebookSignIn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const FB = (window as any).FB;
      if (!FB) throw new Error('Facebook SDK not loaded');
      const loginResponse: any = await new Promise((resolve, reject) => {
        FB.login((res: any) => {
          if (res.status === 'connected') resolve(res);
          else reject(new Error('Sign-in cancelled'));
        }, { scope: 'public_profile,email' });
      });
      const accessToken = loginResponse.authResponse.accessToken;
      await performSocialLogin('facebook', '', undefined, undefined, accessToken);
    } catch (err: any) {
      if (err.message !== 'Sign-in cancelled') {
        setError(err.message || 'Sign-in failed');
      }
      setLoading(false);
    }
  }, []);

  // ── "Logging in" animation ──
  useEffect(() => {
    if (phase !== 'loggingIn') return;
    let cancelled = false;
    let count = 0;
    const interval = setInterval(() => {
      count = (count + 1) % 4;
      setLoggingInDots('.'.repeat(count));
    }, 500);
    const timeout = setTimeout(() => {
      clearInterval(interval);
      if (cancelled) return;
      if (preciseLocationRef.current) {
        onComplete(preciseLocationRef.current);
      } else {
        // No location yet — prompt for it on the loading screen
        setLocationPrompt(true);
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              if (cancelled) return;
              const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              preciseLocationRef.current = loc;
              setPreciseLocation(loc);
              onLocationUpdate?.(loc);
              auth.updateUserLocation(loc.lat, loc.lng);
              setLocationPrompt(false);
              onComplete(loc);
            },
            async () => {
              if (cancelled) return;
              // Rejected — proceed without location (degraded mode)
              setLocationPrompt(false);
              loginInProgressRef.current = false;
              onComplete(null as any);
            },
            { enableHighAccuracy: true, timeout: 15000 }
          );
        } else {
          // No geolocation API — proceed without location
          setLocationPrompt(false);
          loginInProgressRef.current = false;
          onComplete(null as any);
        }
      }
    }, 2500);
    return () => { cancelled = true; clearInterval(interval); clearTimeout(timeout); };
  }, [phase]);

  if (!visible) return null;

  const whiteChars = Math.min(charIndex, fullText.length);
  const coloredChars = Math.max(0, charIndex - fullText.length);
  const showEmoji = charIndex >= totalLength;

  return (
    <>
      <style>{`
        .greeting-morning { color: #FF9800; display: inline; }
        .greeting-afternoon { color: #2196F3; display: inline; }
        .greeting-evening { color: #CE93D8; display: inline; }
        .yes-btn {
          position: relative;
          padding: 16px 52px;
          background: #388E3C;
          border: none;
          border-radius: 10px;
          color: #fff;
          font-family: ${FONTS.regular};
          font-size: 22px;
          letter-spacing: 2px;
          cursor: pointer;
          overflow: hidden;
          transition: box-shadow 0.2s;
        }
        .yes-btn::after {
          content: '';
          position: absolute;
          top: 0; left: -100%; width: 50%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
          animation: glass-shine-yes 4s ease-in-out infinite;
        }
        @keyframes glass-shine-yes {
          0% { left: -100%; }
          100% { left: 200%; }
        }
        .yes-btn:hover { box-shadow: 0 0 14px rgba(56, 142, 60, 0.4); }
        .yes-btn:active, .yes-btn.pressed {
          box-shadow: 0 0 20px rgba(56, 142, 60, 0.5), 0 0 40px rgba(56, 142, 60, 0.25);
        }
        .no-btn {
          padding: 10px 28px;
          background: #2a2a2a;
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 8px;
          color: rgba(255, 255, 255, 0.7);
          font-family: ${FONTS.regular};
          font-size: 16px;
          letter-spacing: 1px;
          cursor: pointer;
          transition: background 0.2s;
        }
        .no-btn:hover { background: #363636; }

        .social-signin-btn {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 16px 36px;
          border-radius: 12px;
          font-family: ${FONTS.bold};
          font-size: 18px;
          letter-spacing: 0.5px;
          cursor: pointer;
          overflow: hidden;
          transition: background 0.2s, transform 0.15s;
          min-width: 220;
        }
        .social-signin-btn:hover { transform: scale(1.02); }
        .social-signin-btn:active { transform: scale(0.98); }
        .social-signin-btn::after {
          content: '';
          position: absolute;
          top: 0; left: -100%; width: 50%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
          animation: glass-shine-social 6s ease-in-out infinite;
        }
        @keyframes glass-shine-social {
          0% { left: -100%; }
          100% { left: 200%; }
        }
        .google-btn {
          background: #FFFFFF;
          border: 1px solid rgba(0,0,0,0.1);
          color: #1f1f1f;
        }
        .google-btn:hover { background: #f5f5f5; }
        .apple-btn {
          background: #000000;
          border: 1px solid rgba(255,255,255,0.2);
          color: #FFFFFF;
        }
        .apple-btn:hover { background: #1a1a1a; }
        .facebook-btn {
          background: #1877F2;
          border: 1px solid rgba(255,255,255,0.1);
          color: #FFFFFF;
        }
        .facebook-btn:hover { background: #1565C0; }
        @media (prefers-reduced-motion: reduce) {
          .social-signin-btn::after { animation: none; }
          .yes-btn::after { animation: none; }
          .yes-btn, .no-btn, .social-signin-btn { transition: none; }
        }
      `}</style>

      {/* ════ PITCH PHASE ════ */}
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: pitchFade, pointerEvents: phase === 'pitch' ? 'auto' : 'none' } as any}>

        {/* Greeting + question flow container — questions sit below the greeting */}
        <div onClick={handleSkipTypewriter} style={{
          paddingTop: '5%', paddingLeft: 24, paddingRight: 24,
        }}>
          <div style={{
            fontFamily: FONTS.bold, fontSize: Math.max(24, 42 * vScale), fontWeight: 700,
            color: '#FFFFFF', userSelect: 'none' as const,
            textAlign: 'center' as const,
          }} role="heading" aria-level={1}>
            {fullText.slice(0, whiteChars)}
            <span className={gradientClass}>{coloredText.slice(0, coloredChars)}</span>
            {showEmoji ? emoji : ''}
          </div>

          {/* ── Q1: Would you like to know... ── */}
          {greetingDone && pitchStep !== 'q2' && pitchStep !== 'q2yes' && pitchStep !== 'q3' && pitchStep !== 'q3yes' && pitchStep !== 'signin' && (
            <Animated.View style={{ opacity: q1Fade, marginTop: 24 } as any}>
              <div
                role="status"
                aria-live="polite"
                aria-label={pitchText}
                onClick={skipQ1Typewriter}
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.regular, fontSize: Math.max(20, 36 * hScale), color: 'rgba(255,255,255,0.7)',
                  userSelect: 'none' as const, lineHeight: '1.4', textAlign: 'center' as const,
                  cursor: pitchDone ? 'default' : 'pointer',
                }}
              >
                {(() => {
                  const visible = pitchText.slice(0, pitchCharIndex);
                  const bpStart = pitchText.indexOf('Best Prices');
                  const bpEnd = bpStart + 'Best Prices'.length;
                  if (pitchCharIndex <= bpStart) {
                    return visible;
                  } else if (pitchCharIndex <= bpEnd) {
                    return <>{pitchText.slice(0, bpStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{pitchText.slice(bpStart, pitchCharIndex)}</span></>;
                  } else {
                    return <>{pitchText.slice(0, bpStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>Best Prices</span>{pitchText.slice(bpEnd, pitchCharIndex)}</>;
                  }
                })()}
                {pitchStep === 'q1yes' && (
                  <span style={{ color: '#4CAF50', fontFamily: FONTS.bold }}> Yes</span>
                )}
              </div>
              {!pitchDone && (
                <div style={{ textAlign: 'center' as const, marginTop: 8, fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>tap to skip</div>
              )}
            </Animated.View>
          )}

          {/* ── Q2: Do you need assistance... + Orbit Cloud ── */}
          {(pitchStep === 'q2' || pitchStep === 'q2yes') && (
            <Animated.View style={{ opacity: q2Fade, marginTop: 24 } as any}>
              <div
                role="status"
                aria-live="polite"
                onClick={skipQ2Typewriter}
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.regular, fontSize: Math.max(20, 36 * hScale), color: 'rgba(255,255,255,0.7)',
                  userSelect: 'none' as const, lineHeight: '1.4', textAlign: 'center' as const,
                  cursor: q2Done ? 'default' : 'pointer',
                }}
              >
                {(() => {
                  const visible = q2Text.slice(0, q2CharIndex);
                  const aStart = q2Text.indexOf('Help');
                  const aEnd = aStart + 'Help'.length;
                  if (q2CharIndex <= aStart) {
                    return visible;
                  } else if (q2CharIndex <= aEnd) {
                    return <>{q2Text.slice(0, aStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{q2Text.slice(aStart, q2CharIndex)}</span></>;
                  } else {
                    return <>{q2Text.slice(0, aStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>Help</span>{q2Text.slice(aEnd, q2CharIndex)}</>;
                  }
                })()}
                {pitchStep === 'q2yes' && (
                  <span style={{ color: '#4CAF50', fontFamily: FONTS.bold }}> Yes</span>
                )}
              </div>
              {!q2Done && (
                <div style={{ textAlign: 'center' as const, marginTop: 8, fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>tap to skip</div>
              )}
            </Animated.View>
          )}

          {/* ── Q3: Sign up to get access to... ── */}
          {(pitchStep === 'q3' || pitchStep === 'q3yes') && (
            <Animated.View style={{ opacity: q3Fade, marginTop: 24 } as any}>
              <div
                role="status"
                aria-live="polite"
                onClick={skipQ3Typewriter}
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.regular, fontSize: Math.max(20, 36 * hScale), color: 'rgba(255,255,255,0.7)',
                  userSelect: 'none' as const, lineHeight: '1.4', textAlign: 'center' as const,
                  cursor: q3Done ? 'default' : 'pointer',
                }}
              >
                {(() => {
                  const visible = q3Text.slice(0, q3CharIndex);
                  const aStart = q3Text.indexOf('Access');
                  const aEnd = aStart + 'Access'.length;
                  if (q3CharIndex <= aStart) {
                    return visible;
                  } else if (q3CharIndex <= aEnd) {
                    return <>{q3Text.slice(0, aStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{q3Text.slice(aStart, q3CharIndex)}</span></>;
                  } else {
                    return <>{q3Text.slice(0, aStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>Access</span>{q3Text.slice(aEnd, q3CharIndex)}</>;
                  }
                })()}
                {pitchStep === 'q3yes' && (
                  <span style={{ color: '#4CAF50', fontFamily: FONTS.bold }}> ✓</span>
                )}
              </div>
              {!q3Done && (
                <div style={{ textAlign: 'center' as const, marginTop: 8, fontFamily: FONTS.regular, fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>tap to skip</div>
              )}
              {/* Bullet points */}
              {q3Done && (
                <div style={{ marginTop: vw < 600 ? 12 : vw < 768 ? 16 : 24, display: 'flex', flexDirection: 'column' as const, gap: vw < 600 ? 6 : vw < 768 ? 8 : 12, alignItems: 'center' }}>
                  {q3Points.map((point, i) => (
                    <Animated.View key={i} style={{ opacity: q3PointFades[i] } as any}>
                      <div style={{
                        background: 'rgba(255,255,255,0.06)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: vw < 600 ? 8 : vw < 768 ? 10 : 12,
                        padding: vw < 600 ? '6px 12px' : vw < 768 ? '8px 16px' : '12px 20px',
                        fontFamily: FONTS.regular,
                        fontSize: Math.max(11, Math.min(18, 28 * hScale)),
                        color: 'rgba(255,255,255,0.9)',
                        lineHeight: '1.4',
                        textAlign: 'center' as const,
                        userSelect: 'none' as const,
                      }}>
                        {point}
                      </div>
                    </Animated.View>
                  ))}
                </div>
              )}
            </Animated.View>
          )}

        </div>

        {/* Orbit Cloud overlay for Q2 */}
        {(pitchStep === 'q2' || pitchStep === 'q2yes') && (
          <OrbitCloud opacity={topicCloudFade} scale={Math.min(hScale, vScale)} containerWidth={vw} />
        )}

        {/* Buttons and overlays — remain absolutely positioned */}
        {pitchDone && pitchStep === 'q1' && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: buttonsFade,
            flexDirection: 'row', justifyContent: 'center', gap: 20,
          }}>
            <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 16, justifyContent: 'center', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 20, justifyContent: 'center', alignItems: 'center' }}>
                <button className="no-btn" onClick={handleNo} aria-label="No, skip this question">No</button>
                <button className="yes-btn" onClick={handleYes} aria-label="Yes, I want to know best prices">Yes</button>
              </div>
              <button
                onClick={() => { setPitchStep('signin'); }}
                aria-label="Skip to sign in"
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 8 }}
              >
                <span style={{ fontFamily: FONTS.regular, fontSize: 14, color: 'rgba(255,255,255,0.45)', textDecoration: 'underline' }}>Skip to sign-in</span>
              </button>
            </div>
          </Animated.View>
        )}

        {/* Q2 Yes/No buttons */}
        {q2Done && pitchStep === 'q2' && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: q2ButtonsFade,
            flexDirection: 'row', justifyContent: 'center', gap: 20,
          }}>
            <div style={{ display: 'flex', gap: 20, justifyContent: 'center', alignItems: 'center' }}>
              <button className="no-btn" onClick={handleQ2No} aria-label="No, skip this question">No</button>
              <button className="yes-btn" onClick={handleQ2Yes} aria-label="Yes, I need help with services">Yes</button>
            </div>
          </Animated.View>
        )}

        {/* Q3 sign-up buttons */}
        {(pitchStep === 'q3' || pitchStep === 'q3yes') && (
          <>
            {q3PointsVisible >= q3Points.length && pitchStep === 'q3' && (
              <Animated.View style={{
                position: 'absolute', bottom: 80, left: 24, right: 24,
                opacity: q3ButtonsFade,
                alignItems: 'center',
              }}>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' as const }}>
                  <button
                    className="social-signin-btn google-btn"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    aria-label="Sign up with Google"
                  >
                    <svg width="20" height="20" viewBox="0 0 48 48">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                    </svg>
                    {loading ? 'Signing up...' : 'Sign up with Google'}
                  </button>
                  {Platform.OS === 'ios' ? (
                    <button
                      className="social-signin-btn apple-btn"
                      onClick={handleAppleSignIn}
                      disabled={loading}
                      aria-label="Sign up with Apple"
                    >
                      <svg width="20" height="24" viewBox="0 0 384 512" fill="#FFFFFF">
                        <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
                      </svg>
                      {loading ? 'Signing up...' : 'Sign up with Apple'}
                    </button>
                  ) : null}
                  <button
                    className="social-signin-btn facebook-btn"
                    onClick={handleFacebookSignIn}
                    disabled={loading}
                    aria-label="Sign up with Facebook"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                    {loading ? 'Signing up...' : 'Sign up with Facebook'}
                  </button>
                </div>
                {error ? (
                  <Text style={{ marginTop: 12, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13, textAlign: 'center' }} accessibilityRole="alert">{error}</Text>
                ) : null}
              </Animated.View>
            )}
          </>
        )}

        {/* ════ SIGN-IN BUTTONS (skip-to-signin / returning user) ════ */}
        {pitchStep === 'signin' && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: signInFade,
            alignItems: 'center',
          }}>
            <Text style={{ fontFamily: FONTS.bold, fontSize: 20, color: '#fff', textAlign: 'center', marginBottom: 24 }}>
              Sign in to get started
            </Text>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' as const }}>
              <button
                className="social-signin-btn google-btn"
                onClick={handleGoogleSignIn}
                disabled={loading}
                aria-label="Sign in with Google"
              >
                <svg width="20" height="20" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                </svg>
                {loading ? 'Signing in...' : 'Sign in with Google'}
              </button>
              {Platform.OS === 'ios' ? (
                <button
                  className="social-signin-btn apple-btn"
                  onClick={handleAppleSignIn}
                  disabled={loading}
                  aria-label="Sign in with Apple"
                >
                  <svg width="20" height="24" viewBox="0 0 384 512" fill="#FFFFFF">
                    <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
                  </svg>
                  {loading ? 'Signing in...' : 'Sign in with Apple'}
                </button>
              ) : null}
              <button
                className="social-signin-btn facebook-btn"
                onClick={handleFacebookSignIn}
                disabled={loading}
                aria-label="Sign in with Facebook"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
                {loading ? 'Signing in...' : 'Sign in with Facebook'}
              </button>
            </div>
            {error ? (
              <Text style={{ marginTop: 12, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13, textAlign: 'center' }} accessibilityRole="alert">{error}</Text>
            ) : null}
          </Animated.View>
        )}
      </Animated.View>

      {/* ════ LOGGING IN ANIMATION ════ */}
      <Animated.View
        accessibilityRole="status"
        aria-live="polite"
        accessibilityLabel={locationPrompt ? 'Location access required' : 'Logging in, please wait'}
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          opacity: loggingInFade,
          justifyContent: 'center', alignItems: 'center',
          pointerEvents: phase === 'loggingIn' ? 'auto' : 'none',
        } as any}
      >
        {locationPrompt ? (
          <View style={{ alignItems: 'center', paddingHorizontal: 32 }}>
            <Text style={{ fontSize: 48, marginBottom: 16 }}>📍</Text>
            <Text style={{ fontFamily: FONTS.bold, fontSize: 20, color: '#fff', textAlign: 'center', marginBottom: 8 }}>
              Location Access Required
            </Text>
            <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 22 }}>
              Please allow location access so we can show you the best prices and services in your area.
            </Text>
          </View>
        ) : (
          <View style={{ width: 48, height: 48 }}>
            <div style={{
              width: 48, height: 48,
              border: '3px solid rgba(255,255,255,0.15)',
              borderTopColor: '#388E3C',
              borderRadius: '50%',
              animation: 'login-spin 0.8s linear infinite',
            } as any} />
            <style>{`@keyframes login-spin { to { transform: rotate(360deg); } }
              @media (prefers-reduced-motion: reduce) { [style*="login-spin"] { animation: none !important; } }`}</style>
          </View>
        )}
      </Animated.View>
    </>
  );
}

// ─── Employee Login Panel ───
function EmployeeLogin({
  visible,
  onBack,
}: {
  visible: boolean;
  onBack: () => void;
}) {
  const auth = useAuth();
  const [step, setStep] = useState<'credentials' | '2fa'>('credentials');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [promptChar, setPromptChar] = useState(0);
  const fadeIn = useRef(new Animated.Value(0)).current;
  const prompt = step === 'credentials' ? 'Employee Access' : 'Enter verification code';

  useEffect(() => {
    if (!visible) return;
    setPromptChar(0);
    fadeIn.setValue(0);
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setPromptChar(i);
      if (i >= prompt.length) {
        clearInterval(interval);
        Animated.timing(fadeIn, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      }
    }, 50);
    return () => clearInterval(interval);
  }, [visible, step]);

  const handleLogin = async () => {
    if (!username || !password) { setError('Enter username and password'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await auth.loginEmployee(username, password);
      setEmployeeId(res.employee_id);
      setStep('2fa');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!code || code.length !== 6) { setError('Enter 6-digit code'); return; }
    setLoading(true);
    setError('');
    try {
      await auth.verifyEmployee2FA(employeeId, code);
      // Auth state updates via context → EmployeeDashboard renders
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!visible) return null;

  return (
    <>
      <Pressable onPress={onBack} style={{ position: 'absolute', top: 16, left: 20, zIndex: 10, minHeight: 44, justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Go back">
        <Text style={{ fontFamily: FONTS.regular, fontSize: 16, color: COLORS.accent }}>← Back</Text>
      </Pressable>

      <div role="heading" aria-level={1} style={{
        position: 'absolute' as const, top: 60, left: 24, right: 24,
        fontFamily: FONTS.bold, fontSize: 32, color: '#FFFFFF',
        userSelect: 'none' as const,
      }}>
        {prompt.slice(0, promptChar)}
      </div>

      {step === 'credentials' ? (
        <>
          <Animated.View style={{ position: 'absolute', bottom: 150, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={username} onChangeText={setUsername} placeholder="Username" accessibilityLabel="Username" type="text" />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', bottom: 90, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={password} onChangeText={setPassword} placeholder="Password" accessibilityLabel="Password" type="password" onSubmit={handleLogin} />
          </Animated.View>
        </>
      ) : (
        <>
          <div role="status" aria-live="polite" style={{
            position: 'absolute' as const, top: 110, left: 24, right: 24,
            fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)',
          }}>
            A 6-digit code was sent to your email
          </div>
          <Animated.View style={{ position: 'absolute', bottom: 90, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={code} onChangeText={setCode} placeholder="000000" accessibilityLabel="6-digit verification code" type="text" onSubmit={handleVerify} />
          </Animated.View>
        </>
      )}

      {error ? (
        <Text accessibilityRole="alert" aria-live="assertive" style={{ position: 'absolute', bottom: 55, left: 24, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13 }}>
          {error}
        </Text>
      ) : null}

      <Animated.View style={{ position: 'absolute', bottom: 20, alignSelf: 'center', opacity: fadeIn }}>
        <GlassmorphicButton
          label={loading ? 'Verifying...' : step === 'credentials' ? 'Login' : 'Verify'}
          onPress={step === 'credentials' ? handleLogin : handleVerify}
        />
      </Animated.View>
    </>
  );
}

// ─── Bouncing Arrow ───
function BouncingArrow() {
  const bounce = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Respect prefers-reduced-motion
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: 10, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(bounce, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View aria-hidden style={{ marginTop: 6, alignItems: 'center', transform: [{ translateY: bounce }] }}>
      <Text aria-hidden style={{ fontSize: 24, color: 'rgba(255, 255, 255, 0.3)', fontFamily: FONTS.regular }}>▼</Text>
    </Animated.View>
  );
}

// ─── Main HomeScreen ───
export default function HomeScreen() {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [webViewport, setWebViewport] = useState({ height: windowHeight, width: windowWidth });
  const viewportHeight = Platform.OS === 'web' ? webViewport.height : windowHeight;
  const viewportWidth = Platform.OS === 'web' ? webViewport.width : windowWidth;
  const isDesktop = Platform.OS === 'web' && viewportWidth > 1024;
  const uiScale = Math.min(viewportWidth / 1024, 1.1);
  const auth = useAuth();

  // Three.js ready gate
  const [threeReady, setThreeReady] = useState(false);
  const appFade = useRef(new Animated.Value(0)).current;

  // Splash screen gate — animations start only after splash lifts
  const [splashGone, setSplashGone] = useState(false);

  // Animation state
  const [headingDone, setHeadingDone] = useState(false);
  const [typingDone, setTypingDone] = useState(false);
  const buttonFade = useRef(new Animated.Value(0)).current;
  const logoFade = useRef(new Animated.Value(0)).current;

  // Navigation state — which screen is showing
  const [currentScreen, setCurrentScreen] = useState<'hero' | 'intake' | 'dashboard'>('hero');

  // Vertical transition between screens
  const translateY = useRef(new Animated.Value(0)).current;

  // Horizontal transition for employee panel
  const translateX = useRef(new Animated.Value(0)).current;
  const [empPanelVisible, setEmpPanelVisible] = useState(false);

  // Top panel (darkmorphism)
  const topPanelTranslateY = useRef(new Animated.Value(-windowHeight)).current;
  const [topPanelVisible, setTopPanelVisible] = useState(false);

  // Precise user location (set by SupportIntake location question)
  const [mapLocation, setMapLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapZoom, setMapZoom] = useState(11);
  const [mapTilt, setMapTilt] = useState(0);
  const [mapBlurVisible, setMapBlurVisible] = useState(true);
  const [showClientTabs, setShowClientTabs] = useState(false);
  const intakeFade = useRef(new Animated.Value(1)).current;

  // Secret combo trackers
  const quadrantProgressRef = useRef(0);
  const topPanelProgressRef = useRef(0);

  // Location gate state for returning clients
  const [returningLocationPrompt, setReturningLocationPrompt] = useState(false);
  const locationGateCompleteRef = useRef(false);
  const splashLiftedRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const updateViewport = () => {
      const viewport = window.visualViewport;
      setWebViewport({
        height: viewport ? viewport.height : window.innerHeight,
        width: viewport ? viewport.width : window.innerWidth,
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('scroll', updateViewport);

    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('scroll', updateViewport);
    };
  }, [windowHeight, windowWidth]);

  useEffect(() => {
    if (!topPanelVisible) {
      topPanelTranslateY.setValue(-viewportHeight);
    }
  }, [topPanelTranslateY, topPanelVisible, viewportHeight]);

  // Helper: lift splash screen immediately (without waiting for Three.js)
  const liftSplash = useCallback(() => {
    if (splashLiftedRef.current) return;
    splashLiftedRef.current = true;
    appFade.setValue(1);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const splash = document.getElementById('splash');
      if (splash) {
        splash.style.opacity = '0';
        setTimeout(() => { splash.remove(); setSplashGone(true); }, 500);
      } else {
        setSplashGone(true);
      }
    } else {
      setSplashGone(true);
    }
  }, []);

  // If user is logged in, show appropriate screen
  useEffect(() => {
    if (auth.isLoading) return;
    if (!auth.user) {
      // User logged out — reset everything and go back to hero
      locationGateCompleteRef.current = false;
      setShowClientTabs(false);
      setMapBlurVisible(true);
      intakeFade.setValue(1);
      translateY.setValue(0);
      setCurrentScreen('hero');
      return;
    }

    if (auth.userType === 'employee') {
      setCurrentScreen('dashboard');
      liftSplash();
    } else if (auth.userType === 'client') {
      // Skip if dashboard is already showing (location gate already passed)
      if (locationGateCompleteRef.current) return;

      // Returning client — skip hero/pitch, go to Screen 2
      translateY.setValue(-viewportHeight);
      setCurrentScreen('intake');
      intakeFade.setValue(0);

      const savedLat = auth.user.latitude != null ? Number(auth.user.latitude) : null;
      const savedLng = auth.user.longitude != null ? Number(auth.user.longitude) : null;
      if (savedLat != null && savedLng != null && !isNaN(savedLat) && !isNaN(savedLng)) {
        // Has saved location — show dashboard directly
        const loc = { lat: savedLat, lng: savedLng };
        setMapLocation(loc);
        setMapZoom(15);
        setMapTilt(45);
        setShowClientTabs(true);
        setMapBlurVisible(false);
        locationGateCompleteRef.current = true;
        liftSplash();
      } else {
        // No saved location — request geolocation, but proceed regardless
        setMapBlurVisible(true);
        setReturningLocationPrompt(true);
        const proceedWithoutLocation = () => {
          setReturningLocationPrompt(false);
          setMapBlurVisible(false);
          setShowClientTabs(true);
          locationGateCompleteRef.current = true;
          liftSplash();
        };
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              setMapLocation(loc);
              setMapZoom(15);
              setMapTilt(45);
              auth.updateUserLocation(loc.lat, loc.lng);
              setReturningLocationPrompt(false);
              setMapBlurVisible(false);
              setShowClientTabs(true);
              locationGateCompleteRef.current = true;
              liftSplash();
            },
            () => {
              // Denied — proceed to dashboard without location (degraded mode)
              proceedWithoutLocation();
            },
            { enableHighAccuracy: true, timeout: 15000 }
          );
        } else {
          // No geolocation API — proceed without location
          proceedWithoutLocation();
        }
      }
    }
  }, [auth.user, auth.userType, auth.isLoading, intakeFade, liftSplash, translateY, viewportHeight]);

  // Fade in app once Three.js is ready — lift splash, then start animations
  useEffect(() => {
    if (threeReady) {
      liftSplash();
    }
  }, [threeReady]);

  // Show button after typing completes
  useEffect(() => {
    if (typingDone) {
      Animated.timing(buttonFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      Animated.timing(logoFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }
  }, [typingDone]);

  const animateToScreen = useCallback((screen: 'hero' | 'intake' | 'dashboard', yOffset: number) => {
    Animated.timing(translateY, {
      toValue: yOffset,
      duration: 700,
      useNativeDriver: true,
    }).start(() => setCurrentScreen(screen));
  }, [translateY]);

  const handleHelpPress = () => {
    animateToScreen('intake', -viewportHeight);
  };

  const handleIntakeComplete = (location?: { lat: number; lng: number } | null) => {
    // Fade out intake elements, remove blur, zoom map, show client tabs
    Animated.timing(intakeFade, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => {
      setMapBlurVisible(false);
      if (location) {
        setMapLocation(location);
        setMapZoom(15);
        setMapTilt(45);
        auth.updateUserLocation(location.lat, location.lng);
      }
      setShowClientTabs(true);
      locationGateCompleteRef.current = true;
    });
  };

  const handleBackToHero = () => {
    animateToScreen('hero', 0);
  };

  // Top panel
  const handleOpenTopPanel = () => {
    setTopPanelVisible(true);
    Animated.timing(topPanelTranslateY, {
      toValue: 0,
      duration: 600,
      useNativeDriver: true,
    }).start();
  };

  const handleCloseTopPanel = () => {
    Animated.timing(topPanelTranslateY, {
      toValue: -viewportHeight,
      duration: 600,
      useNativeDriver: true,
    }).start(() => setTopPanelVisible(false));
  };

  // Employee panel
  const handleOpenEmpPanel = () => {
    setEmpPanelVisible(true);
    Animated.timing(translateX, {
      toValue: -viewportWidth,
      duration: 700,
      useNativeDriver: true,
    }).start();
  };

  const handleCloseEmpPanel = () => {
    Animated.timing(translateX, {
      toValue: 0,
      duration: 700,
      useNativeDriver: true,
    }).start(() => setEmpPanelVisible(false));
  };

  // Escape key to close overlays (WCAG 2.1.2)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (empPanelVisible) { handleCloseEmpPanel(); return; }
      if (topPanelVisible) { handleCloseTopPanel(); return; }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [empPanelVisible, topPanelVisible]);

  const handleScreen1Press = (e: any) => {
    const { pageX, pageY } = e.nativeEvent;
    const isLeft = pageX < viewportWidth / 2;
    const isTop = pageY < viewportHeight / 2;

    let quadrant: string;
    if (isTop && isLeft) quadrant = 'TL';
    else if (isTop && !isLeft) quadrant = 'TR';
    else if (!isTop && !isLeft) quadrant = 'BR';
    else quadrant = 'BL';

    // Employee panel combo: TL → TR → BR → BL
    if (quadrant === EMP_PANEL_SEQUENCE[quadrantProgressRef.current]) {
      quadrantProgressRef.current += 1;
      if (quadrantProgressRef.current >= EMP_PANEL_SEQUENCE.length) {
        quadrantProgressRef.current = 0;
        handleOpenEmpPanel();
      }
    } else {
      quadrantProgressRef.current = 0;
    }

    // Top panel combo: TL → BL → BR → TR
    if (quadrant === TOP_PANEL_SEQUENCE[topPanelProgressRef.current]) {
      topPanelProgressRef.current += 1;
      if (topPanelProgressRef.current >= TOP_PANEL_SEQUENCE.length) {
        topPanelProgressRef.current = 0;
        handleOpenTopPanel();
      }
    } else {
      topPanelProgressRef.current = 0;
    }
  };

  // ─── If authenticated employee, show dashboard directly ───
  if (auth.user && auth.userType === 'employee' && currentScreen === 'dashboard') {
    return <EmployeeDashboard />;
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Top Panel overlay */}
      <Animated.View style={[
        styles.topPanelOverlay,
        { width: viewportWidth, height: viewportHeight, transform: [{ translateY: topPanelTranslateY }] },
      ]}>
        {topPanelVisible && <DarkmorphismShowcase onBackDown={handleCloseTopPanel} />}
      </Animated.View>

      {/* Main horizontal container (screens + employee panel) */}
      <Animated.View style={[
        styles.outerContainer,
        { width: viewportWidth * 2, height: viewportHeight, transform: [{ translateX }] },
      ]}>
        {/* Left column: vertical screen stack */}
        <View style={{ width: viewportWidth, height: viewportHeight, overflow: 'hidden' as const }}>
          <Animated.View style={{
            width: viewportWidth,
            height: viewportHeight * 3,
            transform: [{ translateY }],
          }}>
            {/* ====== SCREEN 1 — Hero/Splash ====== */}
            <Pressable
              style={[styles.screen1, { width: viewportWidth, height: viewportHeight }]}
              onPress={handleScreen1Press}
              accessible={false}
            >
              <ThreeBackground onReady={() => setThreeReady(true)} paused={currentScreen !== 'hero'} />
              <Animated.View style={[styles.screen1Content, { opacity: appFade, paddingBottom: viewportWidth < 600 ? '5%' : viewportWidth > 1024 ? '5%' : '13.5%' }]}>
                <FlagHeading onFadeComplete={() => setHeadingDone(true)} scale={uiScale} />
                <View style={styles.subtitleContainer}>
                  <TypewriterText
                    text="As Soon As Possible"
                    delay={300}
                    speed={60}
                    scale={uiScale}
                    started={splashGone && headingDone}
                    onComplete={() => setTypingDone(true)}
                  />
                  <View style={{ alignItems: 'center', marginTop: viewportWidth < 600 ? 4 : 6, opacity: typingDone ? 1 : 0 }}>
                    <Text style={{ fontFamily: FONTS.regular, fontSize: Math.max(14, 22 * uiScale), color: 'rgba(255,255,255,0.95)', letterSpacing: 1 }}>
                      At the{' '}
                      <Text style={{ fontFamily: FONTS.bold, color: 'rgba(255,255,255,0.95)', textDecorationLine: 'underline', textDecorationColor: '#0052B4', textDecorationStyle: 'solid', textUnderlineOffset: 4, textDecorationThickness: 3 } as any}>
                        Best Price
                      </Text>
                    </Text>
                  </View>
                </View>
                {isMobileDevice && (
                <Animated.View style={[styles.storeLogos, { opacity: logoFade, gap: 36 * uiScale, marginTop: 30 * uiScale }]}>
                    <Pressable onPress={() => {
                      const ua = navigator.userAgent || '';
                      if (/iPhone|iPad|iPod/.test(ua)) {
                        window.open('https://apps.apple.com/app/asap/id0000000000', '_blank');
                      } else {
                        handleHelpPress();
                      }
                    }} style={{ cursor: 'pointer' } as any}>
                      <svg aria-label="Download on the App Store" viewBox="0 0 384 512" width={66 * uiScale} height={66 * uiScale} fill="rgba(255,255,255,0.5)"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>
                    </Pressable>
                    <Pressable onPress={() => {
                      const ua = navigator.userAgent || '';
                      if (/Android/.test(ua)) {
                        window.open('https://play.google.com/store/apps/details?id=com.asap.app', '_blank');
                      } else {
                        handleHelpPress();
                      }
                    }} style={{ cursor: 'pointer' } as any}>
                      <svg aria-label="Get it on Google Play" viewBox="0 0 24 24" width={66 * uiScale} height={66 * uiScale} fill="rgba(255,255,255,0.5)"><path d="M6 18c0 .55.45 1 1 1h1v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h2v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8C2.67 8 2 8.67 2 9.5v7c0 .83.67 1.5 1.5 1.5S5 17.33 5 16.5v-7C5 8.67 4.33 8 3.5 8zm17 0c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zm-4.97-5.84l1.3-1.3c.2-.2.2-.51 0-.71-.2-.2-.51-.2-.71 0l-1.48 1.48A5.84 5.84 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15c-.2-.2-.51-.2-.71 0-.2.2-.2.51 0 .71l1.31 1.31A5.983 5.983 0 0 0 6 7h12c0-2.21-1.2-4.15-2.97-5.18-.15-.09-.17-.26-.5.16zM10 5H9V4h1v1zm5 0h-1V4h1v1z"/></svg>
                    </Pressable>
                  </Animated.View>
                )}
              </Animated.View>
              {(
                <Animated.View style={[styles.buttonContainer, { opacity: buttonFade }]}>
                  <GlassmorphicButton label="Dive In" onPress={handleHelpPress} />
                  <BouncingArrow />
                  {__DEV__ && (
                    <Pressable
                      onPress={async () => {
                        try {
                          await auth.testLogin('testuser', 'testpass');
                        } catch {}
                      }}
                      style={{ marginTop: 12, paddingVertical: 8, paddingHorizontal: 16 }}
                      accessibilityRole="button"
                      accessibilityLabel="Test login"
                    >
                      <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: 'rgba(255,255,255,0.35)', textAlign: 'center' }}>Test Login</Text>
                    </Pressable>
                  )}
                </Animated.View>
              )}
            </Pressable>

            {/* ====== SCREEN 2 — Support Intake + Account Creation ====== */}
            <View style={[styles.screen2, { width: viewportWidth, height: viewportHeight }]}>
              {/* Dark map background */}
              {Platform.OS === 'web' && (
                <div style={{
                  position: 'absolute' as const, inset: 0, zIndex: 0,
                }}>
                  <Screen2Map location={mapLocation} zoom={mapZoom} tilt={mapTilt} interactive={showClientTabs} />
                  <div style={{
                    position: 'absolute' as const, inset: 0,
                    background: 'rgba(33, 33, 33, 0.82)',
                    backdropFilter: 'blur(2px)',
                    WebkitBackdropFilter: 'blur(2px)',
                    transition: 'opacity 0.8s ease',
                    opacity: mapBlurVisible ? 1 : 0,
                    pointerEvents: mapBlurVisible ? 'auto' as const : 'none' as const,
                  }} />
                </div>
              )}
              <Animated.View style={{ position: 'absolute' as any, inset: 0, zIndex: 1, opacity: intakeFade }}>
                <SupportIntake
                  visible={currentScreen === 'intake'}
                  onComplete={handleIntakeComplete}
                  onBack={handleBackToHero}
                  onLocationUpdate={setMapLocation}
                  skipToSignIn={!!(typeof localStorage !== 'undefined' && localStorage.getItem('asap_visited'))}
                />
              </Animated.View>
              {showClientTabs && (
                <View style={{ position: 'absolute' as any, inset: 0, zIndex: 2 }}>
                  <ClientDashboard />
                </View>
              )}
              {returningLocationPrompt && (
                <View style={{ position: 'absolute' as any, inset: 0, zIndex: 3, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(33, 33, 33, 0.92)' }}>
                  <Text style={{ fontSize: 48, marginBottom: 16 }}>📍</Text>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 20, color: '#fff', textAlign: 'center', marginBottom: 8 }}>
                    Location Access Required
                  </Text>
                  <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 22, paddingHorizontal: 32 }}>
                    Please allow location access so we can show you the best prices and services in your area.
                  </Text>
                </View>
              )}
            </View>

            {/* ====== SCREEN 3 — (reserved) ====== */}
            <View style={[styles.screen2, { width: viewportWidth, height: viewportHeight }]} />
          </Animated.View>
        </View>

        {/* ====== PANEL 1 — Employee Login ====== */}
        <View style={[styles.empPanel, { width: viewportWidth, height: viewportHeight }]}>
          <EmployeeLogin visible={empPanelVisible} onBack={handleCloseEmpPanel} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
  outerContainer: {
    flexDirection: 'row',
  },
  topPanelOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 100,
    backgroundColor: '#3a3a3a',
  },
  screen1: {
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screen1Content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtitleContainer: {
    marginTop: -18,
    minHeight: 0,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
  },
  screen2: {
    backgroundColor: COLORS.backgroundLight,
  },
  empPanel: {
    backgroundColor: COLORS.background,
  },
  storeLogos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
