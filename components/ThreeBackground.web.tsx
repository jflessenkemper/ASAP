import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type * as THREE from 'three';
// Three.js is dynamically imported inside useEffect to keep it out of the initial bundle (~640KB)

const MAX_RIPPLES = 5;

const VERTEX_SHADER = `
  uniform float uTime;
  uniform vec2 uRippleOrigins[${MAX_RIPPLES}];
  uniform float uRippleTimes[${MAX_RIPPLES}];
  uniform int uRippleCount;
  varying float vElevation;

  //
  // 2D Simplex noise (compact GLSL implementation)
  //
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289v2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,   // (3.0-sqrt(3.0))/6.0
      0.366025403784439,   // 0.5*(sqrt(3.0)-1.0)
     -0.577350269189626,   // -1.0 + 2.0 * C.x
      0.024390243902439    // 1.0 / 41.0
    );
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289v2(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x_ = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x_) - 0.5;
    vec3 ox = floor(x_ + 0.5);
    vec3 a0 = x_ - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vec3 pos = position;

    // Layer two noise octaves for organic feel — displace Z so waves face the viewer
    float n1 = snoise(vec2(pos.x * 0.35, pos.y * 0.35 + uTime * 0.12));
    float n2 = snoise(vec2(pos.x * 0.8 + 3.0, pos.y * 0.8 - uTime * 0.08));

    float elevation = n1 * 0.35 + n2 * 0.12;

    // Add ripple displacements
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      if (i >= uRippleCount) break;
      float age = uTime - uRippleTimes[i];
      if (age < 0.0 || age > 2.5) continue;

      float dist = distance(pos.xy, uRippleOrigins[i]);
      float radius = age * 3.0;
      float ringWidth = 1.2;
      float ring = exp(-pow((dist - radius) / ringWidth, 2.0));
      float fade = 1.0 - smoothstep(0.0, 2.5, age);
      float wave = sin(dist * 4.0 - age * 8.0) * ring * fade * 0.35;
      elevation += wave;
    }

    pos.z += elevation;

    vElevation = elevation;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  varying float vElevation;

  void main() {
    // Base dark grey (5% lighter than #212121)
    vec3 baseColor = vec3(0.12, 0.12, 0.12);

    // Peaks get subtly lighter with a hint of blue
    float t = smoothstep(-0.1, 0.4, vElevation);
    vec3 peakColor = vec3(0.149, 0.152, 0.163);  // slightly lighter, faint blue tint

    vec3 color = mix(baseColor, peakColor, t);
    gl_FragColor = vec4(color, 1.0);
  }
`;

// Australia overlay: same vertex displacement, but textured fragment
const AUS_VERTEX_SHADER = `
  uniform float uTime;
  uniform vec2 uRippleOrigins[${MAX_RIPPLES}];
  uniform float uRippleTimes[${MAX_RIPPLES}];
  uniform int uRippleCount;
  uniform vec3 uAusOffset; // world-space offset of the aus plane
  varying vec2 vUv;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289v2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289v2(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x_ = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x_) - 0.5;
    vec3 ox = floor(x_ + 0.5);
    vec3 a0 = x_ - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Compute world-space XY for ripple sampling
    vec2 worldXY = pos.xy + uAusOffset.xy;

    // Only ripple displacement — no ambient noise so it stays static when idle
    float elevation = 0.0;

    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      if (i >= uRippleCount) break;
      float age = uTime - uRippleTimes[i];
      if (age < 0.0 || age > 2.5) continue;
      float dist = distance(worldXY, uRippleOrigins[i]);
      float radius = age * 3.0;
      float ringWidth = 1.2;
      float ring = exp(-pow((dist - radius) / ringWidth, 2.0));
      float fade = 1.0 - smoothstep(0.0, 2.5, age);
      float wave = sin(dist * 4.0 - age * 8.0) * ring * fade * 0.12;
      elevation += wave;
    }

    pos.z += elevation;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const AUS_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec4 texColor = texture2D(uMap, vUv);
    gl_FragColor = vec4(texColor.rgb, texColor.a * uOpacity);
  }
`;

interface ThreeBackgroundProps {
  onReady?: () => void;
  paused?: boolean;
}

export default function ThreeBackground({ onReady, paused = false }: ThreeBackgroundProps) {
  const containerRef = useRef<View>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const frameIdRef = useRef<number>(0);
  const clockRef = useRef<any>(null);
  const renderRef = useRef<{ renderer: any; scene: any; camera: any; uniforms: any } | null>(null);

  // Lightweight resize handler — just update renderer + camera, no full re-init
  // (main setup useEffect also adds one, so this is removed to avoid duplicates)

  useEffect(() => {
    let cancelled = false;

    // Access the underlying DOM node from the RN Web View
    const container = containerRef.current as unknown as HTMLDivElement;
    if (!container) return;

    // Dynamic import keeps Three.js (~640KB) out of the initial bundle
    import('three').then((THREE) => {
    if (cancelled) return;

    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvasRef.current = canvas;

    // Get the actual DOM element (RN Web wraps View in a div)
    const domNode = (container as any)._nativeTag
      ? container
      : (container as any);

    // For react-native-web, the ref gives us the DOM element directly
    let mountTarget: HTMLElement;
    if (domNode instanceof HTMLElement) {
      mountTarget = domNode;
    } else {
      // Fallback: try to find the DOM node
      return;
    }
    mountTarget.appendChild(canvas);

    // Three.js setup — wrapped in try-catch so the app still works without WebGL
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
      });
    } catch {
      // WebGL unavailable (context limit reached, no GPU, etc.)
      canvas.remove();
      onReadyRef.current?.();
      return;
    }
    renderer.setClearColor(0x212121);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);

    // Wave mesh — a subdivided plane
    const geometry = new THREE.PlaneGeometry(12, 12, 100, 100);
    geometry.rotateZ(Math.PI); // rotate 180 degrees

    const uniforms = {
      uTime: { value: 0 },
      uRippleOrigins: { value: new Array(MAX_RIPPLES).fill(null).map(() => new THREE.Vector2(0, 0)) },
      uRippleTimes: { value: new Float32Array(MAX_RIPPLES).fill(-10) },
      uRippleCount: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      wireframe: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    // --- Australia SVG as a displaced shader mesh ---
    let ausPlane: THREE.Mesh | null = null;
    let ausPlaneGeo: THREE.PlaneGeometry | null = null;
    let ausPlaneMat: THREE.ShaderMaterial | null = null;
    let ausTexture: THREE.CanvasTexture | null = null;
    let ausSvgAspect = 1;

    // Shared uniforms for the australia overlay shader
    const ausUniforms = {
      uTime: uniforms.uTime,
      uRippleOrigins: uniforms.uRippleOrigins,
      uRippleTimes: uniforms.uRippleTimes,
      uRippleCount: uniforms.uRippleCount,
      uAusOffset: { value: new THREE.Vector3(0, 0, 0) },
      uMap: { value: null as THREE.Texture | null },
      uOpacity: { value: 0.3 },
    };

    const updateAusPlaneSize = () => {
      if (!ausPlane) return;
      // Calculate visible width at the aus plane's z position
      const ausZ = 1.5;
      const dist = camera.position.z - ausZ;
      const vFov = (camera.fov * Math.PI) / 180;
      const visibleHeight = 2 * Math.tan(vFov / 2) * dist;
      const visibleWidth = visibleHeight * camera.aspect;
      // Cap the model size on widescreen so it doesn't dominate the viewport
      const widthFraction = camera.aspect > 1.4 ? 0.45 : 0.9;
      const planeW = visibleWidth * widthFraction;
      const planeH = planeW / ausSvgAspect;
      const offsetY = -visibleHeight * 0.02;
      ausPlane.geometry.dispose();
      // Subdivide so the vertex shader displacement is smooth
      ausPlane.geometry = new THREE.PlaneGeometry(planeW, planeH, 80, 80);
      ausPlane.position.set(0, offsetY, ausZ);
      ausUniforms.uAusOffset.value.set(0, offsetY, 0);
    };

    // Load the pre-processed grey SVG (built by scripts/process-australia-svg.js)
    fetch('/australia-grey.svg')
      .then(r => r.text())
      .then(svgText => {
        const blob = new Blob([svgText], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          const cvs = document.createElement('canvas');
          cvs.width = 1024;
          cvs.height = Math.round(1024 * (img.height / img.width));
          const ctx = cvs.getContext('2d')!;
          ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
          URL.revokeObjectURL(url);

          ausTexture = new THREE.CanvasTexture(cvs);
          ausTexture.colorSpace = THREE.SRGBColorSpace;
          ausSvgAspect = img.width / img.height;
          ausUniforms.uMap.value = ausTexture;

          ausPlaneGeo = new THREE.PlaneGeometry(1, 1, 80, 80);
          ausPlaneMat = new THREE.ShaderMaterial({
            vertexShader: AUS_VERTEX_SHADER,
            fragmentShader: AUS_FRAGMENT_SHADER,
            uniforms: ausUniforms,
            transparent: true,
            side: THREE.DoubleSide,
          });
          ausPlane = new THREE.Mesh(ausPlaneGeo, ausPlaneMat);
          ausPlane.position.z = 1.5;
          scene.add(ausPlane);
          updateAusPlaneSize();
        };
        img.src = url;
      });

    // Ripple tracking
    let rippleIndex = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const addRipple = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(mesh);
      if (hits.length > 0) {
        const p = hits[0].point;
        const idx = rippleIndex % MAX_RIPPLES;
        uniforms.uRippleOrigins.value[idx].set(p.x, p.y);
        uniforms.uRippleTimes.value[idx] = uniforms.uTime.value;
        rippleIndex++;
        uniforms.uRippleCount.value = Math.min(rippleIndex, MAX_RIPPLES);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      addRipple(e.clientX, e.clientY);
    };

    document.addEventListener('pointerdown', onPointerDown);

    // Sizing
    const resize = () => {
      const width = mountTarget.clientWidth;
      const height = mountTarget.clientHeight;
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      updateAusPlaneSize();
    };
    resize();
    window.addEventListener('resize', resize);

    // Animation loop
    const clock = new THREE.Clock();
    clockRef.current = clock;
    renderRef.current = { renderer, scene, camera, uniforms };
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let firstFrame = true;
    const animate = () => {
      if (pausedRef.current && !firstFrame) {
        // Don't schedule another frame — resume() will restart
        frameIdRef.current = 0;
        return;
      }
      uniforms.uTime.value = prefersReduced ? 0 : clock.getElapsedTime();
      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        onReadyRef.current?.();
        if (prefersReduced) return; // Render once then stop
      }
      frameIdRef.current = requestAnimationFrame(animate);
    };
    animate();

    // Cleanup function
    cleanupRef.current = () => {
      cancelAnimationFrame(frameIdRef.current);
      window.removeEventListener('resize', resize);
      document.removeEventListener('pointerdown', onPointerDown);
      geometry.dispose();
      material.dispose();
      ausPlaneGeo?.dispose();
      ausPlaneMat?.dispose();
      ausTexture?.dispose();
      renderer.dispose();
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    };

    }); // end import('three').then()

    return () => {
      cancelled = true;
      cleanupRef.current?.();
    };
  }, []);

  // Resume the animation loop when unpaused
  useEffect(() => {
    if (!paused && renderRef.current && frameIdRef.current === 0) {
      const { renderer, scene, camera, uniforms } = renderRef.current;
      const clock = clockRef.current;
      if (!clock) return;
      const animate = () => {
        if (pausedRef.current) { frameIdRef.current = 0; return; }
        uniforms.uTime.value = clock.getElapsedTime();
        renderer.render(scene, camera);
        frameIdRef.current = requestAnimationFrame(animate);
      };
      frameIdRef.current = requestAnimationFrame(animate);
    }
  }, [paused]);

  return (
    <View
      ref={containerRef}
      style={styles.container}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#212121',
  },
});
