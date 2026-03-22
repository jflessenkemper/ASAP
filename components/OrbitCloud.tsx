import React, { useRef, useEffect } from 'react';
import { Animated } from 'react-native';
import { FONTS } from '../constants/theme';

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

export default OrbitCloud;
