import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';

export default function MapAvatar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;

    let cancelled = false;

    (async () => {
      const THREE = await import('three');
      if (cancelled || !containerRef.current) return;

      const container = containerRef.current;
      const w = container.clientWidth || 200;
      const h = container.clientHeight || 200;

      // Scene setup
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
      camera.position.set(0, 1.8, 4);
      camera.lookAt(0, 0.8, 0);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);
      renderer.domElement.style.pointerEvents = 'none';

      // Lighting
      const ambient = new THREE.AmbientLight(0x404040, 1.5);
      scene.add(ambient);
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
      dirLight.position.set(2, 4, 3);
      scene.add(dirLight);

      // Dark material for the person
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.3 });

      // Procedural person: cylinder body + sphere head
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.2, 16), darkMat);
      body.position.y = 0.6;
      scene.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), darkMat);
      head.position.y = 1.42;
      scene.add(head);

      // Arms
      const armMat = darkMat.clone();
      const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), armMat);
      leftArm.position.set(-0.37, 0.6, 0);
      leftArm.rotation.z = 0.15;
      scene.add(leftArm);

      const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), armMat);
      rightArm.position.set(0.37, 0.6, 0);
      rightArm.rotation.z = -0.15;
      scene.add(rightArm);

      // Legs
      const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 8), darkMat);
      leftLeg.position.set(-0.12, -0.1, 0);
      scene.add(leftLeg);

      const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 8), darkMat);
      rightLeg.position.set(0.12, -0.1, 0);
      scene.add(rightLeg);

      // Pulse ring
      const pulseGeo = new THREE.RingGeometry(0.3, 0.35, 64);
      const pulseMat = new THREE.MeshBasicMaterial({
        color: 0x646464,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
      pulseRing.rotation.x = -Math.PI / 2;
      pulseRing.position.y = 0.01;
      scene.add(pulseRing);

      // Animation
      const PULSE_INTERVAL = 30000; // 30 seconds
      const PULSE_DURATION = 2000;
      let lastPulseTime = performance.now();
      let rafId = 0;

      const animate = (now: number) => {
        if (cancelled) return;

        // Subtle idle sway
        const t = now * 0.001;
        body.rotation.y = Math.sin(t * 0.5) * 0.05;
        head.rotation.y = Math.sin(t * 0.5) * 0.05;

        // Pulse effect
        const elapsed = now - lastPulseTime;
        if (elapsed < PULSE_DURATION) {
          const progress = elapsed / PULSE_DURATION;
          const scale = 1 + progress * 8;
          pulseRing.scale.set(scale, scale, 1);
          pulseMat.opacity = 0.4 * (1 - progress);
        } else {
          pulseMat.opacity = 0;
          if (elapsed >= PULSE_INTERVAL) {
            lastPulseTime = now;
          }
        }

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };

      // Trigger first pulse after 2 seconds
      lastPulseTime = performance.now() - PULSE_INTERVAL + 2000;
      rafId = requestAnimationFrame(animate);

      cleanupRef.current = () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        renderer.dispose();
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
        scene.clear();
      };
    })();

    return () => {
      cancelled = true;
      cleanupRef.current?.();
    };
  }, []);

  return (
    <View style={styles.container} pointerEvents="none" accessibilityLabel="3D avatar on map">
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 200,
    height: 200,
    marginLeft: -100,
    marginTop: -100,
    zIndex: 5,
  },
});
