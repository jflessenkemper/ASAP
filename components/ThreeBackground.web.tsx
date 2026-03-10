import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import * as THREE from 'three';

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

interface ThreeBackgroundProps {
  onReady?: () => void;
}

export default function ThreeBackground({ onReady }: ThreeBackgroundProps) {
  const containerRef = useRef<View>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    // Access the underlying DOM node from the RN Web View
    const container = containerRef.current as unknown as HTMLDivElement;
    if (!container) return;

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

    // Three.js setup
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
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

    // --- Australia SVG texture on plane ---
    let ausPlane: THREE.Mesh | null = null;
    let ausPlaneGeo: THREE.PlaneGeometry | null = null;
    let ausPlaneMat: THREE.MeshBasicMaterial | null = null;
    let ausSvgAspect = 1;

    const MAX_IPAD_WIDTH = 1024;

    const updateAusPlaneSize = () => {
      if (!ausPlane || !ausPlaneGeo) return;
      // Calculate visible width at the plane's z position
      const dist = camera.position.z - 1.5;
      const vFov = (camera.fov * Math.PI) / 180;
      const visibleHeight = 2 * Math.tan(vFov / 2) * dist;
      const visibleWidth = visibleHeight * camera.aspect;
      // Cap the effective width at largest iPhone width (430px)
      const viewportWidth = mountTarget.clientWidth;
      const widthScale = Math.min(viewportWidth, MAX_IPAD_WIDTH) / viewportWidth;
      const planeW = visibleWidth * 0.9 * widthScale;
      const planeH = planeW / ausSvgAspect;
      ausPlane.geometry.dispose();
      ausPlane.geometry = new THREE.PlaneGeometry(planeW, planeH);
      ausPlane.position.y = -visibleHeight * 0.02;
    };

    // Load the detailed SVG, recolor paths to grey, render to canvas, use as texture
    fetch('/australia.svg')
      .then(r => r.text())
      .then(svgText => {
        // Replace all fill colors with a uniform grey
        const recolored = svgText
          .replace(/fill="[^"]*"/g, 'fill="#888888"')
          .replace(/stroke="[^"]*"/g, 'stroke="none"');
        const blob = new Blob([recolored], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          const cvs = document.createElement('canvas');
          cvs.width = 1024;
          cvs.height = Math.round(1024 * (img.height / img.width));
          const ctx = cvs.getContext('2d')!;
          ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
          URL.revokeObjectURL(url);

          const tex = new THREE.CanvasTexture(cvs);
          tex.colorSpace = THREE.SRGBColorSpace;
          ausSvgAspect = img.width / img.height;
          ausPlaneGeo = new THREE.PlaneGeometry(1, 1);
          ausPlaneMat = new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.3,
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
    let frameId: number;
    const clock = new THREE.Clock();

    let firstFrame = true;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      uniforms.uTime.value = clock.getElapsedTime();
      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        onReadyRef.current?.();
      }
    };
    animate();

    // Cleanup function
    cleanupRef.current = () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('pointerdown', onPointerDown);
      geometry.dispose();
      material.dispose();
      ausPlaneGeo?.dispose();
      ausPlaneMat?.dispose();
      renderer.dispose();
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    };

    return () => {
      cleanupRef.current?.();
    };
  }, []);

  return (
    <View
      ref={containerRef}
      style={styles.container}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
  },
});
