import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { AUSTRALIAN_FLAG_SVG } from '../assets/images/australian-flag';
import { FONTS } from '../constants/theme';

interface FlagHeadingProps {
  onFadeComplete?: () => void;
  scale?: number;
}

export default function FlagHeading({ onFadeComplete, scale = 1 }: FlagHeadingProps) {
  const flagDataUri = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(AUSTRALIAN_FLAG_SVG)))}`;

  useEffect(() => {
    onFadeComplete?.();
  }, []);

  return (
    <View style={styles.container} accessibilityRole="header" accessibilityLabel="ASAP">
      <div style={{ position: 'relative' as const }}>
          {/* 3D shadow layers behind */}
          <div
            className="flag-heading-shadow"
            aria-hidden="true"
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
                `${1.275 * scale}px ${1.275 * scale}px 0 #0d0d0d, ${2.55 * scale}px ${2.55 * scale}px 0 #0d0d0d, ${3.825 * scale}px ${3.825 * scale}px 0 #0d0d0d, ${5.1 * scale}px ${5.1 * scale}px 0 #0d0d0d`,
              WebkitTextStroke: '0px transparent',
            }}
          >
            ASAP
          </div>
          {/* Main flag-textured text on top */}
          <div
            aria-hidden="true"
            style={{
              position: 'relative' as const,
              fontFamily: FONTS.boldItalic,
              fontSize: 215 * scale,
              fontWeight: 700,
              fontStyle: 'italic',
              letterSpacing: 12 * scale,
              textAlign: 'center' as const,
              backgroundImage: `url("${flagDataUri}")`,
              backgroundSize: '117.625%',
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
              -webkit-text-fill-color: #0d0d0d;
            }
          `}</style>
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
