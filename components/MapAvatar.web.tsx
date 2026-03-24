import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';

export default function MapAvatar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;

    let cancelled = false;

    // Inject CSS ripple animation once
    if (!document.getElementById('map-avatar-ripple-css')) {
      const style = document.createElement('style');
      style.id = 'map-avatar-ripple-css';
      style.textContent = `
        @keyframes mapAvatarRipple {
          0% { transform: translate(-50%,-50%) scale(1); opacity: 0.5; }
          100% { transform: translate(-50%,-50%) scale(4); opacity: 0; }
        }
        .map-avatar-ripple {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 2px solid #6B9EFF;
          transform: translate(-50%,-50%) scale(1);
          opacity: 0;
          animation: mapAvatarRipple 3s ease-out infinite;
          pointer-events: none;
        }
        .map-avatar-ripple:nth-child(2) { animation-delay: 1s; }
        .map-avatar-ripple:nth-child(3) { animation-delay: 2s; }
      `;
      document.head.appendChild(style);
    }

    (async () => {
      const THREE = await import('three');
      if (cancelled || !containerRef.current) return;

      const container = containerRef.current;
      const w = container.clientWidth || 96;
      const h = container.clientHeight || 96;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
      camera.position.set(0, 1.8, 3.5);
      camera.lookAt(0, 0.6, 0);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      container.appendChild(renderer.domElement);
      renderer.domElement.style.pointerEvents = 'none';

      // Lighting — softer ambient, key + fill
      scene.add(new THREE.AmbientLight(0x606060, 1.2));
      const key = new THREE.DirectionalLight(0xffffff, 0.9);
      key.position.set(2, 4, 3);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0x6B9EFF, 0.25);
      fill.position.set(-2, 2, -1);
      scene.add(fill);

      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6, metalness: 0.35 });

      // Torso — tapered capsule-like shape
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.55, 8, 16), darkMat);
      torso.position.y = 0.1;
      scene.add(torso);

      // Head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 20), darkMat);
      head.position.y = 0.7;
      scene.add(head);

      // Shoulders
      const shoulderMat = darkMat.clone();
      const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), shoulderMat);
      lShoulder.position.set(-0.27, 0.32, 0);
      scene.add(lShoulder);
      const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), shoulderMat);
      rShoulder.position.set(0.27, 0.32, 0);
      scene.add(rShoulder);

      // Arms — slightly tapered
      const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.55, 8), darkMat);
      lArm.position.set(-0.27, -0.01, 0);
      lArm.rotation.z = 0.08;
      scene.add(lArm);
      const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.55, 8), darkMat);
      rArm.position.set(0.27, -0.01, 0);
      rArm.rotation.z = -0.08;
      scene.add(rArm);

      // Legs
      const lLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.6, 8), darkMat);
      lLeg.position.set(-0.09, -0.58, 0);
      scene.add(lLeg);
      const rLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.6, 8), darkMat);
      rLeg.position.set(0.09, -0.58, 0);
      scene.add(rLeg);

      // Glass dot (location indicator at feet)
      const dotGeo = new THREE.SphereGeometry(0.08, 16, 16);
      const dotMat = new THREE.MeshPhysicalMaterial({
        color: 0x6B9EFF,
        transparent: true,
        opacity: 0.65,
        roughness: 0.05,
        clearcoat: 1.0,
      });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.y = -0.88;
      dot.scale.y = 0.4;
      scene.add(dot);

      let rafId = 0;
      const animate = (now: number) => {
        if (cancelled) return;
        const t = now * 0.001;
        // Gentle breathing sway
        torso.rotation.y = Math.sin(t * 0.4) * 0.03;
        head.rotation.y = Math.sin(t * 0.4 + 0.2) * 0.04;
        // Subtle bob
        const bob = Math.sin(t * 0.8) * 0.005;
        torso.position.y = 0.1 + bob;
        head.position.y = 0.7 + bob;

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };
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
    <View style={styles.container} pointerEvents="none" accessibilityLabel="Your location on the map">
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {/* CSS ripple rings */}
      <div className="map-avatar-ripple" />
      <div className="map-avatar-ripple" />
      <div className="map-avatar-ripple" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 96,
    height: 96,
    marginLeft: -48,
    marginTop: -48,
    zIndex: 5,
  },
});
