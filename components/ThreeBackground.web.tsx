import React, { useRef, useEffect } from 'react';
import { View } from 'react-native';
import type * as THREE from 'three';
import { COLORS } from '../constants/theme';

class StarField {
  // ... (class implementation from original file)
}

const ThreeBackground = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const animationFrameId = useRef<number>();

  useEffect(() => {
    let scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer, starField: StarField;
    const mount = mountRef.current;

    const init = () => {
      // Scene
      scene = new (THREE as any).Scene();

      // Camera
      camera = new (THREE as any).PerspectiveCamera(60, (mount?.clientWidth || 0) / (mount?.clientHeight || 0), 1, 1000);
      camera.position.z = 1;
      camera.rotation.x = Math.PI / 2;
      
      // Renderer
      renderer = new (THREE as any).WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(mount?.clientWidth, mount?.clientHeight);
      mount?.appendChild(renderer.domElement);

      // Starfield
      starField = new StarField(scene);
    };

    const animate = () => {
      starField.animate();
      renderer.render(scene, camera);
      animationFrameId.current = requestAnimationFrame(animate);
    };

    if (mount) {
      init();
      animate();
    }

    const handleResize = () => {
      if (mount && renderer && camera) {
        renderer.setSize(mount.clientWidth, mount.clientHeight);
        camera.aspect = mount.clientWidth / mount.clientHeight;
        camera.updateProjectionMatrix();
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
      if (mount && renderer) mount.removeChild(renderer.domElement);
    };
  }, []);

  return <View ref={mountRef as any} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: -1 }} />;
};

export default ThreeBackground;
