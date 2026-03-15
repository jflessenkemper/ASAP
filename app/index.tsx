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
import BottomInput from '../components/BottomInput';
import ClientDashboard from '../components/ClientDashboard';
import EmployeeDashboard from '../components/EmployeeDashboard';
import { useAuth } from '../contexts/AuthContext';
import * as api from '../services/api';
import { COLORS, FONTS } from '../constants/theme';

const QUADRANT_SEQUENCE = ['TL', 'TR', 'BR', 'BL'] as const;
const TOP_PANEL_SEQUENCE = ['TL', 'BL', 'BR', 'TR'] as const;

// ─── Screen 2: Pitch + Account Creation (merged with fade) ───
type AccountField = 'firstName' | 'lastName' | 'email' | 'phone' | 'done';
const FIELD_PROMPTS: Record<string, string> = {
  firstName: 'What is your First Name?',
  lastName: 'What is your Last Name?',
  email: 'What is your Email Address?',
  phone: 'What is your Mobile Phone Number?',
};
const FIELD_ORDER: AccountField[] = ['firstName', 'lastName', 'email', 'phone'];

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

// ─── 3D Orbit Cloud: flat horizontal rings viewed from above ───
const ORBIT_TILT = 72; // degrees — shared tilt so all rings are in the same horizontal plane
const ORBIT_RINGS = [
  {
    // Ring 1: major job categories
    items: ['💻 Tech Support','🚗 Car Servicing','🌿 Gardening','🔧 Plumbing','⚡ Electrical','🏠 Cleaning'],
    radius: 115, period: 24, fontSize: 16, baseOpacity: 1.0,
    color: 'rgba(255,255,255,0.9)', bg: 'rgba(255,255,255,0.10)',
    border: 'rgba(255,255,255,0.18)', pad: '6px 14px', br: 12,
  },
  {
    // Ring 2: specific jobs within those categories
    items: ['PC Repair','Battery Replace','Tree Trimming','Tap Repair','Light Install','Deep Clean','Wall Touch-up','Furniture Assembly','Appliance Fix','Brake Service','Hedge Cutting'],
    radius: 200, period: -36, fontSize: 14, baseOpacity: 0.75,
    color: 'rgba(255,255,255,0.7)', bg: 'rgba(255,255,255,0.07)',
    border: 'rgba(255,255,255,0.12)', pad: '5px 12px', br: 10,
  },
  {
    // Ring 3: more specific sub-jobs
    items: ['Wi-Fi Setup','Tyre Change','Lawn Mowing','Drain Unblock','Rewiring','Window Wash','Deck Staining','Heavy Lifting','Door Hinge Fix','TV Mounting','Gutter Clean','Pest Control','Oil Change','Fence Repair','Oven Clean','Sprinkler Install','Tile Grouting','Pressure Wash'],
    radius: 280, period: 50, fontSize: 12, baseOpacity: 0.5,
    color: 'rgba(255,255,255,0.5)', bg: 'rgba(255,255,255,0.05)',
    border: 'rgba(255,255,255,0.09)', pad: '4px 10px', br: 8,
  },
];

const OrbitCloud = React.memo(function OrbitCloud({ opacity, scale = 1, accentColor = '#4CAF50' }: { opacity: Animated.Value; scale?: number; accentColor?: string }) {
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

  // Pre-allocated cache arrays — avoids heap allocations in the animation loop.
  // Sub-pixel precision (×10) for smooth motion without shaking.
  const prevX = useRef(new Int32Array(labelCount)).current;
  const prevY = useRef(new Int32Array(labelCount)).current;
  const prevS = useRef(new Uint16Array(labelCount)).current;  // depthScale × 100
  const prevO = useRef(new Uint8Array(labelCount)).current;   // opacity × 100
  const prevZ = useRef(new Int8Array(labelCount)).current;

  useEffect(() => {
    startTimeRef.current = performance.now();
    const labels = labelsRef.current;
    let lastFrame = 0;

    const animate = (now: number) => {
      // Throttle to ~30fps
      if (now - lastFrame < 32) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }
      lastFrame = now;

      const elapsed = (now - startTimeRef.current) / 1000;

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

          // Sub-pixel precision (1 decimal place) to eliminate shaking.
          // ×10 rounding gives 0.1px resolution — smooth enough, low GC.
          const rx = (screenX * 10 + 0.5) | 0;
          const ry = (screenY * 10 + 0.5) | 0;
          const rs = (depthScale * 100 + 0.5) | 0;
          const ro = (depthOpacity * 100 + 0.5) | 0;

          if (prevX[labelIdx] !== rx || prevY[labelIdx] !== ry || prevS[labelIdx] !== rs) {
            prevX[labelIdx] = rx;
            prevY[labelIdx] = ry;
            prevS[labelIdx] = rs;
            el.style.transform = 'translate(-50%,-50%) translate(' + (rx / 10) + 'px,' + (ry / 10) + 'px) scale(' + (rs / 100) + ')';
          }

          if (prevO[labelIdx] !== ro) {
            prevO[labelIdx] = ro;
            el.style.opacity = (ro / 100) as unknown as string;
          }

          const zNorm = depth / maxD;
          const newZ = zNorm < 0
            ? Math.round(60 + (-zNorm) * 39)
            : Math.round(40 - zNorm * 39);
          if (prevZ[labelIdx] !== newZ) {
            prevZ[labelIdx] = newZ;
            el.style.zIndex = newZ as unknown as string;
          }

          labelIdx++;
        }
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  let refIdx = 0;

  const size = 660 * scale;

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
          fontFamily: FONTS.bold, fontSize: 18, color: '#FFFFFF',
          backgroundColor: accentColor,
          border: `2px solid ${accentColor}`,
          borderRadius: 18, padding: '7px 20px',
          whiteSpace: 'nowrap' as const,
          zIndex: 50,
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
}: {
  visible: boolean;
  onComplete: () => void;
  onBack: () => void;
}) {
  const auth = useAuth();
  const { height: vh, width: vw } = useWindowDimensions();
  // Scale factor for responsive layout (baseline: 900px tall, 600px wide)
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
  const pitchText = 'Would you like to know the best prices on Fuel ⛽, Food 🍔, Goods 📦, and Services 🔧 in your local area?';

  // ── Multi-question pitch flow ──
  const [pitchStep, setPitchStep] = useState<'q1' | 'q1yes' | 'q2' | 'q2yes' | 'q3' | 'q3yes' | 'signup'>('q1');
  const q2Text = 'Do you need assistance now or in the future with...';
  const q3Text = 'Sounds like you need an ASAP Account...';
  const [q2CharIndex, setQ2CharIndex] = useState(0);
  const [q2Done, setQ2Done] = useState(false);
  const [q3CharIndex, setQ3CharIndex] = useState(0);
  const [q3Done, setQ3Done] = useState(false);
  const q1Fade = useRef(new Animated.Value(1)).current;
  const mapFade = useRef(new Animated.Value(0)).current;
  const q2ButtonsFade = useRef(new Animated.Value(0)).current;
  const topicCloudFade = useRef(new Animated.Value(0)).current;
  const q3ButtonFade = useRef(new Animated.Value(0)).current;
  const q2Fade = useRef(new Animated.Value(0)).current;
  const q3Fade = useRef(new Animated.Value(0)).current;
  const signupInputFade = useRef(new Animated.Value(0)).current;
  const signupSendColor = useRef(new Animated.Value(0)).current;
  const [signupValue, setSignupValue] = useState('');

  // ── Referral flow state ──
  const referralAskText = 'Were you Referred by someone?';
  const referralCodeText = 'Enter your 8-digit Referral Code';
  const [referralStep, setReferralStep] = useState<'asking' | 'code' | null>(null);
  const [referralCode, setReferralCode] = useState('');
  const [referralCharIndex, setReferralCharIndex] = useState(0);
  const [referralDone, setReferralDone] = useState(false);
  const referralButtonsFade = useRef(new Animated.Value(0)).current;
  const referralCodeFade = useRef(new Animated.Value(0)).current;

  // ── Phase: 'pitch' or 'account' or 'login' or 'loggingIn' ──
  const [phase, setPhase] = useState<'pitch' | 'account' | 'login' | 'loggingIn'>('pitch');
  const pitchFade = useRef(new Animated.Value(1)).current;
  const accountFade = useRef(new Animated.Value(0)).current;
  const loggingInFade = useRef(new Animated.Value(0)).current;

  // ── Account creation state ──
  const [currentField, setCurrentField] = useState<AccountField>('firstName');
  const [promptCharIndex, setPromptCharIndex] = useState(0);
  const [promptDone, setPromptDone] = useState(false);
  const [acctValues, setAcctValues] = useState({
    firstName: '', lastName: '', email: '', phone: '',
  });
  const [error, setError] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [loggingInDots, setLoggingInDots] = useState('');

  const currentPrompt = FIELD_PROMPTS[currentField] || '';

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
    q2ButtonsFade.setValue(0);
    q3ButtonFade.setValue(0);
    q1Fade.setValue(1);
    mapFade.setValue(0);
    q2Fade.setValue(0);
    q3Fade.setValue(0);
    topicCloudFade.setValue(0);
    signupInputFade.setValue(0);
    signupSendColor.setValue(0);
    setSignupValue('');
    setReferralStep(null);
    setReferralCode('');
    setReferralCharIndex(0);
    setReferralDone(false);
    referralButtonsFade.setValue(0);
    referralCodeFade.setValue(0);
    pitchFade.setValue(1);
    onBack();
  }, [onBack]);

  // ── Greeting typewriter ──
  useEffect(() => {
    if (!visible) return;
    setCharIndex(0);
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setCharIndex(i);
      if (i >= totalLength) { clearInterval(interval); setGreetingDone(true); }
    }, 80);
    return () => clearInterval(interval);
  }, [visible]);

  // ── Pitch typewriter ──
  useEffect(() => {
    if (!greetingDone) return;
    const delay = setTimeout(() => {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setPitchCharIndex(i);
        if (i >= pitchText.length) { clearInterval(interval); setPitchDone(true); }
      }, 45);
      return () => clearInterval(interval);
    }, 400);
    return () => clearTimeout(delay);
  }, [greetingDone]);

  // ── Request location after Q1 finishes typing ──
  useEffect(() => {
    if (!pitchDone || pitchStep !== 'q1') return;
    // Show buttons immediately
    Animated.timing(buttonsFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    // Request geolocation — map only appears once we have a position
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}, // denied — don't show map
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      // Native: use expo-location
      (async () => {
        try {
          const ExpoLocation = await import('expo-location');
          const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const loc = await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Balanced });
            setUserLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
          }
        } catch {
          // denied or error — don't show map
        }
      })();
    }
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
    const delay = setTimeout(() => {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setQ2CharIndex(i);
        if (i >= q2Text.length) {
          clearInterval(interval);
          setQ2Done(true);
        }
      }, 45);
      return () => clearInterval(interval);
    }, 300);
    return () => clearTimeout(delay);
  }, [pitchStep]);

  // ── Show Q2 buttons + topic cloud ──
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
    q3ButtonFade.setValue(0);
    Animated.timing(q3Fade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    const delay = setTimeout(() => {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setQ3CharIndex(i);
        if (i >= q3Text.length) {
          clearInterval(interval);
          setQ3Done(true);
        }
      }, 45);
      return () => clearInterval(interval);
    }, 300);
    return () => clearTimeout(delay);
  }, [pitchStep]);

  // ── Show Q3 button ──
  useEffect(() => {
    if (!q3Done) return;
    Animated.timing(q3ButtonFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [q3Done]);

  // ── Handle Q1 Yes → show "Yes" text, fade out Q1 + map, then Q2 in same spot ──
  const handleYes = () => {
    setPitchStep('q1yes');
    Animated.timing(buttonsFade, { toValue: 0, duration: 400, useNativeDriver: true }).start();
    // After a beat showing "Yes", fade out Q1 text + map then bring in Q2
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(q1Fade, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(mapFade, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start(() => {
        setPitchStep('q2');
      });
    }, 800);
  };

  // ── Handle Q1 No → reset and go back ──
  const handleNo = () => {
    resetPitch();
  };

  // ── Handle Q2 Yes → show "Yes", fade out Q2 + cloud, then Q3 ──
  const handleQ2Yes = () => {
    setPitchStep('q2yes');
    Animated.parallel([
      Animated.timing(q2ButtonsFade, { toValue: 0, duration: 400, useNativeDriver: true }),
      Animated.timing(topicCloudFade, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start(() => {
      setTimeout(() => {
        Animated.timing(q2Fade, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
          setPitchStep('q3');
        });
      }, 600);
    });
  };

  // ── Handle Q2 No → reset and go back ──
  const handleQ2No = () => {
    resetPitch();
  };

  // ── Handle Q3 "Yes" → fade out Q3, show signup input ──
  const handleYesPlease = () => {
    Animated.parallel([
      Animated.timing(q3ButtonFade, { toValue: 0, duration: 400, useNativeDriver: true }),
      Animated.timing(q3Fade, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => {
      setPitchStep('signup');
      setCurrentField('firstName');
      setPromptCharIndex(0);
      setPromptDone(false);
    });
  };

  // ── Handle Q3 "No" → reset ──
  const handleQ3No = () => {
    resetPitch();
  };

  // ── Account creation typewriter (signup phase) ──
  useEffect(() => {
    if (pitchStep !== 'signup' || currentField === 'done') return;
    setPromptCharIndex(0);
    setPromptDone(false);
    signupSendColor.setValue(0);
    setSignupValue('');
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setPromptCharIndex(i);
      if (i >= currentPrompt.length) {
        clearInterval(interval);
        setPromptDone(true);
      }
    }, 45);
    return () => clearInterval(interval);
  }, [pitchStep === 'signup' ? currentField : null]);

  useEffect(() => {
    if (promptDone && pitchStep === 'signup') {
      Animated.timing(signupInputFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }
  }, [promptDone, pitchStep]);

  // ── Animate send button color when user types ──
  useEffect(() => {
    if (pitchStep !== 'signup') return;
    Animated.timing(signupSendColor, {
      toValue: signupValue.trim().length > 0 ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [signupValue, pitchStep]);

  const handleSignupSubmit = () => {
    const val = signupValue.trim();
    if (!val) return;
    const field = currentField as keyof typeof acctValues;
    if (currentField === 'email' && !/\S+@\S+\.\S+/.test(val)) { setError('Please enter a valid email'); return; }
    setError('');
    const updated = { ...acctValues, [field]: val };
    setAcctValues(updated);
    const idx = FIELD_ORDER.indexOf(currentField as AccountField);
    if (idx < FIELD_ORDER.length - 1) {
      setCurrentField(FIELD_ORDER[idx + 1]);
    } else {
      // After last field (phone), show referral question
      setCurrentField('done');
      setReferralStep('asking');
    }
  };

  const handleRegisterWithValues = async (values: typeof acctValues) => {
    // Fade everything including greeting
    Animated.timing(pitchFade, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
      setPhase('loggingIn');
      Animated.timing(loggingInFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    });

    setLoading(true);
    setError('');
    try {
      let latitude: number | undefined;
      let longitude: number | undefined;
      if (userLocation) {
        latitude = userLocation.lat;
        longitude = userLocation.lng;
      }
      // Generate a secure random password (user will use email-based recovery)
      const pwChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
      const pwBytes = crypto.getRandomValues(new Uint8Array(16));
      const password = Array.from(pwBytes, b => pwChars[b % pwChars.length]).join('');

      await auth.registerClient({
        first_name: values.firstName,
        last_name: values.lastName,
        email: values.email,
        phone: values.phone,
        password,
        latitude,
        longitude,
      });
      // Registration succeeded — loggingIn effect timer will call onComplete()
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
      // Restore UI on failure
      setPhase('pitch');
      Animated.timing(pitchFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      Animated.timing(loggingInFade, { toValue: 0, duration: 300, useNativeDriver: true }).start();
    }
  };

  // ── Referral handlers ──
  const handleReferralNo = () => {
    Animated.timing(referralButtonsFade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
      handleRegisterWithValues(acctValues);
    });
  };

  const handleReferralYes = () => {
    Animated.timing(referralButtonsFade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
      setReferralStep('code');
    });
  };

  // ── Referral question typewriter ──
  useEffect(() => {
    if (referralStep !== 'asking') return;
    setReferralCharIndex(0);
    setReferralDone(false);
    referralButtonsFade.setValue(0);
    const text = referralAskText;
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setReferralCharIndex(i);
      if (i >= text.length) { clearInterval(interval); setReferralDone(true); }
    }, 45);
    return () => clearInterval(interval);
  }, [referralStep]);

  // ── Show referral buttons after typewriter ──
  useEffect(() => {
    if (referralStep !== 'asking' || !referralDone) return;
    Animated.timing(referralButtonsFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [referralDone, referralStep]);

  // ── Referral code typewriter ──
  useEffect(() => {
    if (referralStep !== 'code') return;
    setReferralCharIndex(0);
    setReferralDone(false);
    referralCodeFade.setValue(0);
    setReferralCode('');
    const text = referralCodeText;
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setReferralCharIndex(i);
      if (i >= text.length) { clearInterval(interval); setReferralDone(true); }
    }, 45);
    return () => clearInterval(interval);
  }, [referralStep]);

  // ── Show referral code input after typewriter ──
  useEffect(() => {
    if (referralStep !== 'code' || !referralDone) return;
    Animated.timing(referralCodeFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [referralDone, referralStep]);

  // ── Auto-submit when 8 digits entered ──
  useEffect(() => {
    if (referralStep !== 'code' || referralCode.length !== 8) return;
    const timer = setTimeout(() => {
      handleRegisterWithValues(acctValues);
    }, 500);
    return () => clearTimeout(timer);
  }, [referralCode, referralStep]);

  // ── "Logging in" animation ──
  useEffect(() => {
    if (phase !== 'loggingIn') return;
    let count = 0;
    const interval = setInterval(() => {
      count = (count + 1) % 4;
      setLoggingInDots('.'.repeat(count));
    }, 500);
    const timeout = setTimeout(() => {
      clearInterval(interval);
      onComplete();
    }, 2500);
    return () => { clearInterval(interval); clearTimeout(timeout); };
  }, [phase]);



  const handleLogin = async () => {
    if (!loginEmail || !loginPassword) { setError('Enter email and password'); return; }
    setLoading(true);
    setError('');
    try {
      await auth.loginClient(loginEmail, loginPassword);
      Animated.timing(accountFade, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        setPhase('loggingIn');
        Animated.timing(loggingInFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      });
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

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
          background: rgba(76, 175, 80, 0.5);
          border: 1px solid rgba(76, 175, 80, 0.7);
          border-radius: 10px;
          color: rgba(255, 255, 255, 0.9);
          font-family: ${FONTS.regular};
          font-size: 22px;
          letter-spacing: 2px;
          cursor: pointer;
          overflow: hidden;
          transition: background 0.2s;
        }
        .yes-btn:hover { background: rgba(76, 175, 80, 0.65); }
        .yes-btn::after {
          content: '';
          position: absolute;
          top: 0; left: 0; width: 50%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent);
          transform: translateX(-200%);
          animation: shimmer 5s infinite;
        }
        .yes-please-btn {
          position: relative;
          padding: 18px 60px;
          background: rgba(76, 175, 80, 0.5);
          border: 1px solid rgba(76, 175, 80, 0.7);
          border-radius: 12px;
          color: rgba(255, 255, 255, 0.95);
          font-family: ${FONTS.bold};
          font-size: 24px;
          letter-spacing: 2px;
          cursor: pointer;
          overflow: hidden;
          transition: background 0.2s;
        }
        .yes-please-btn:hover { background: rgba(76, 175, 80, 0.7); }
        .yes-please-btn::after {
          content: '';
          position: absolute;
          top: 0; left: 0; width: 50%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent);
          transform: translateX(-200%);
          animation: shimmer 5s infinite;
        }
        @keyframes shimmer { 100% { transform: translateX(300%); } }
        .no-btn {
          padding: 10px 28px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 8px;
          color: rgba(255, 255, 255, 0.5);
          font-family: ${FONTS.regular};
          font-size: 16px;
          letter-spacing: 1px;
          cursor: pointer;
          transition: background 0.2s;
        }
        .no-btn:hover { background: rgba(255, 255, 255, 0.1); }
        .referral-btn {
          position: relative;
          padding: 16px 52px;
          background: rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 10px;
          color: rgba(255, 255, 255, 0.9);
          font-family: ${FONTS.regular};
          font-size: 22px;
          letter-spacing: 2px;
          cursor: pointer;
          overflow: hidden;
          transition: background 0.2s;
        }
        .referral-btn:hover { background: rgba(255, 255, 255, 0.14); }
        .referral-btn::after {
          content: '';
          position: absolute;
          top: 0; left: -100%; width: 50%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.12), transparent);
          animation: glass-shine-ref 8s ease-in-out infinite;
        }
        @keyframes glass-shine-ref {
          0% { left: -100%; }
          100% { left: 200%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .yes-btn::after, .yes-please-btn::after, .referral-btn::after { animation: none; }
          .yes-btn, .yes-please-btn, .no-btn, .referral-btn { transition: none; }
          @keyframes glass-shine-ref { 0%, 100% { left: -100%; } }
        }
      `}</style>

      {/* ════ PITCH PHASE ════ */}
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: pitchFade, pointerEvents: phase === 'pitch' ? 'auto' : 'none' } as any}>

        {/* Greeting + question flow container — questions sit below the greeting */}
        <div style={{
          paddingTop: '5%', paddingLeft: 24, paddingRight: 24,
        }}>
          <div style={{
            fontFamily: FONTS.bold, fontSize: Math.max(32, 64 * vScale), fontWeight: 700,
            color: '#FFFFFF', userSelect: 'none' as const,
            textAlign: 'center' as const,
          }} role="heading" aria-level={1}>
            {fullText.slice(0, whiteChars)}
            <span className={gradientClass}>{coloredText.slice(0, coloredChars)}</span>
            {showEmoji ? emoji : ''}
          </div>

          {/* ── Q1: Would you like to know... ── */}
          {greetingDone && pitchStep !== 'q2' && pitchStep !== 'q2yes' && pitchStep !== 'q3' && pitchStep !== 'q3yes' && pitchStep !== 'signup' && (
            <Animated.View style={{ opacity: q1Fade, marginTop: 24 } as any}>
              <div
                role="status"
                aria-live="polite"
                aria-label={pitchText}
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.regular, fontSize: Math.max(20, 36 * hScale), color: 'rgba(255,255,255,0.7)',
                  userSelect: 'none' as const, lineHeight: '1.4', textAlign: 'center' as const,
                }}
              >
                {(() => {
                  const visible = pitchText.slice(0, pitchCharIndex);
                  const bpStart = pitchText.indexOf('best prices');
                  const bpEnd = bpStart + 'best prices'.length;
                  if (pitchCharIndex <= bpStart) {
                    return visible;
                  } else if (pitchCharIndex <= bpEnd) {
                    return <>{pitchText.slice(0, bpStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{pitchText.slice(bpStart, pitchCharIndex)}</span></>;
                  } else {
                    return <>{pitchText.slice(0, bpStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>best prices</span>{pitchText.slice(bpEnd, pitchCharIndex)}</>;
                  }
                })()}
                {pitchStep === 'q1yes' && (
                  <span style={{ color: '#4CAF50', fontFamily: FONTS.bold }}> Yes</span>
                )}
              </div>
              {/* Map window showing nearby businesses */}
              {pitchDone && userLocation && <PitchMap opacity={mapFade} lat={userLocation.lat} lng={userLocation.lng} />}
            </Animated.View>
          )}

          {/* ── Q2: Do you need assistance... ── */}
          {(pitchStep === 'q2' || pitchStep === 'q2yes') && (
            <Animated.View style={{ opacity: q2Fade, marginTop: 24 } as any}>
              <div
                role="status"
                aria-live="polite"
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.regular, fontSize: Math.max(20, 36 * hScale), color: 'rgba(255,255,255,0.7)',
                  userSelect: 'none' as const, lineHeight: '1.4', textAlign: 'center' as const,
                }}
              >
                {(() => {
                  const visible = q2Text.slice(0, q2CharIndex);
                  const aStart = q2Text.indexOf('assistance');
                  const aEnd = aStart + 'assistance'.length;
                  if (q2CharIndex <= aStart) {
                    return visible;
                  } else if (q2CharIndex <= aEnd) {
                    return <>{q2Text.slice(0, aStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{q2Text.slice(aStart, q2CharIndex)}</span></>;
                  } else {
                    return <>{q2Text.slice(0, aStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>assistance</span>{q2Text.slice(aEnd, q2CharIndex)}</>;
                  }
                })()}
                {(pitchStep === 'q2yes' || pitchStep === 'q3') && (
                  <span style={{ color: '#4CAF50', fontFamily: FONTS.bold }}> Yes</span>
                )}
              </div>
            </Animated.View>
          )}

          {/* ── Q3: Sounds like you need an ASAP Account... ── */}
          {(pitchStep === 'q3' || pitchStep === 'q3yes') && (
            <Animated.View style={{ opacity: q3Fade, marginTop: 24 } as any}>
              <div
                role="status"
                aria-live="polite"
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.regular, fontSize: Math.max(18, 32 * hScale), color: 'rgba(255,255,255,0.85)',
                  userSelect: 'none' as const, lineHeight: '1.4',
                  textAlign: 'center' as const,
                }}
              >
                {(() => {
                  const asapStart = q3Text.indexOf('ASAP');
                  const asapEnd = asapStart + 'ASAP'.length;
                  if (q3CharIndex <= asapStart) {
                    return q3Text.slice(0, q3CharIndex);
                  } else if (q3CharIndex <= asapEnd) {
                    return <>{q3Text.slice(0, asapStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{q3Text.slice(asapStart, q3CharIndex)}</span></>;
                  } else {
                    return <>{q3Text.slice(0, asapStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>ASAP</span>{q3Text.slice(asapEnd, q3CharIndex)}</>;
                  }
                })()}
                {pitchStep === 'q3yes' && (
                  <span style={{ color: '#4CAF50', fontFamily: FONTS.bold }}> Yes</span>
                )}
              </div>
            </Animated.View>
          )}

          {/* ── Signup: inline question flow ── */}
          {pitchStep === 'signup' && (
            <Animated.View style={{ marginTop: 24 } as any}>
              {/* Previously answered Q&A pairs */}
              {FIELD_ORDER.map((field) => {
                const val = acctValues[field as keyof typeof acctValues];
                if (!val) return null;
                return (
                  <div key={field} style={{
                    paddingLeft: '5%', paddingRight: '5%',
                    fontFamily: FONTS.regular, fontSize: Math.max(14, 22 * hScale), color: 'rgba(255,255,255,0.4)',
                    userSelect: 'none' as const, lineHeight: '1.6',
                    textAlign: 'center' as const,
                  }}>
                    {FIELD_PROMPTS[field]} <span style={{ color: 'rgba(255,255,255,0.7)', fontFamily: FONTS.bold }}>{field === 'email' ? val : val}</span>
                  </div>
                );
              })}

              {/* Current question (typewriter) */}
              <div
                style={{
                  paddingLeft: '5%', paddingRight: '5%',
                  fontFamily: FONTS.bold, fontSize: Math.max(18, 32 * hScale), color: 'rgba(255,255,255,0.85)',
                  userSelect: 'none' as const, lineHeight: '1.4',
                  textAlign: 'center' as const,
                  marginTop: FIELD_ORDER.some(f => acctValues[f as keyof typeof acctValues]) ? 16 : 0,
                }}
              >
                {referralStep === 'asking'
                  ? (() => {
                      const text = referralAskText;
                      const rStart = text.indexOf('Referred');
                      const rEnd = rStart + 'Referred'.length;
                      if (referralCharIndex <= rStart) return text.slice(0, referralCharIndex);
                      if (referralCharIndex <= rEnd) return <>{text.slice(0, rStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>{text.slice(rStart, referralCharIndex)}</span></>;
                      return <>{text.slice(0, rStart)}<span style={{ textDecoration: 'underline', textDecorationColor: underlineColor, textUnderlineOffset: '4px' }}>Referred</span>{text.slice(rEnd, referralCharIndex)}</>;
                    })()
                  : referralStep === 'code'
                  ? referralCodeText.slice(0, referralCharIndex)
                  : currentPrompt.slice(0, promptCharIndex)}
              </div>
            </Animated.View>
          )}
        </div>

        {/* Buttons and overlays — remain absolutely positioned */}
        {pitchDone && pitchStep === 'q1' && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: buttonsFade,
            flexDirection: 'row', justifyContent: 'center', gap: 20,
          }}>
            <div style={{ display: 'flex', gap: 20, justifyContent: 'center', alignItems: 'center' }}>
              <button className="no-btn" onClick={handleNo}>No</button>
              <button className="yes-btn" onClick={handleYes}>Yes</button>
            </div>
          </Animated.View>
        )}

        {/* Q2 orbit cloud + buttons */}
        {(pitchStep === 'q2' || pitchStep === 'q2yes') && (
          <>
            {q2Done && <OrbitCloud opacity={topicCloudFade} scale={cloudScale} accentColor={underlineColor} />}

            {q2Done && pitchStep === 'q2' && (
              <Animated.View style={{
                position: 'absolute', bottom: 80, left: 24, right: 24,
                opacity: q2ButtonsFade,
                flexDirection: 'row', justifyContent: 'center', gap: 20,
              }}>
                <div style={{ display: 'flex', gap: 20, justifyContent: 'center', alignItems: 'center' }}>
                  <button className="no-btn" onClick={handleQ2No}>No</button>
                  <button className="yes-btn" onClick={handleQ2Yes}>Yes</button>
                </div>
              </Animated.View>
            )}
          </>
        )}

        {/* Q3 button */}
        {pitchStep === 'q3' && q3Done && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: q3ButtonFade,
            flexDirection: 'row', justifyContent: 'center',
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <button className="yes-please-btn" onClick={handleYesPlease}>Yes Please</button>
            </div>
          </Animated.View>
        )}

        {/* Signup inline input */}
        {pitchStep === 'signup' && promptDone && currentField !== 'done' && !referralStep && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: signupInputFade,
            alignItems: 'center',
          }}>
            <div style={{
              position: 'relative' as const,
              width: '100%',
              maxWidth: 280,
              margin: '0 auto',
            }}>
              <input
                type={
                  currentField === 'email' ? 'email' :
                  currentField === 'phone' ? 'tel' :
                  'text'
                }
                value={signupValue}
                onChange={(e: any) => { setSignupValue(e.target.value); setError(''); }}
                onKeyDown={(e: any) => { if (e.key === 'Enter') handleSignupSubmit(); }}
                placeholder={
                  currentField === 'firstName' ? 'First name' :
                  currentField === 'lastName' ? 'Last name' :
                  currentField === 'email' ? 'Email address' :
                  currentField === 'phone' ? 'Mobile number' :
                  ''
                }
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: 32,
                  outline: 'none',
                  color: '#FFFFFF',
                  fontFamily: FONTS.regular,
                  fontSize: 24,
                  padding: '12px 56px 12px 20px',
                  boxSizing: 'border-box' as const,
                }}
                autoFocus
              />
              <button
                onClick={handleSignupSubmit}
                style={{
                  position: 'absolute' as const,
                  right: 6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  border: 'none',
                  cursor: signupValue.trim() ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 0.3s ease',
                  background: signupValue.trim() ? underlineColor : 'rgba(255,255,255,0.15)',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" fill={signupValue.trim() ? '#FFFFFF' : 'rgba(255,255,255,0.3)'} style={{ transition: 'fill 0.3s ease' }} />
                </svg>
              </button>
            </div>
            {error ? (
              <Text style={{ marginTop: 8, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13, textAlign: 'center' }} accessibilityRole="alert">{error}</Text>
            ) : null}
          </Animated.View>
        )}

        {/* Referral Yes/No buttons */}
        {pitchStep === 'signup' && referralStep === 'asking' && referralDone && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: referralButtonsFade,
            flexDirection: 'row', justifyContent: 'center', gap: 20,
          }}>
            <div style={{ display: 'flex', gap: 20, justifyContent: 'center', alignItems: 'center' }}>
              <button className="referral-btn" onClick={handleReferralNo}>No</button>
              <button className="referral-btn" onClick={handleReferralYes}>Yes</button>
            </div>
          </Animated.View>
        )}

        {/* Referral code input */}
        {pitchStep === 'signup' && referralStep === 'code' && referralDone && (
          <Animated.View style={{
            position: 'absolute', bottom: 80, left: 24, right: 24,
            opacity: referralCodeFade,
            alignItems: 'center',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              width: '100%',
              maxWidth: 400,
              background: 'rgba(255,255,255,0.08)',
              borderRadius: 28,
              border: '1px solid rgba(255,255,255,0.15)',
              padding: '4px 4px 4px 16px',
              margin: '0 auto',
            }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                value={referralCode}
                onChange={(e: any) => { setReferralCode(e.target.value.replace(/\D/g, '').slice(0, 8)); }}
                placeholder="8-digit code"
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#FFFFFF',
                  fontFamily: FONTS.regular,
                  fontSize: 20,
                  padding: '8px 0',
                  letterSpacing: 4,
                  textAlign: 'center' as const,
                }}
                autoFocus
              />
            </div>
          </Animated.View>
        )}
      </Animated.View>

      {/* ════ LOGIN PHASE ════ */}
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: accountFade, pointerEvents: phase === 'login' ? 'auto' : 'none' } as any}>

        {phase === 'login' && (
          <>
            <Pressable onPress={() => { setPhase('pitch'); setError(''); }} style={{ position: 'absolute', top: 16, left: 20, zIndex: 10, minHeight: 44, justifyContent: 'center' }} accessibilityRole="button" accessibilityLabel="Back">
              <Text style={{ fontFamily: FONTS.regular, fontSize: 16, color: COLORS.accent }}>← Back</Text>
            </Pressable>

            <div style={{
              position: 'absolute' as const, top: 60, left: 24, right: 24,
              fontFamily: FONTS.bold, fontSize: 32, color: '#FFFFFF',
            }} role="heading" aria-level={1}>
              Welcome back
            </div>

            <View style={{ position: 'absolute', bottom: 140, left: 24, right: 24 }}>
              <BottomInput value={loginEmail} onChangeText={setLoginEmail} placeholder="Email" type="email" />
            </View>
            <View style={{ position: 'absolute', bottom: 80, left: 24, right: 24 }}>
              <BottomInput value={loginPassword} onChangeText={setLoginPassword} placeholder="Password" type="password" onSubmit={handleLogin} />
            </View>

            {error ? (
              <Text style={{ position: 'absolute', bottom: 55, left: 24, fontFamily: FONTS.regular, color: '#EF5350', fontSize: 13 }} accessibilityRole="alert" aria-live="assertive">{error}</Text>
            ) : null}

            <View style={{ position: 'absolute', bottom: 16, alignSelf: 'center' }}>
              <GlassmorphicButton label={loading ? 'Logging in...' : 'Login'} onPress={handleLogin} />
            </View>
          </>
        )}
      </Animated.View>

      {/* ════ LOGGING IN ANIMATION ════ */}
      <Animated.View
        accessibilityRole="status"
        aria-live="polite"
        accessibilityLabel="Logging in, please wait"
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          opacity: loggingInFade,
          justifyContent: 'center', alignItems: 'center',
          pointerEvents: phase === 'loggingIn' ? 'auto' : 'none',
        } as any}
      >
        <Text style={{
          fontFamily: FONTS.bold, fontSize: 32, color: COLORS.accent,
          letterSpacing: 2,
        }}>
          Logging in{loggingInDots}
        </Text>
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
            <BottomInput value={username} onChangeText={setUsername} placeholder="Username" type="text" />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', bottom: 90, left: 24, right: 24, opacity: fadeIn }}>
            <BottomInput value={password} onChangeText={setPassword} placeholder="Password" type="password" onSubmit={handleLogin} />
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
            <BottomInput value={code} onChangeText={setCode} placeholder="000000" type="text" onSubmit={handleVerify} />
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
    <Animated.View accessibilityHidden style={{ marginTop: 6, alignItems: 'center', transform: [{ translateY: bounce }] }}>
      <Text aria-hidden style={{ fontSize: 24, color: 'rgba(255, 255, 255, 0.3)', fontFamily: FONTS.regular }}>▼</Text>
    </Animated.View>
  );
}

// ─── Main HomeScreen ───
export default function HomeScreen() {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth > 1024;
  const uiScale = Math.min(windowWidth / 1024, 1);
  const auth = useAuth();

  // Three.js ready gate
  const [threeReady, setThreeReady] = useState(false);
  const appFade = useRef(new Animated.Value(0)).current;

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

  // Secret combo trackers
  const quadrantProgressRef = useRef(0);
  const topPanelProgressRef = useRef(0);

  // If user is logged in, show dashboard
  useEffect(() => {
    if (auth.user && auth.userType) {
      setCurrentScreen('dashboard');
    }
  }, [auth.user, auth.userType]);

  // Fade in app once Three.js is ready
  useEffect(() => {
    if (threeReady) {
      Animated.timing(appFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }
  }, [threeReady]);

  // Show button after typing completes
  useEffect(() => {
    if (typingDone) {
      Animated.timing(buttonFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      if (isDesktop) {
        Animated.timing(logoFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      }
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
    animateToScreen('intake', -windowHeight);
  };

  const handleIntakeComplete = () => {
    animateToScreen('dashboard', -windowHeight * 2);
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
      toValue: -windowHeight,
      duration: 600,
      useNativeDriver: true,
    }).start(() => setTopPanelVisible(false));
  };

  // Employee panel
  const handleOpenEmpPanel = () => {
    setEmpPanelVisible(true);
    Animated.timing(translateX, {
      toValue: -windowWidth,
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

  const handleScreen1Press = (e: any) => {
    const { pageX, pageY } = e.nativeEvent;
    const isLeft = pageX < windowWidth / 2;
    const isTop = pageY < windowHeight / 2;

    let quadrant: string;
    if (isTop && isLeft) quadrant = 'TL';
    else if (isTop && !isLeft) quadrant = 'TR';
    else if (!isTop && !isLeft) quadrant = 'BR';
    else quadrant = 'BL';

    // Employee panel combo: TL → TR → BR → BL
    if (quadrant === QUADRANT_SEQUENCE[quadrantProgressRef.current]) {
      quadrantProgressRef.current += 1;
      if (quadrantProgressRef.current >= QUADRANT_SEQUENCE.length) {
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

  // ─── If authenticated, show dashboard directly ───
  if (auth.user && auth.userType && currentScreen === 'dashboard') {
    if (auth.userType === 'employee') return <EmployeeDashboard />;
    return <ClientDashboard />;
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Top Panel overlay */}
      <Animated.View style={[
        styles.topPanelOverlay,
        { width: windowWidth, height: windowHeight, transform: [{ translateY: topPanelTranslateY }] },
      ]}>
        {topPanelVisible && <DarkmorphismShowcase onBackDown={handleCloseTopPanel} />}
      </Animated.View>

      {/* Main horizontal container (screens + employee panel) */}
      <Animated.View style={[
        styles.outerContainer,
        { width: windowWidth * 2, height: windowHeight, transform: [{ translateX }] },
      ]}>
        {/* Left column: vertical screen stack */}
        <View style={{ width: windowWidth, height: windowHeight, overflow: 'hidden' as const }}>
          <Animated.View style={{
            width: windowWidth,
            height: windowHeight * 3,
            transform: [{ translateY }],
          }}>
            {/* ====== SCREEN 1 — Hero/Splash ====== */}
            <Pressable
              style={[styles.screen1, { width: windowWidth, height: windowHeight }]}
              onPress={handleScreen1Press}
              accessible={false}
            >
              <ThreeBackground onReady={() => setThreeReady(true)} paused={currentScreen !== 'hero'} />
              <Animated.View style={[styles.screen1Content, { opacity: appFade }]}>
                <FlagHeading onFadeComplete={() => setHeadingDone(true)} scale={uiScale} />
                <View style={styles.subtitleContainer}>
                  {headingDone && (
                    <TypewriterText
                      text="As Soon As Possible"
                      delay={300}
                      speed={80}
                      scale={uiScale}
                      onComplete={() => setTypingDone(true)}
                    />
                  )}
                  {typingDone && (
                    <View style={{ alignItems: 'center', marginTop: 4 }}>
                      <Text style={{ fontFamily: FONTS.regular, fontSize: 22 * uiScale, color: 'rgba(255,255,255,0.8)', letterSpacing: 1 }}>
                        At the{' '}
                        <Text style={{ fontFamily: FONTS.bold, color: 'rgba(255,255,255,0.8)', textDecorationLine: 'underline', textDecorationColor: '#012169', textDecorationStyle: 'solid', textUnderlineOffset: 4, textDecorationThickness: 3 } as any}>
                          Best Price
                        </Text>
                      </Text>
                    </View>
                  )}
                </View>
                {isDesktop && (
                  <Animated.View style={[styles.storeLogos, { opacity: logoFade, gap: 36 * uiScale, marginTop: 30 * uiScale }]}>
                    <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 384 512" width="${66 * uiScale}" height="${66 * uiScale}" fill="rgba(255,255,255,0.5)"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>` }} />
                    <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 24 24" width="${66 * uiScale}" height="${66 * uiScale}" fill="rgba(255,255,255,0.5)"><path d="M6 18c0 .55.45 1 1 1h1v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h2v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8C2.67 8 2 8.67 2 9.5v7c0 .83.67 1.5 1.5 1.5S5 17.33 5 16.5v-7C5 8.67 4.33 8 3.5 8zm17 0c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zm-4.97-5.84l1.3-1.3c.2-.2.2-.51 0-.71-.2-.2-.51-.2-.71 0l-1.48 1.48A5.84 5.84 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15c-.2-.2-.51-.2-.71 0-.2.2-.2.51 0 .71l1.31 1.31A5.983 5.983 0 0 0 6 7h12c0-2.21-1.2-4.15-2.97-5.18-.15-.09-.17-.26-.5.16zM10 5H9V4h1v1zm5 0h-1V4h1v1z"/></svg>` }} />
                  </Animated.View>
                )}
              </Animated.View>
              {!isDesktop && (
                <Animated.View style={[styles.buttonContainer, { opacity: buttonFade }]}>
                  <GlassmorphicButton label="Dive In" onPress={handleHelpPress} />
                  <BouncingArrow />
                </Animated.View>
              )}
            </Pressable>

            {/* ====== SCREEN 2 — Support Intake + Account Creation ====== */}
            <View style={[styles.screen2, { width: windowWidth, height: windowHeight }]}>
              <SupportIntake
                visible={currentScreen === 'intake'}
                onComplete={handleIntakeComplete}
                onBack={handleBackToHero}
              />
            </View>

            {/* ====== SCREEN 3 — Client Dashboard ====== */}
            <View style={[styles.screen2, { width: windowWidth, height: windowHeight }]}>
              {currentScreen === 'dashboard' && auth.userType === 'client' && <ClientDashboard />}
            </View>
          </Animated.View>
        </View>

        {/* ====== PANEL 1 — Employee Login ====== */}
        <View style={[styles.empPanel, { width: windowWidth, height: windowHeight }]}>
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
    paddingBottom: '13.5%',
  },
  subtitleContainer: {
    marginTop: -16,
    minHeight: 80,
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
