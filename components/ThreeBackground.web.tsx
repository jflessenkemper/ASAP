import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type * as THREE from 'three';
import { COLORS } from '../constants/theme';
// Three.js is dynamically imported inside useEffect to keep it out of the initial bundle (~640KB)

const MAX_RIPPLES = 5;

const VERTEX_SHADER = `
  uniform float uTime;
  uniform vec2 uRippleOrigins[${MAX_RIPPLES}];
  uniform float uRippleTimes[${MAX_RIPPLES}];
  uniform int uRippleCount;
  varying float vElevation;

  void main() {
    vec3 pos = position;
    float n1 = sin(pos.x * 0.45 + uTime * 0.9) * cos(pos.y * 0.35 + uTime * 0.55);
    float n2 = sin((pos.x + pos.y) * 0.22 - uTime * 0.8);
    float elevation = n1 * 0.35 + n2 * 0.12;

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
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  varying float vElevation;

  void main() {
    float mixVal = clamp(vElevation * 0.9 + 0.5, 0.0, 1.0);
    vec3 color = mix(uColor2, uColor1, mixVal);
    gl_FragColor = vec4(color, 0.48);
  }
`;

type RenderPayload = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  uniforms: any;
};

export default function ThreeBackground() {
  const containerRef = useRef<any>(null);
  const renderRef = useRef<RenderPayload | null>(null);
  const clockRef = useRef<THREE.Clock | null>(null);
  const frameIdRef = useRef(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // ... (other useEffects are unchanged) ...

  useEffect(() => {
    let unmounted = false;
    const initThree = async () => {
      const THREE = await import('three');
      clockRef.current = new THREE.Clock();
      if (!containerRef.current || unmounted) return;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
      camera.position.z = 7;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      (containerRef.current as HTMLDivElement).appendChild(renderer.domElement);

      const uniforms = {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color(COLORS.primary) },
        uColor2: { value: new THREE.Color(COLORS.primaryDark) },
        uRippleCount: { value: 0 },
        uRippleOrigins: { value: new Array(MAX_RIPPLES).fill(0).map(() => new THREE.Vector2(0, 0)) },
        uRippleTimes: { value: new Array(MAX_RIPPLES).fill(0) },
      };

      const geometry = new THREE.PlaneGeometry(30, 30, 150, 150);
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms,
        wireframe: true,
        transparent: true,
      });

      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      renderRef.current = { renderer, scene, camera, uniforms };

      const onResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };
      window.addEventListener('resize', onResize);
    };

    initThree();

    return () => {
      unmounted = true;
      if (frameIdRef.current) {
        cancelAnimationFrame(frameIdRef.current);
        frameIdRef.current = 0;
      }
      if (renderRef.current) {
        const { renderer, scene } = renderRef.current;
        if (scene) {
          scene.traverse((object: any) => {
            if (object.isMesh) {
              object.geometry?.dispose();
              if (Array.isArray(object.material)) {
                object.material.forEach((mat: any) => mat.dispose());
              } else {
                object.material?.dispose();
              }
            }
          });
        }
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentElement) {
             renderer.domElement.parentElement.removeChild(renderer.domElement);
          }
        }
      }
      renderRef.current = null;
      clockRef.current = null;
    };
  }, []);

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
