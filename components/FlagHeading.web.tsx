import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { AUSTRALIAN_FLAG_SVG } from '../assets/images/australian-flag';
import { FONTS } from '../constants/theme';

interface FlagHeadingProps {
  onFadeComplete?: () => void;
  scale?: number;
}

export default function FlagHeading({ onFadeComplete, scale = 1 }: FlagHeadingProps) {
  const [flagDataUri, setFlagDataUri] = useState('');

  useEffect(() => {
    const encoded = btoa(unescape(encodeURIComponent(AUSTRALIAN_FLAG_SVG)));
    setFlagDataUri(`data:image/svg+xml;base64,${encoded}`);
    onFadeComplete?.();
  }, []);

  return (
    <View style={styles.container}>
      {flagDataUri ? (
        <div style={{ position: 'relative' as const }}>
          {/* 3D shadow layers behind */}
          <div
            className="flag-heading-shadow"
            style={{
              position: 'absolute' as const,
              inset: 0,
              fontFamily: FONTS.boldItalic,
              fontSize: 215 * scale,
              fontWeight: 700,
              fontStyle: 'italic',
              letterSpacing: 12 * scale,
              textAlign: 'center' as const,
              lineHeight: 1.1,
              color: 'transparent',
              userSelect: 'none' as const,
              pointerEvents: 'none' as const,
              textShadow:
                `${1.5 * scale}px ${1.5 * scale}px 0 #111111, ${3 * scale}px ${3 * scale}px 0 #0e0e0e, ${4.5 * scale}px ${4.5 * scale}px 0 #0b0b0b, ${6 * scale}px ${6 * scale}px ${6 * scale}px rgba(0,0,0,0.6)`,
              WebkitTextStroke: '0px transparent',
            }}
          >
            ASAP
          </div>
          {/* Main flag-textured text on top */}
          <div
            style={{
              position: 'relative' as const,
              fontFamily: FONTS.boldItalic,
              fontSize: 215 * scale,
              fontWeight: 700,
              fontStyle: 'italic',
              letterSpacing: 12 * scale,
              textAlign: 'center' as const,
              backgroundImage: `url("${flagDataUri}")`,
              backgroundSize: '119.306%',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              color: 'transparent',
              lineHeight: 1.1,
              userSelect: 'none',
            }}
          >
            ASAP
          </div>
          <style>{`
            .flag-heading-shadow {
              -webkit-text-fill-color: #0e0e0e;
            }
          `}</style>
        </div>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
