import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { AUSTRALIAN_FLAG_SVG } from '../assets/images/australian-flag';
import { FONTS } from '../constants/theme';

interface FlagHeadingProps {
  onFadeComplete?: () => void;
  scale?: number;
}

export default function FlagHeading({ onFadeComplete, scale = 1 }: FlagHeadingProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    onFadeComplete?.();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !canvasRef.current) return;

    let cancelled = false;

    // Wait for fonts to be ready before drawing text on canvas
    document.fonts.ready.then(() => {
      if (cancelled || !canvasRef.current) return;
      startRendering();
    });

    function startRendering() {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;

    // Clear any previous frame content before re-initializing
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Match display size to CSS size
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const fontSize = 260 * scale;

    // Source flag image — match display canvas resolution
    const flagW = Math.ceil(W * dpr);
    const flagH = Math.ceil(H * dpr);
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = flagW;
    srcCanvas.height = flagH;

    const img = new Image();
    const dataUri = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(AUSTRALIAN_FLAG_SVG)))}`;
    img.onload = () => {
      if (cancelled) return;
      const srcCtx = srcCanvas.getContext('2d')!;

      // Ensure the source texture is fully opaque before drawing the flag.
      srcCtx.fillStyle = '#012169';
      srcCtx.fillRect(0, 0, flagW, flagH);

      // Draw flag at native 2:1 aspect ratio using "cover" mode
      // so the Union Jack and stars appear at natural scale
      const FLAG_ASPECT = 2; // Australian flag width:height = 2:1
      const canvasAspect = flagW / flagH;
      let drawW: number, drawH: number, drawX: number, drawY: number;
      if (canvasAspect > FLAG_ASPECT) {
        // Canvas is wider than flag — match width, crop top/bottom
        drawW = flagW;
        drawH = flagW / FLAG_ASPECT;
        drawX = 0;
        drawY = (flagH - drawH) / 2;
      } else {
        // Canvas is taller than flag — match height, crop sides
        drawH = flagH;
        drawW = flagH * FLAG_ASPECT;
        drawX = (flagW - drawW) / 2;
        drawY = 0;
      }
      srcCtx.drawImage(img, drawX, drawY, drawW, drawH);

      const srcData = srcCtx.getImageData(0, 0, flagW, flagH);
      const src = srcData.data;

      // Pre-compute waved frames into an offscreen canvas
      const waveCanvas = document.createElement('canvas');
      waveCanvas.width = flagW;
      waveCanvas.height = flagH;
      const waveCtx = waveCanvas.getContext('2d')!;
      const waveImage = waveCtx.createImageData(flagW, flagH);
      const dst = waveImage.data;

      const drawFrame = (t: number) => {
        if (cancelled || !canvasRef.current) return;
        // Clear
        ctx.clearRect(0, 0, W, H);

        // 1. Draw waved flag into offscreen canvas
        dst.fill(0);
        for (let x = 0; x < flagW; x++) {
          const nx = x / flagW;
          const wave = prefersReduced ? 0 : (Math.sin(nx * 10.24 + t * 1.4) * (flagH * 0.056) + Math.sin(nx * 4.096 - t * 0.9) * (flagH * 0.031)) | 0;
          for (let y = 0; y < flagH; y++) {
            const srcY = Math.max(0, Math.min(flagH - 1, y + wave));
            const dstIdx = (y * flagW + x) << 2;
            const srcIdx = (srcY * flagW + x) << 2;
            dst[dstIdx] = src[srcIdx];
            dst[dstIdx + 1] = src[srcIdx + 1];
            dst[dstIdx + 2] = src[srcIdx + 2];
            dst[dstIdx + 3] = 255;
          }
        }
        waveCtx.putImageData(waveImage, 0, 0);

        // 2. Draw flag-clipped text, then 3D extrusion behind it
        ctx.save();
        ctx.font = `700 italic ${fontSize}px ${FONTS.boldItalic}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        (ctx as any).letterSpacing = `${14 * scale}px`;

        // First: draw flag inside the letters
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000';
        ctx.fillText('ASAP', W / 2, H / 2);

        ctx.globalCompositeOperation = 'source-in';
        ctx.drawImage(waveCanvas, 0, 0, flagW, flagH, 0, 0, W, H);

        // Then: draw 3D extrusion BEHIND the flag text
        ctx.globalCompositeOperation = 'destination-over';
        const depth = Math.round(10 * scale);
        for (let d = 1; d <= depth; d++) {
          ctx.fillStyle = '#0d0d0d';
          ctx.fillText('ASAP', W / 2 + d * 0.8, H / 2 + d * 0.8);
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.restore();
      };

      if (prefersReduced) {
        drawFrame(0);
        return;
      }

      const startTime = performance.now();
      let lastFrame = 0;

      const animate = (now: number) => {
        if (cancelled) return;
        if (now - lastFrame < 33) {
          rafRef.current = requestAnimationFrame(animate);
          return;
        }
        lastFrame = now;
        drawFrame((now - startTime) / 1000);
        if (!cancelled) rafRef.current = requestAnimationFrame(animate);
      };

      rafRef.current = requestAnimationFrame(animate);
    };
    img.src = dataUri;
    } // end startRendering

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
    };
  }, [scale]);

  return (
    <View style={styles.container} accessibilityRole="header" accessibilityLabel="ASAP">
      <div style={{ position: 'relative' as const, display: 'inline-block' as const }}>
          {/* Invisible text to size the container — extra paddingRight for italic overhang */}
          <div
            aria-hidden="true"
            style={{
              fontFamily: FONTS.boldItalic,
              fontSize: 260 * scale,
              fontWeight: 700,
              fontStyle: 'italic',
              letterSpacing: 14 * scale,
              textAlign: 'center' as const,
              lineHeight: 1.1,
              visibility: 'hidden' as const,
              userSelect: 'none' as const,
              paddingRight: 80 * scale,
            }}
          >
            ASAP
          </div>
          {/* Canvas rendered directly — no URL swapping, zero flicker */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            style={{
              position: 'absolute' as const,
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none' as const,
            }}
          />
        </div>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
