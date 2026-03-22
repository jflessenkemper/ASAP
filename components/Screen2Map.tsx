import React, { useRef, useState, useEffect } from 'react';
import { DARK_MAP_STYLE } from '../constants/theme';
import { isAppleDevice, API_BASE, getIpGeolocation } from '../utils/helpers';

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  color?: string;
}

export default function Screen2Map({ location, zoom = 11, tilt = 0, interactive = false, markers = [] }: { location?: { lat: number; lng: number } | null; zoom?: number; tilt?: number; interactive?: boolean; markers?: MapMarker[] }) {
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
          getIpGeolocation()
            .then(geo => {
              if (geo && mapRef.current) {
                mapRef.current.setCenterAnimated(
                  new mapkit.Coordinate(geo.lat, geo.lng)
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
      const googleMapId = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ID || '';
      const mapOptions: any = {
        center: location || { lat: -33.8688, lng: 151.2093 },
        zoom,
        disableDefaultUI: true,
        gestureHandling: interactive ? 'auto' : 'none',
        keyboardShortcuts: false,
      };
      // Vector maps (mapId) enable 3D tilt at any zoom — use cloud styling
      // Raster maps use local DARK_MAP_STYLE, tilt only at zoom 18+
      if (googleMapId) {
        mapOptions.mapId = googleMapId;
        mapOptions.colorScheme = google.maps.ColorScheme?.DARK || 'DARK';
        mapOptions.tilt = tilt;
        mapOptions.heading = 0;
      } else {
        mapOptions.styles = DARK_MAP_STYLE;
      }
      mapRef.current = new google.maps.Map(mapDivRef.current, mapOptions);
      if (!location) {
        getIpGeolocation()
          .then(geo => {
            if (geo && mapRef.current) {
              mapRef.current.panTo({ lat: geo.lat, lng: geo.lng });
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

  // Pan + zoom to precise location when it changes (slow cinematic zoom)
  const prevLocationRef = useRef(location);
  useEffect(() => {
    if (!location || !mapRef.current) return;
    const isNewLocation = !prevLocationRef.current ||
      prevLocationRef.current.lat !== location.lat ||
      prevLocationRef.current.lng !== location.lng;
    prevLocationRef.current = location;
    if (!isNewLocation) return;

    if (useApple) {
      const mapkit = (window as any).mapkit;
      if (mapkit) {
        // First pan to location at current distance
        mapRef.current.setCenterAnimated(new mapkit.Coordinate(location.lat, location.lng));
        // Then slowly zoom in with tilt over 3 seconds
        setTimeout(() => {
          if (!mapRef.current) return;
          const dist = Math.max(500, 50000 / Math.pow(2, zoom - 11));
          const cam = new mapkit.MapCamera();
          cam.centerCoordinate = new mapkit.Coordinate(location.lat, location.lng);
          cam.distance = dist;
          cam.pitch = tilt;
          mapRef.current.setCameraAnimated(cam);
        }, 800);
      }
    } else {
      // Google Maps: pan first, then step through zoom levels slowly
      mapRef.current.panTo(location);
      const startZoom = mapRef.current.getZoom() || 11;
      const targetZoom = zoom;
      if (startZoom < targetZoom) {
        let current = startZoom;
        const timer = setInterval(() => {
          current++;
          if (!mapRef.current) { clearInterval(timer); return; }
          mapRef.current.setZoom(current);
          if (current >= targetZoom) {
            clearInterval(timer);
            if (tilt) mapRef.current.setTilt(tilt);
          }
        }, 600);
      } else {
        if (tilt) mapRef.current.setTilt(tilt);
      }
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

  // Render markers on the map
  const markerRefsGoogle = useRef<any[]>([]);
  const markerRefsApple = useRef<any[]>([]);

  useEffect(() => {
    if (!mapRef.current) return;

    if (useApple) {
      // Clear old annotations
      markerRefsApple.current.forEach((a: any) => {
        try { mapRef.current.removeAnnotation(a); } catch {}
      });
      markerRefsApple.current = [];

      const mapkit = (window as any).mapkit;
      if (!mapkit) return;

      markers.forEach(m => {
        const coord = new mapkit.Coordinate(m.lat, m.lng);
        const ann = new mapkit.MarkerAnnotation(coord, {
          color: m.color || '#66BB6A',
          title: m.label,
        });
        mapRef.current.addAnnotation(ann);
        markerRefsApple.current.push(ann);
      });
    } else {
      // Google Maps markers
      markerRefsGoogle.current.forEach((marker: any) => marker.setMap(null));
      markerRefsGoogle.current = [];

      const google = (window as any).google;
      if (!google?.maps) return;

      markers.forEach(m => {
        const marker = new google.maps.Marker({
          position: { lat: m.lat, lng: m.lng },
          map: mapRef.current,
          title: m.label,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            fillColor: m.color || '#66BB6A',
            fillOpacity: 1,
            strokeColor: '#fff',
            strokeWeight: 2,
            scale: 8,
          },
        });
        markerRefsGoogle.current.push(marker);
      });
    }
  }, [markers, useApple]);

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
