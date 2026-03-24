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
import Screen2Map from '../components/Screen2Map';
import MapAvatar from '../components/MapAvatar';
import SupportIntake from '../components/SupportIntake';
import EmployeeLogin from '../components/EmployeeLogin';
import BusinessPortal from '../components/BusinessPortal';
import { useAuth } from '../contexts/AuthContext';
import { COLORS, FONTS } from '../constants/theme';
import { isMobileDevice } from '../utils/helpers';

const TOP_PANEL_SEQUENCE = ['TL', 'BL', 'BR', 'TR'] as const;
const EMP_PANEL_SEQUENCE = ['TL', 'TR', 'BR', 'BL'] as const;

// Debug flag — set to true to show Dive In button on desktop
const DEBUG_SHOW_DIVE_IN = false;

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

  // Business portal
  const [showBusinessPortal, setShowBusinessPortal] = useState(false);

  // Top panel (darkmorphism)
  const topPanelTranslateY = useRef(new Animated.Value(-windowHeight)).current;
  const [topPanelVisible, setTopPanelVisible] = useState(false);

  // Precise user location (set by SupportIntake location question)
  const [mapLocation, setMapLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [mapZoom, setMapZoom] = useState(11);
  const [mapTilt, setMapTilt] = useState(0);
  const [mapBlurVisible, setMapBlurVisible] = useState(true);
  const [showClientTabs, setShowClientTabs] = useState(false);
  const [mapMarkers, setMapMarkers] = useState<Array<{ lat: number; lng: number; label: string; color?: string }>>([]);
  const [mapZoomComplete, setMapZoomComplete] = useState(false);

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
      setMapZoomComplete(false);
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
        setMapZoom(18);
        setMapTilt(45);
        setShowClientTabs(true);
        // Blur stays on — removed by onZoomComplete callback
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
              setMapZoom(18);
              setMapTilt(45);
              auth.updateUserLocation(loc.lat, loc.lng);
              setReturningLocationPrompt(false);
              // Blur stays on — removed by onZoomComplete callback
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
      Animated.timing(buttonFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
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
    // Skip sign-in — go directly to map + tabs for anonymous browsing
    animateToScreen('intake', -viewportHeight);
    intakeFade.setValue(0); // Hide the SupportIntake overlay
    setMapBlurVisible(true);
    setMapZoomComplete(false);

    // Request browser geolocation
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setMapLocation(loc);
          setMapZoom(18);
          setMapTilt(45);
          // Blur stays on — removed by onZoomComplete callback once map finishes zooming
          setShowClientTabs(true);
          locationGateCompleteRef.current = true;
        },
        () => {
          // Denied — proceed without location (degraded mode)
          setMapBlurVisible(false);
          setShowClientTabs(true);
          locationGateCompleteRef.current = true;
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    } else {
      // No geolocation API — proceed without
      setMapBlurVisible(false);
      setShowClientTabs(true);
      locationGateCompleteRef.current = true;
    }
  };

  const handleIntakeComplete = (location?: { lat: number; lng: number } | null) => {
    // Fade out intake elements, remove blur, zoom map, show client tabs
    Animated.timing(intakeFade, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => {
      setMapBlurVisible(false);
      if (location) {
        setMapLocation(location);
        setMapZoom(18);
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
                    speed={50}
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
                        window.open('https://apps.apple.com/app/asap/id0000000000', '_blank', 'noopener,noreferrer');
                      } else {
                        handleHelpPress();
                      }
                    }} style={{ cursor: 'pointer' } as any}>
                      <svg role="img" aria-label="Download on the App Store" viewBox="0 0 384 512" width={66 * uiScale} height={66 * uiScale} fill="rgba(255,255,255,0.5)"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>
                    </Pressable>
                    <Pressable onPress={() => {
                      const ua = navigator.userAgent || '';
                      if (/Android/.test(ua)) {
                        window.open('https://play.google.com/store/apps/details?id=com.asap.app', '_blank', 'noopener,noreferrer');
                      } else {
                        handleHelpPress();
                      }
                    }} style={{ cursor: 'pointer' } as any}>
                      <svg role="img" aria-label="Get it on Google Play" viewBox="0 0 24 24" width={66 * uiScale} height={66 * uiScale} fill="rgba(255,255,255,0.5)"><path d="M6 18c0 .55.45 1 1 1h1v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h2v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8C2.67 8 2 8.67 2 9.5v7c0 .83.67 1.5 1.5 1.5S5 17.33 5 16.5v-7C5 8.67 4.33 8 3.5 8zm17 0c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zm-4.97-5.84l1.3-1.3c.2-.2.2-.51 0-.71-.2-.2-.51-.2-.71 0l-1.48 1.48A5.84 5.84 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15c-.2-.2-.51-.2-.71 0-.2.2-.2.51 0 .71l1.31 1.31A5.983 5.983 0 0 0 6 7h12c0-2.21-1.2-4.15-2.97-5.18-.15-.09-.17-.26-.5.16zM10 5H9V4h1v1zm5 0h-1V4h1v1z"/></svg>
                    </Pressable>
                  </Animated.View>
                )}
              </Animated.View>
              {(
                <Animated.View style={[styles.buttonContainer, { opacity: buttonFade }]}>
                  <GlassmorphicButton label="Dive In" onPress={handleHelpPress} />
                  <BouncingArrow />
                  <Pressable
                    onPress={() => setShowBusinessPortal(true)}
                    style={{ marginTop: 16, paddingVertical: 10, paddingHorizontal: 20 }}
                    accessibilityRole="button"
                    accessibilityLabel="Open business portal"
                  >
                    <Text style={{ fontFamily: FONTS.regular, fontSize: 14 * uiScale, color: 'rgba(255,255,255,0.45)', letterSpacing: 0.5 }}>
                      Are you a business?
                    </Text>
                  </Pressable>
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
                  <Screen2Map location={mapLocation} zoom={mapZoom} tilt={mapTilt} interactive={showClientTabs} markers={mapMarkers} onZoomStart={() => setMapBlurVisible(false)} onZoomComplete={() => setMapZoomComplete(true)} />
                  {showClientTabs && mapLocation && mapZoomComplete && <MapAvatar />}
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
                />
              </Animated.View>
              {showClientTabs && (
                <View style={{ position: 'absolute' as any, inset: 0, zIndex: 2 }}>
                  <ClientDashboard onMarkersChange={setMapMarkers} mapLocation={mapLocation} />
                </View>
              )}
              {returningLocationPrompt && (
                <View style={{ position: 'absolute' as any, inset: 0, zIndex: 3, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(33, 33, 33, 0.92)' }}>
                  <Text style={{ fontSize: 48, marginBottom: 16 }}>📍</Text>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 20, color: '#fff', textAlign: 'center', marginBottom: 8 }}>
                    Location access needed
                  </Text>
                  <Text style={{ fontFamily: FONTS.regular, fontSize: 15, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 22, paddingHorizontal: 32 }}>
                    Allow location access so we can show you the best prices and services nearby.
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

      {/* Business Portal overlay */}
      {showBusinessPortal && (
        <BusinessPortal onClose={() => setShowBusinessPortal(false)} />
      )}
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
