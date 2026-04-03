import React, { useRef, useState, useEffect } from 'react';
import { DARK_MAP_STYLE } from '../constants/theme';
import { isAppleDevice, API_BASE, getIpGeolocation } from '../utils/helpers';

const FALLBACK_ASAP_GOOGLE_MAP_ID = '3fe46109bcc2ed9619385395';
const ASAP_GOOGLE_MAP_ID = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_ID || FALLBACK_ASAP_GOOGLE_MAP_ID).trim();
const SHOULD_PREFER_GOOGLE_MAPS = ASAP_GOOGLE_MAP_ID.length > 0;
const SHOULD_TRY_APPLE_MAPKIT = isAppleDevice && !SHOULD_PREFER_GOOGLE_MAPS;
const MAP_INIT_TIMEOUT_MS = 4500;

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  color?: string;
}

export default function Screen2Map({ location, zoom = 11, tilt = 0, interactive = false, markers = [], onZoomStart, onZoomComplete }: { location?: { lat: number; lng: number } | null; zoom?: number; tilt?: number; interactive?: boolean; markers?: MapMarker[]; onZoomStart?: () => void; onZoomComplete?: () => void }) {
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const [useApple, setUseApple] = useState(false);
  const [useOsmFallback, setUseOsmFallback] = useState(false);
  const [mapStatus, setMapStatus] = useState('Loading map...');
  const [mapReady, setMapReady] = useState(false);

  const center = location || { lat: -33.8688, lng: 151.2093 };

  function getOsmEmbedUrl(lat: number, lng: number): string {
    const span = 0.12;
    const left = Math.max(-180, lng - span);
    const right = Math.min(180, lng + span);
    const top = Math.min(85, lat + span);
    const bottom = Math.max(-85, lat - span);
    return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lng}`;
  }

  // ── Apple MapKit JS fallback ──
  useEffect(() => {
    if (typeof window === 'undefined' || !SHOULD_TRY_APPLE_MAPKIT) return;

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
        setUseOsmFallback(false);
        setMapStatus('Map ready');
        setMapReady(true);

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
        setMapStatus('Apple Maps unavailable, switching provider...');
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
    // Only delay when we are intentionally letting Apple MapKit try first.
    const delay = SHOULD_TRY_APPLE_MAPKIT ? 2000 : 0;
    const timer = setTimeout(() => {
      if (mapRef.current) return; // Apple Maps succeeded
      initGoogleMap();
    }, delay);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || mapReady) return;
    const timer = setTimeout(() => {
      if (mapRef.current || mapReady) return;
      setUseOsmFallback(true);
      setMapStatus('Using OpenStreetMap fallback');
      setMapReady(true);
    }, MAP_INIT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [mapReady]);

  useEffect(() => {
    if (!mapReady) return;
    onZoomStart?.();
  }, [mapReady, onZoomStart]);

  // Re-init if map div becomes visible but map wasn't created (off-screen at mount)
  // Also trigger resize if map exists but rendered on a zero-size div
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    if (!mapDivRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!mapRef.current) {
            const delay = SHOULD_TRY_APPLE_MAPKIT ? 2000 : 0;
            setTimeout(() => {
              if (!mapRef.current) initGoogleMap();
            }, delay);
          } else {
            // Map was initialized off-screen — trigger resize to fix blank tiles
            const google = (window as any).google;
            if (google?.maps?.event) {
              google.maps.event.trigger(mapRef.current, 'resize');
            }
          }
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(mapDivRef.current);
    return () => observer.disconnect();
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
    if (!apiKey) {
      setUseOsmFallback(true);
      setMapStatus('Google Maps key missing, using OpenStreetMap fallback');
      setMapReady(true);
      return;
    }

    const init = () => {
      const google = (window as any).google;
      if (!google?.maps || !mapDivRef.current || mapRef.current) return;
      const googleMapId = ASAP_GOOGLE_MAP_ID;
      const mapOptions: any = {
        center: location || { lat: -33.8688, lng: 151.2093 },
        zoom: Math.min(zoom, 11),
        disableDefaultUI: true,
        gestureHandling: interactive ? 'auto' : 'none',
        keyboardShortcuts: false,
        backgroundColor: '#0b1220',
      };
      // Prefer the branded ASAP cloud-styled Google map on the Dive In screen.
      if (googleMapId) {
        mapOptions.mapId = googleMapId;
        mapOptions.colorScheme = google.maps.ColorScheme?.DARK || 'DARK';
        mapOptions.renderingType = google.maps.RenderingType?.VECTOR;
        mapOptions.tilt = 0;
        mapOptions.heading = 0;
      } else {
        mapOptions.styles = DARK_MAP_STYLE;
      }
      mapRef.current = new google.maps.Map(mapDivRef.current, mapOptions);
      setUseOsmFallback(false);
      setMapStatus('Map ready');
      setMapReady(true);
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
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,marker`;
        script.async = true;
        script.onload = init;
        document.head.appendChild(script);
      }
    }
  };

  // Pan + zoom to precise location when it changes
  const prevLocationRef = useRef(location);
  const locationZoomHandledRef = useRef(false);
  const prevZoomRef = useRef(zoom);
  useEffect(() => {
    if (!location || !mapRef.current) return;
    const isNewLocation = !prevLocationRef.current ||
      prevLocationRef.current.lat !== location.lat ||
      prevLocationRef.current.lng !== location.lng;
    prevLocationRef.current = location;
    if (!isNewLocation) return;

    // Mark that this location change is handling zoom (prevents zoom-change effect racing)
    locationZoomHandledRef.current = true;
    // Sync the zoom ref so zoom-change effect sees it as already applied
    prevZoomRef.current = zoom;

    if (useApple) {
      const mapkit = (window as any).mapkit;
      if (mapkit) {
        // Pan to location first
        mapRef.current.setCenterAnimated(new mapkit.Coordinate(location.lat, location.lng));
        onZoomStart?.();
        // Animated zoom in
        setTimeout(() => {
          if (!mapRef.current) return;
          const dist = Math.max(500, 50000 / Math.pow(2, zoom - 11));
          mapRef.current.setCameraDistanceAnimated(dist);
          // Then tilt for 3D after zoom settles
          setTimeout(() => {
            if (!mapRef.current) return;
            const cam = new mapkit.MapCamera();
            cam.centerCoordinate = new mapkit.Coordinate(location.lat, location.lng);
            cam.distance = dist;
            cam.pitch = tilt;
            mapRef.current.setCameraAnimated(cam);
            setTimeout(() => onZoomComplete?.(), 1500);
          }, 2000);
        }, 800);
      }
    } else {
      // Google Maps: pan to location, then animated step-through zoom, then tilt
      mapRef.current.panTo(location);
      onZoomStart?.();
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
            // Tilt AFTER zoom completes for cinematic 3D reveal
            if (tilt) {
              setTimeout(() => {
                if (mapRef.current) mapRef.current.setTilt(tilt);
                setTimeout(() => onZoomComplete?.(), 800);
              }, 300);
            } else {
              onZoomComplete?.();
            }
          }
        }, 400);
      } else {
        if (tilt) {
          mapRef.current.setTilt(tilt);
          setTimeout(() => onZoomComplete?.(), 800);
        } else {
          onZoomComplete?.();
        }
      }
    }
  }, [location, useApple, mapReady, zoom, tilt, onZoomStart, onZoomComplete]);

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
  }, [interactive, useApple, mapReady]);

  // Animate zoom level gradually when it changes, then apply tilt
  useEffect(() => {
    if (!mapRef.current) return;
    const prevZoom = prevZoomRef.current;
    prevZoomRef.current = zoom;
    if (prevZoom === zoom) return;
    // Skip if location-change effect already handled this zoom
    if (locationZoomHandledRef.current) {
      locationZoomHandledRef.current = false;
      return;
    }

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
          onZoomComplete?.();
        }, 2500);
      } else {
        onZoomComplete?.();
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
          onZoomComplete?.();
        }
      }, 500);
      return () => clearInterval(timer);
    }
  }, [zoom, tilt, useApple, mapReady, onZoomComplete]);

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
      // Google Maps — prefer AdvancedMarkerElement for rich labels
      markerRefsGoogle.current.forEach((marker: any) => {
        if (marker.map) marker.map = null;
        else if (marker.setMap) marker.setMap(null);
      });
      markerRefsGoogle.current = [];

      const google = (window as any).google;
      if (!google?.maps) return;

      const useAdvanced = !!google.maps.marker?.AdvancedMarkerElement;

      markers.forEach(m => {
        if (useAdvanced) {
          const pin = document.createElement('div');
          pin.style.cssText = `
            display:flex; flex-direction:column; align-items:center; pointer-events:auto; cursor:pointer;
          `;
          // Dot
          const dot = document.createElement('div');
          dot.style.cssText = `
            width:14px; height:14px; border-radius:50%;
            background:${m.color || '#66BB6A'}; border:2px solid #fff;
            box-shadow:0 2px 6px rgba(0,0,0,0.35);
          `;
          pin.appendChild(dot);
          // Label
          if (m.label) {
            const lbl = document.createElement('div');
            lbl.textContent = m.label;
            lbl.style.cssText = `
              margin-top:4px; padding:3px 8px; border-radius:8px;
              background:rgba(30,30,30,0.88); color:#fff; font-size:11px;
              font-family:'Jost',sans-serif; white-space:nowrap; max-width:180px;
              overflow:hidden; text-overflow:ellipsis; backdrop-filter:blur(8px);
              border:1px solid rgba(255,255,255,0.12);
            `;
            pin.appendChild(lbl);
          }
          const adv = new google.maps.marker.AdvancedMarkerElement({
            position: { lat: m.lat, lng: m.lng },
            map: mapRef.current,
            content: pin,
            title: m.label,
          });
          markerRefsGoogle.current.push(adv);
        } else {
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
        }
      });
    }
  }, [markers, useApple, mapReady]);

  return (
    <div className="screen2-map" style={{ position: 'absolute' as const, inset: 0, width: '100%', height: '100%' }}>
      {!useOsmFallback && (
        <div
          ref={mapDivRef}
          style={{
            position: 'absolute' as const,
            inset: 0,
            width: '100%',
            height: '100%',
          }}
        />
      )}

      {useOsmFallback && (
        <iframe
          title="ASAP map fallback"
          src={getOsmEmbedUrl(center.lat, center.lng)}
          style={{
            position: 'absolute' as const,
            inset: 0,
            width: '100%',
            height: '100%',
            border: 'none',
          }}
        />
      )}

      {!mapReady && (
        <div style={{
          position: 'absolute' as const,
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(160deg, rgba(7,16,29,0.9), rgba(13,27,44,0.85))',
          color: 'rgba(220,232,245,0.9)',
          fontFamily: 'Jost, sans-serif',
          fontSize: 14,
          letterSpacing: 0.2,
        }}>
          {mapStatus}
        </div>
      )}
    </div>
  );
}
