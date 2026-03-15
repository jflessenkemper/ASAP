import React, { useState, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { FONTS } from '../constants/theme';

// Material Design color palette
const M = {
  white: 'rgba(255,255,255,0.87)',
  whiteMedium: 'rgba(255,255,255,0.60)',
  whiteDisabled: 'rgba(255,255,255,0.53)',
  blue: '#64B5F6',
  blueLight: '#42A5F5',
  blueDark: '#1565C0',
  red: '#EF5350',
  green: '#66BB6A',
  amber: '#FFC107',
  orange: '#FF9800',
  purple: '#AB47BC',
  teal: '#26A69A',
  surface: 'rgba(255,255,255,0.06)',
  surfaceHover: 'rgba(255,255,255,0.10)',
  border: 'rgba(255,255,255,0.12)',
  borderFocus: 'rgba(33,150,243,0.5)',
  overlay: 'rgba(0,0,0,0.4)',
};

const glass = {
  background: 'rgba(255,255,255,0.06)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  border: `1px solid ${M.border}`,
  borderRadius: 12,
};

const glassInner = {
  ...glass,
  borderRadius: 8,
};

interface Props {
  onBackDown: () => void;
}

function BackArrow() {
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Respect prefers-reduced-motion
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, {
          toValue: 10,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bounce, {
          toValue: 0,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      accessibilityHidden
      style={{
        marginTop: 6,
        alignItems: 'center',
        transform: [{ translateY: bounce }],
      }}
    >
      <Text
        aria-hidden
        style={{
          fontSize: 24,
          color: 'rgba(255, 255, 255, 0.3)',
          fontFamily: FONTS.regular,
        }}
      >
        ▼
      </Text>
    </Animated.View>
  );
}

export default function DarkmorphismShowcase({ onBackDown }: Props) {
  const [checkA, setCheckA] = useState(true);
  const [checkB, setCheckB] = useState(false);
  const [radio, setRadio] = useState('opt1');
  const [toggle, setToggle] = useState(true);
  const [slider, setSlider] = useState(60);
  const [selectVal, setSelectVal] = useState('option1');

  return (
    <div className="dm-top-panel-scroll" style={{
      position: 'absolute' as const,
      inset: 0,
      overflowY: 'auto' as const,
      padding: '40px 24px 100px',
      fontFamily: FONTS.regular,
      color: M.white,
    }}>
      <style>{`
        .dm-top-panel-scroll::-webkit-scrollbar {
          width: 8px;
        }
        .dm-top-panel-scroll::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.04);
          border-radius: 4px;
          margin: 8px 0;
        }
        .dm-top-panel-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.12);
          border-radius: 4px;
          border: 2px solid transparent;
          background-clip: padding-box;
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }
        .dm-top-panel-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.22);
          border: 2px solid transparent;
          background-clip: padding-box;
        }
        .dm-top-panel-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(255,255,255,0.12) rgba(255,255,255,0.04);
        }
        .dm-showcase * { box-sizing: border-box; }

        .dm-section {
          background: ${glass.background};
          backdrop-filter: ${glass.backdropFilter};
          -webkit-backdrop-filter: ${glass.WebkitBackdropFilter};
          border: ${glass.border};
          border-radius: ${glass.borderRadius}px;
          padding: 24px;
          margin-bottom: 24px;
        }
        .dm-section-title {
          font-family: ${FONTS.bold};
          font-size: 14px;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: ${M.blue};
          margin-bottom: 20px;
        }

        /* Headings */
        .dm-h1 { font-family: ${FONTS.bold}; font-size: 48px; color: ${M.white}; margin: 0 0 8px; line-height: 1.2; }
        .dm-h2 { font-family: ${FONTS.bold}; font-size: 36px; color: ${M.white}; margin: 0 0 8px; line-height: 1.2; }
        .dm-h3 { font-family: ${FONTS.bold}; font-size: 28px; color: ${M.white}; margin: 0 0 8px; line-height: 1.3; }
        .dm-h4 { font-family: ${FONTS.bold}; font-size: 22px; color: ${M.white}; margin: 0 0 6px; line-height: 1.3; }
        .dm-h5 { font-family: ${FONTS.bold}; font-size: 18px; color: ${M.white}; margin: 0 0 6px; line-height: 1.4; }
        .dm-h6 { font-family: ${FONTS.bold}; font-size: 15px; color: ${M.whiteMedium}; margin: 0 0 6px; line-height: 1.4; letter-spacing: 1px; }

        /* Body text */
        .dm-body { font-size: 16px; color: ${M.white}; line-height: 1.6; margin: 0 0 12px; }
        .dm-body-secondary { font-size: 14px; color: ${M.whiteMedium}; line-height: 1.5; margin: 0 0 12px; }
        .dm-caption { font-size: 12px; color: ${M.whiteDisabled}; letter-spacing: 0.5px; margin: 0; }
        .dm-overline { font-size: 11px; color: ${M.blue}; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 4px; }
        .dm-link { color: ${M.blue}; text-decoration: none; cursor: pointer; transition: color 0.2s; }
        .dm-link:hover { color: ${M.blueLight}; text-decoration: underline; }
        .dm-code {
          font-family: monospace;
          font-size: 13px;
          background: rgba(255,255,255,0.08);
          color: ${M.blue};
          padding: 2px 8px;
          border-radius: 4px;
        }
        .dm-pre {
          font-family: monospace;
          font-size: 13px;
          background: rgba(0,0,0,0.3);
          border: 1px solid ${M.border};
          border-radius: 8px;
          padding: 16px;
          color: ${M.white};
          overflow-x: auto;
          margin: 0 0 12px;
        }
        .dm-blockquote {
          border-left: 3px solid ${M.blue};
          padding: 12px 20px;
          margin: 0 0 12px;
          background: rgba(33,150,243,0.06);
          border-radius: 0 8px 8px 0;
          color: ${M.whiteMedium};
          font-style: italic;
        }
        .dm-hr {
          border: none;
          height: 1px;
          background: ${M.border};
          margin: 16px 0;
        }
        .dm-mark {
          background: rgba(33,150,243,0.25);
          color: ${M.white};
          padding: 1px 6px;
          border-radius: 3px;
        }

        /* Buttons */
        .dm-btn {
          font-family: ${FONTS.bold};
          font-size: 14px;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          border: none;
          cursor: pointer;
          padding: 12px 28px;
          border-radius: 8px;
          transition: all 0.2s;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .dm-btn-primary {
          background: ${M.blue};
          color: #fff;
          box-shadow: 0 4px 16px rgba(33,150,243,0.3);
        }
        .dm-btn-primary:hover {
          background: ${M.blueLight};
          box-shadow: 0 6px 20px rgba(33,150,243,0.4);
        }
        .dm-btn-secondary {
          background: rgba(255,255,255,0.08);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          color: ${M.white};
          border: 1px solid ${M.border};
        }
        .dm-btn-secondary:hover {
          background: rgba(255,255,255,0.14);
        }
        .dm-btn-outlined {
          background: transparent;
          color: ${M.blue};
          border: 1px solid ${M.blue};
        }
        .dm-btn-outlined:hover {
          background: rgba(33,150,243,0.08);
        }
        .dm-btn-text {
          background: transparent;
          color: ${M.blue};
          padding: 12px 16px;
        }
        .dm-btn-text:hover {
          background: rgba(33,150,243,0.08);
          border-radius: 8px;
        }
        .dm-btn-danger {
          background: ${M.red};
          color: #fff;
          box-shadow: 0 4px 16px rgba(239,83,80,0.3);
        }
        .dm-btn-success {
          background: ${M.green};
          color: #fff;
          box-shadow: 0 4px 16px rgba(102,187,106,0.3);
        }
        .dm-btn-disabled {
          background: rgba(255,255,255,0.06);
          color: ${M.whiteDisabled};
          cursor: not-allowed;
          box-shadow: none;
        }
        .dm-btn-icon {
          width: 48px;
          height: 48px;
          border-radius: 50%;
          padding: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
        }
        .dm-fab {
          width: 56px;
          height: 56px;
          border-radius: 16px;
          background: ${M.blue};
          color: #fff;
          border: none;
          cursor: pointer;
          font-size: 24px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 6px 20px rgba(33,150,243,0.35);
          transition: all 0.2s;
        }
        .dm-fab:hover {
          box-shadow: 0 8px 28px rgba(33,150,243,0.45);
          transform: translateY(-2px);
        }

        /* Inputs */
        .dm-input, .dm-textarea, .dm-select {
          font-family: ${FONTS.regular};
          font-size: 16px;
          color: ${M.white};
          background: rgba(255,255,255,0.06);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid ${M.border};
          border-radius: 8px;
          padding: 14px 16px;
          width: 100%;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .dm-input:focus, .dm-textarea:focus, .dm-select:focus {
          border-color: ${M.blue};
          box-shadow: 0 0 0 3px rgba(33,150,243,0.15);
        }
        .dm-input::placeholder, .dm-textarea::placeholder {
          color: ${M.whiteDisabled};
        }
        .dm-input-disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
        .dm-textarea {
          min-height: 100px;
          resize: vertical;
        }
        .dm-select option {
          background: #2a2a2a;
          color: ${M.white};
        }
        .dm-label {
          font-family: ${FONTS.regular};
          font-size: 13px;
          color: ${M.whiteMedium};
          letter-spacing: 0.5px;
          margin-bottom: 6px;
          display: block;
        }
        .dm-input-group {
          margin-bottom: 16px;
        }

        /* Checkbox */
        .dm-checkbox {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          user-select: none;
          font-size: 16px;
          color: ${M.white};
          margin-right: 24px;
        }
        .dm-checkbox-box {
          width: 22px;
          height: 22px;
          border-radius: 4px;
          border: 2px solid ${M.border};
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
          flex-shrink: 0;
        }
        .dm-checkbox-box.checked {
          background: ${M.blue};
          border-color: ${M.blue};
        }
        .dm-checkbox-box.checked::after {
          content: '✓';
          color: #fff;
          font-size: 14px;
          font-weight: bold;
        }

        /* Radio */
        .dm-radio {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          user-select: none;
          font-size: 16px;
          color: ${M.white};
          margin-right: 24px;
        }
        .dm-radio-dot {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          border: 2px solid ${M.border};
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
          flex-shrink: 0;
        }
        .dm-radio-dot.selected {
          border-color: ${M.blue};
        }
        .dm-radio-dot.selected::after {
          content: '';
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: ${M.blue};
        }

        /* Toggle */
        .dm-toggle {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          cursor: pointer;
          user-select: none;
        }
        .dm-toggle-track {
          width: 48px;
          height: 28px;
          border-radius: 14px;
          background: rgba(255,255,255,0.15);
          position: relative;
          transition: background 0.2s;
          flex-shrink: 0;
        }
        .dm-toggle-track.on {
          background: ${M.blue};
        }
        .dm-toggle-thumb {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #fff;
          position: absolute;
          top: 3px;
          left: 3px;
          transition: transform 0.2s;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        }
        .dm-toggle-track.on .dm-toggle-thumb {
          transform: translateX(20px);
        }

        /* Range slider */
        .dm-range {
          width: 100%;
          -webkit-appearance: none;
          appearance: none;
          height: 4px;
          border-radius: 2px;
          background: rgba(255,255,255,0.15);
          outline: none;
        }
        .dm-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: ${M.blue};
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(33,150,243,0.4);
        }

        /* Progress */
        .dm-progress-track {
          width: 100%;
          height: 6px;
          background: rgba(255,255,255,0.1);
          border-radius: 3px;
          overflow: hidden;
        }
        .dm-progress-fill {
          height: 100%;
          border-radius: 3px;
          transition: width 0.5s ease;
        }

        /* Chips/Badges */
        .dm-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: 16px;
          font-size: 13px;
          font-family: ${FONTS.regular};
          letter-spacing: 0.5px;
          border: 1px solid ${M.border};
          background: rgba(255,255,255,0.06);
          color: ${M.white};
          cursor: pointer;
          transition: all 0.2s;
          margin: 4px;
        }
        .dm-chip:hover { background: rgba(255,255,255,0.12); }
        .dm-chip-blue { border-color: rgba(33,150,243,0.4); background: rgba(33,150,243,0.12); color: ${M.blueLight}; }
        .dm-chip-red { border-color: rgba(239,83,80,0.4); background: rgba(239,83,80,0.12); color: ${M.red}; }
        .dm-chip-green { border-color: rgba(102,187,106,0.4); background: rgba(102,187,106,0.12); color: ${M.green}; }
        .dm-chip-amber { border-color: rgba(255,193,7,0.4); background: rgba(255,193,7,0.12); color: ${M.amber}; }

        .dm-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 22px;
          height: 22px;
          padding: 0 6px;
          border-radius: 11px;
          font-size: 11px;
          font-weight: bold;
          font-family: ${FONTS.bold};
          color: #fff;
        }

        /* Card */
        .dm-card {
          background: rgba(255,255,255,0.06);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid ${M.border};
          border-radius: 16px;
          overflow: hidden;
          transition: all 0.2s;
        }
        .dm-card:hover {
          border-color: rgba(255,255,255,0.2);
          box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        }
        .dm-card-body { padding: 20px; }
        .dm-card-footer {
          padding: 12px 20px;
          border-top: 1px solid ${M.border};
          display: flex;
          justify-content: flex-end;
          gap: 8px;
        }

        /* Table */
        .dm-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 14px;
        }
        .dm-table th {
          text-align: left;
          padding: 12px 16px;
          font-family: ${FONTS.bold};
          font-size: 12px;
          letter-spacing: 1px;
          text-transform: uppercase;
          color: ${M.blue};
          border-bottom: 2px solid ${M.border};
        }
        .dm-table td {
          padding: 12px 16px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          color: ${M.white};
        }
        .dm-table tr:hover td {
          background: rgba(255,255,255,0.03);
        }

        /* List */
        .dm-list { list-style: none; padding: 0; margin: 0; }
        .dm-list-item {
          padding: 14px 16px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          display: flex;
          align-items: center;
          gap: 14px;
          transition: background 0.2s;
          cursor: pointer;
        }
        .dm-list-item:hover { background: rgba(255,255,255,0.04); }
        .dm-list-item:last-child { border-bottom: none; }
        .dm-list-icon {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          flex-shrink: 0;
        }

        /* Alert */
        .dm-alert {
          padding: 14px 20px;
          border-radius: 8px;
          font-size: 14px;
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
        }
        .dm-alert-info { background: rgba(33,150,243,0.12); border: 1px solid rgba(33,150,243,0.3); color: ${M.blueLight}; }
        .dm-alert-success { background: rgba(102,187,106,0.12); border: 1px solid rgba(102,187,106,0.3); color: ${M.green}; }
        .dm-alert-warning { background: rgba(255,193,7,0.12); border: 1px solid rgba(255,193,7,0.3); color: ${M.amber}; }
        .dm-alert-error { background: rgba(239,83,80,0.12); border: 1px solid rgba(239,83,80,0.3); color: ${M.red}; }

        /* Tabs */
        .dm-tabs {
          display: flex;
          border-bottom: 2px solid ${M.border};
          margin-bottom: 16px;
        }
        .dm-tab {
          padding: 12px 24px;
          font-family: ${FONTS.bold};
          font-size: 13px;
          letter-spacing: 1px;
          text-transform: uppercase;
          color: ${M.whiteDisabled};
          cursor: pointer;
          border-bottom: 2px solid transparent;
          margin-bottom: -2px;
          transition: all 0.2s;
        }
        .dm-tab:hover { color: ${M.whiteMedium}; }
        .dm-tab.active { color: ${M.blue}; border-bottom-color: ${M.blue}; }

        /* Tooltip hint */
        .dm-tooltip-wrapper { position: relative; display: inline-block; }
        .dm-tooltip-wrapper:hover .dm-tooltip { opacity: 1; transform: translateY(0); }
        .dm-tooltip {
          position: absolute;
          bottom: calc(100% + 8px);
          left: 50%;
          transform: translateX(-50%) translateY(4px);
          background: rgba(40,40,40,0.95);
          border: 1px solid ${M.border};
          color: ${M.white};
          font-size: 12px;
          padding: 6px 12px;
          border-radius: 6px;
          white-space: nowrap;
          opacity: 0;
          transition: all 0.2s;
          pointer-events: none;
        }

        /* Avatar */
        .dm-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: rgba(33,150,243,0.2);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-family: ${FONTS.bold};
          font-size: 16px;
          color: ${M.blue};
          flex-shrink: 0;
        }

        /* Skeleton loader */
        @keyframes dm-shimmer {
          0% { background-position: -200px 0; }
          100% { background-position: 200px 0; }
        }
        .dm-skeleton {
          background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.1) 50%, rgba(255,255,255,0.04) 75%);
          background-size: 400px 100%;
          animation: dm-shimmer 1.5s infinite;
          border-radius: 6px;
        }

        /* Divider with text */
        .dm-divider-text {
          display: flex;
          align-items: center;
          gap: 16px;
          color: ${M.whiteDisabled};
          font-size: 12px;
          letter-spacing: 1px;
          margin: 16px 0;
        }
        .dm-divider-text::before, .dm-divider-text::after {
          content: '';
          flex: 1;
          height: 1px;
          background: ${M.border};
        }

        /* Snackbar */
        .dm-snackbar {
          display: inline-flex;
          align-items: center;
          gap: 16px;
          padding: 14px 20px;
          background: rgba(50,50,50,0.95);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid ${M.border};
          border-radius: 8px;
          font-size: 14px;
          color: ${M.white};
        }
        .dm-snackbar-action {
          color: ${M.blue};
          font-family: ${FONTS.bold};
          text-transform: uppercase;
          font-size: 13px;
          letter-spacing: 1px;
          cursor: pointer;
          background: none;
          border: none;
        }

        /* Row utilities */
        .dm-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 12px; }
        .dm-col { flex: 1; min-width: 200px; }
        @media (prefers-reduced-motion: reduce) {
          .dm-btn, .dm-card, .dm-link, .dm-fab, .dm-chip, .dm-list-item, .dm-toggle-track, .dm-toggle-thumb, .dm-input, .dm-textarea, .dm-select, .dm-tab, .dm-checkbox-box, .dm-radio-dot, .dm-progress-fill { transition: none !important; }
          .dm-fab:hover { transform: none; }
          .dm-skeleton { animation: none; }
        }
      `}</style>

      <div className="dm-showcase">
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div className="dm-overline">DESIGN SYSTEM</div>
          <h1 className="dm-h1">Darkmorphism</h1>
          <p className="dm-body-secondary">
            Every HTML element and control — glassmorphism meets dark mode with the Material Design palette.
          </p>
        </div>

        {/* ─── TYPOGRAPHY ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Typography</div>
          <h1 className="dm-h1">Heading 1</h1>
          <h2 className="dm-h2">Heading 2</h2>
          <h3 className="dm-h3">Heading 3</h3>
          <h4 className="dm-h4">Heading 4</h4>
          <h5 className="dm-h5">Heading 5</h5>
          <h6 className="dm-h6">Heading 6</h6>
          <hr className="dm-hr" />
          <p className="dm-body">
            Body text — The quick brown fox jumps over the lazy dog. This is <strong>bold text</strong>, this is <em>italic text</em>, and this is <a href="#" className="dm-link">a hyperlink</a>.
          </p>
          <p className="dm-body-secondary">
            Secondary body — Used for descriptions, helper text, and less prominent information.
          </p>
          <p className="dm-caption">Caption — Timestamps, metadata, supplementary details</p>
          <div className="dm-overline">Overline Label</div>
          <hr className="dm-hr" />
          <p className="dm-body">
            Inline code: <code className="dm-code">const x = 42;</code> and <mark className="dm-mark">highlighted text</mark>.
          </p>
          <pre className="dm-pre">{`// Code block
function greet(name: string) {
  return \`Hello, \${name}!\`;
}`}</pre>
          <blockquote className="dm-blockquote">
            "Design is not just what it looks like and feels like. Design is how it works." — Steve Jobs
          </blockquote>
        </div>

        {/* ─── BUTTONS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Buttons</div>
          <div className="dm-row">
            <button className="dm-btn dm-btn-primary">Primary</button>
            <button className="dm-btn dm-btn-secondary">Secondary</button>
            <button className="dm-btn dm-btn-outlined">Outlined</button>
            <button className="dm-btn dm-btn-text">Text</button>
          </div>
          <div className="dm-row">
            <button className="dm-btn dm-btn-danger">Danger</button>
            <button className="dm-btn dm-btn-success">Success</button>
            <button className="dm-btn dm-btn-disabled" disabled>Disabled</button>
          </div>
          <div className="dm-row">
            <button className="dm-btn dm-btn-primary dm-btn-icon" aria-label="Add">+</button>
            <button className="dm-btn dm-btn-secondary dm-btn-icon" aria-label="Edit">✎</button>
            <button className="dm-btn dm-btn-outlined dm-btn-icon" aria-label="Close">✕</button>
            <button className="dm-fab" aria-label="Add item">+</button>
          </div>
          <div className="dm-row" style={{ marginTop: 8 }}>
            <div className="dm-tooltip-wrapper">
              <button className="dm-btn dm-btn-primary">Hover me</button>
              <div className="dm-tooltip">Tooltip content</div>
            </div>
          </div>
        </div>

        {/* ─── TEXT INPUTS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Text Inputs</div>
          <div className="dm-row">
            <div className="dm-col">
              <div className="dm-input-group">
                <label className="dm-label" htmlFor="dm-fullname">Full Name</label>
                <input id="dm-fullname" className="dm-input" type="text" placeholder="Enter your name..." />
              </div>
            </div>
            <div className="dm-col">
              <div className="dm-input-group">
                <label className="dm-label" htmlFor="dm-email">Email Address</label>
                <input id="dm-email" className="dm-input" type="email" placeholder="you@example.com" />
              </div>
            </div>
          </div>
          <div className="dm-row">
            <div className="dm-col">
              <div className="dm-input-group">
                <label className="dm-label" htmlFor="dm-password">Password</label>
                <input id="dm-password" className="dm-input" type="password" placeholder="••••••••" />
              </div>
            </div>
            <div className="dm-col">
              <div className="dm-input-group">
                <label className="dm-label" htmlFor="dm-disabled">Disabled Input</label>
                <input id="dm-disabled" className="dm-input dm-input-disabled" type="text" value="Cannot edit" disabled />
              </div>
            </div>
          </div>
          <div className="dm-input-group">
            <label className="dm-label" htmlFor="dm-search">Search</label>
            <input id="dm-search" className="dm-input" type="search" placeholder="🔍  Search for anything..." />
          </div>
          <div className="dm-input-group">
            <label className="dm-label" htmlFor="dm-number">Number</label>
            <input id="dm-number" className="dm-input" type="number" placeholder="0" style={{ maxWidth: 200 }} />
          </div>
          <div className="dm-input-group">
            <label className="dm-label" htmlFor="dm-date">Date</label>
            <input id="dm-date" className="dm-input" type="date" style={{ maxWidth: 240, colorScheme: 'dark' }} />
          </div>
          <div className="dm-input-group">
            <label className="dm-label" htmlFor="dm-message">Message</label>
            <textarea id="dm-message" className="dm-textarea" placeholder="Write your message here..." />
          </div>
        </div>

        {/* ─── SELECT / DROPDOWN ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Select / Dropdown</div>
          <div className="dm-input-group" style={{ maxWidth: 320 }}>
            <label className="dm-label" htmlFor="dm-select">Choose an option</label>
            <select
              id="dm-select"
              className="dm-select"
              value={selectVal}
              onChange={(e) => setSelectVal(e.target.value)}
              style={{ colorScheme: 'dark' }}
            >
              <option value="option1">Option 1 — Default</option>
              <option value="option2">Option 2 — Alternative</option>
              <option value="option3">Option 3 — Another choice</option>
            </select>
          </div>
        </div>

        {/* ─── CHECKBOXES, RADIOS, TOGGLES ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Checkboxes, Radios &amp; Toggles</div>

          <div style={{ marginBottom: 20 }}>
            <label className="dm-label" style={{ marginBottom: 12 }}>Checkboxes</label>
            <div className="dm-row">
              <label className="dm-checkbox" role="checkbox" aria-checked={checkA} tabIndex={0} onClick={() => setCheckA(!checkA)} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCheckA(!checkA); } }}>
                <div className={`dm-checkbox-box ${checkA ? 'checked' : ''}`} />
                Checked option
              </label>
              <label className="dm-checkbox" role="checkbox" aria-checked={checkB} tabIndex={0} onClick={() => setCheckB(!checkB)} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCheckB(!checkB); } }}>
                <div className={`dm-checkbox-box ${checkB ? 'checked' : ''}`} />
                Unchecked option
              </label>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label className="dm-label" style={{ marginBottom: 12 }}>Radio Buttons</label>
            <div className="dm-row" role="radiogroup" aria-label="Radio button options">
              {['opt1', 'opt2', 'opt3'].map((opt) => (
                <label key={opt} className="dm-radio" role="radio" aria-checked={radio === opt} tabIndex={0} onClick={() => setRadio(opt)} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setRadio(opt); } }}>
                  <div className={`dm-radio-dot ${radio === opt ? 'selected' : ''}`} />
                  {opt === 'opt1' ? 'First' : opt === 'opt2' ? 'Second' : 'Third'}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="dm-label" style={{ marginBottom: 12 }}>Toggle Switch</label>
            <div className="dm-row">
              <label className="dm-toggle" role="switch" aria-checked={toggle} tabIndex={0} onClick={() => setToggle(!toggle)} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setToggle(!toggle); } }}>
                <div className={`dm-toggle-track ${toggle ? 'on' : ''}`}>
                  <div className="dm-toggle-thumb" />
                </div>
                <span style={{ color: M.white, fontSize: 16 }}>
                  {toggle ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* ─── SLIDER / RANGE ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Slider / Range</div>
          <label className="dm-label" htmlFor="dm-volume">Volume: {slider}%</label>
          <input
            id="dm-volume"
            className="dm-range"
            type="range"
            min="0"
            max="100"
            value={slider}
            onChange={(e) => setSlider(Number(e.target.value))}
          />
        </div>

        {/* ─── PROGRESS BARS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Progress Bars</div>
          <label className="dm-label">Upload — 72%</label>
          <div className="dm-progress-track" style={{ marginBottom: 16 }} role="progressbar" aria-valuenow={72} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
            <div className="dm-progress-fill" style={{ width: '72%', background: M.blue }} />
          </div>
          <label className="dm-label">Success — 100%</label>
          <div className="dm-progress-track" style={{ marginBottom: 16 }} role="progressbar" aria-valuenow={100} aria-valuemin={0} aria-valuemax={100} aria-label="Success progress">
            <div className="dm-progress-fill" style={{ width: '100%', background: M.green }} />
          </div>
          <label className="dm-label">Warning — 45%</label>
          <div className="dm-progress-track" style={{ marginBottom: 16 }} role="progressbar" aria-valuenow={45} aria-valuemin={0} aria-valuemax={100} aria-label="Warning progress">
            <div className="dm-progress-fill" style={{ width: '45%', background: M.amber }} />
          </div>
          <label className="dm-label">Error — 15%</label>
          <div className="dm-progress-track" role="progressbar" aria-valuenow={15} aria-valuemin={0} aria-valuemax={100} aria-label="Error progress">
            <div className="dm-progress-fill" style={{ width: '15%', background: M.red }} />
          </div>
        </div>

        {/* ─── CHIPS & BADGES ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Chips &amp; Badges</div>
          <div className="dm-row">
            <span className="dm-chip">Default</span>
            <span className="dm-chip dm-chip-blue">Info</span>
            <span className="dm-chip dm-chip-green">Success</span>
            <span className="dm-chip dm-chip-red">Error</span>
            <span className="dm-chip dm-chip-amber">Warning</span>
            <span className="dm-chip">Closable ✕</span>
          </div>
          <div className="dm-row" style={{ marginTop: 8 }}>
            <span>Badges:</span>
            <span className="dm-badge" style={{ background: M.blue }}>4</span>
            <span className="dm-badge" style={{ background: M.red }}>12</span>
            <span className="dm-badge" style={{ background: M.green }}>✓</span>
            <span className="dm-badge" style={{ background: M.amber, color: '#000' }}>!</span>
          </div>
        </div>

        {/* ─── ALERTS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Alerts</div>
          <div className="dm-alert dm-alert-info" role="status">ℹ️ This is an informational alert.</div>
          <div className="dm-alert dm-alert-success" role="status">✅ Operation completed successfully.</div>
          <div className="dm-alert dm-alert-warning" role="alert">⚠️ Please review before continuing.</div>
          <div className="dm-alert dm-alert-error" role="alert">❌ Something went wrong. Try again.</div>
        </div>

        {/* ─── TABS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Tabs</div>
          <div className="dm-tabs" role="tablist">
            <div className="dm-tab active" role="tab" aria-selected={true} tabIndex={0}>Overview</div>
            <div className="dm-tab" role="tab" aria-selected={false} tabIndex={-1}>Details</div>
            <div className="dm-tab" role="tab" aria-selected={false} tabIndex={-1}>Settings</div>
            <div className="dm-tab" role="tab" aria-selected={false} tabIndex={-1}>History</div>
          </div>
          <p className="dm-body-secondary">Tab content area — switch between views.</p>
        </div>

        {/* ─── CARDS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Cards</div>
          <div className="dm-row">
            <div className="dm-col">
              <div className="dm-card">
                <div className="dm-card-body">
                  <div className="dm-overline">Featured</div>
                  <h4 className="dm-h4" style={{ marginTop: 4 }}>Glass Card</h4>
                  <p className="dm-body-secondary" style={{ marginBottom: 0 }}>
                    A frosted glass card with subtle border and hover elevation.
                  </p>
                </div>
                <div className="dm-card-footer">
                  <button className="dm-btn dm-btn-text" style={{ padding: '8px 12px', fontSize: 12, minHeight: 44 }}>Cancel</button>
                  <button className="dm-btn dm-btn-primary" style={{ padding: '8px 20px', fontSize: 12, minHeight: 44 }}>Confirm</button>
                </div>
              </div>
            </div>
            <div className="dm-col">
              <div className="dm-card">
                <div className="dm-card-body">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <div className="dm-avatar">JF</div>
                    <div>
                      <div style={{ fontFamily: FONTS.bold, fontSize: 16 }}>John Fletcher</div>
                      <div className="dm-caption">Active 2 min ago</div>
                    </div>
                  </div>
                  <p className="dm-body-secondary" style={{ marginBottom: 0 }}>
                    User card with avatar, name, and status indicator.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── TABLE ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Table</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="dm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Alice Johnson</td>
                  <td><span className="dm-chip dm-chip-green" style={{ margin: 0, padding: '2px 10px', fontSize: 12 }}>Active</span></td>
                  <td>Admin</td>
                  <td><button className="dm-btn dm-btn-text" style={{ padding: '4px 8px', fontSize: 13, minHeight: 44 }} aria-label="Edit Alice Johnson">Edit</button></td>
                </tr>
                <tr>
                  <td>Bob Smith</td>
                  <td><span className="dm-chip dm-chip-amber" style={{ margin: 0, padding: '2px 10px', fontSize: 12 }}>Pending</span></td>
                  <td>User</td>
                  <td><button className="dm-btn dm-btn-text" style={{ padding: '4px 8px', fontSize: 13, minHeight: 44 }} aria-label="Edit Bob Smith">Edit</button></td>
                </tr>
                <tr>
                  <td>Carol Williams</td>
                  <td><span className="dm-chip dm-chip-red" style={{ margin: 0, padding: '2px 10px', fontSize: 12 }}>Inactive</span></td>
                  <td>Viewer</td>
                  <td><button className="dm-btn dm-btn-text" style={{ padding: '4px 8px', fontSize: 13, minHeight: 44 }} aria-label="Edit Carol Williams">Edit</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ─── LIST ─── */}
        <div className="dm-section">
          <div className="dm-section-title">List</div>
          <ul className="dm-list" role="list">
            <li className="dm-list-item" role="button" tabIndex={0} aria-label="Inbox, 3 unread messages">
              <div className="dm-list-icon" style={{ background: 'rgba(33,150,243,0.15)' }}>📧</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: FONTS.bold, fontSize: 15 }}>Inbox</div>
                <div className="dm-caption">3 unread messages</div>
              </div>
              <span className="dm-badge" style={{ background: M.blue }}>3</span>
            </li>
            <li className="dm-list-item" role="button" tabIndex={0} aria-label="Tasks, all caught up">
              <div className="dm-list-icon" style={{ background: 'rgba(102,187,106,0.15)' }}>✅</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: FONTS.bold, fontSize: 15 }}>Tasks</div>
                <div className="dm-caption">All caught up!</div>
              </div>
            </li>
            <li className="dm-list-item" role="button" tabIndex={0} aria-label="Settings, account preferences">
              <div className="dm-list-icon" style={{ background: 'rgba(255,193,7,0.15)' }}>⚙️</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: FONTS.bold, fontSize: 15 }}>Settings</div>
                <div className="dm-caption">Account preferences</div>
              </div>
            </li>
          </ul>
        </div>

        {/* ─── AVATARS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Avatars</div>
          <div className="dm-row">
            <div className="dm-avatar">AB</div>
            <div className="dm-avatar" style={{ background: 'rgba(239,83,80,0.2)', color: M.red }}>CD</div>
            <div className="dm-avatar" style={{ background: 'rgba(102,187,106,0.2)', color: M.green }}>EF</div>
            <div className="dm-avatar" style={{ background: 'rgba(171,71,188,0.2)', color: M.purple }}>GH</div>
            <div className="dm-avatar" style={{ background: 'rgba(255,152,0,0.2)', color: M.orange, width: 56, height: 56, fontSize: 22 }}>LG</div>
          </div>
        </div>

        {/* ─── SNACKBAR ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Snackbar</div>
          <div className="dm-snackbar">
            <span>File uploaded successfully.</span>
            <button className="dm-snackbar-action">Undo</button>
          </div>
        </div>

        {/* ─── SKELETON LOADERS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Skeleton Loaders</div>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16 }} aria-hidden="true" role="presentation">
            <div className="dm-skeleton" style={{ width: 48, height: 48, borderRadius: '50%' }} />
            <div style={{ flex: 1 }}>
              <div className="dm-skeleton" style={{ height: 14, marginBottom: 8, width: '60%' }} />
              <div className="dm-skeleton" style={{ height: 10, width: '40%' }} />
            </div>
          </div>
          <div aria-hidden="true" role="presentation">
            <div className="dm-skeleton" style={{ height: 14, marginBottom: 8 }} />
            <div className="dm-skeleton" style={{ height: 14, marginBottom: 8, width: '85%' }} />
            <div className="dm-skeleton" style={{ height: 14, width: '70%' }} />
          </div>
        </div>

        {/* ─── DIVIDERS ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Dividers</div>
          <hr className="dm-hr" />
          <div className="dm-divider-text">OR</div>
          <hr className="dm-hr" />
        </div>

        {/* ─── MISCELLANEOUS HTML ─── */}
        <div className="dm-section">
          <div className="dm-section-title">Miscellaneous HTML</div>
          <p className="dm-body">
            Abbreviation: <abbr title="As Soon As Possible" style={{ color: M.blue, textDecoration: 'underline dotted', cursor: 'help' }}>ASAP</abbr>
          </p>
          <p className="dm-body">
            Subscript: H<sub>2</sub>O &nbsp;|&nbsp; Superscript: E=mc<sup>2</sup>
          </p>
          <p className="dm-body">
            <del style={{ color: M.whiteDisabled }}>Deleted text</del> &nbsp;→&nbsp; <ins style={{ color: M.green, textDecoration: 'none' }}>Inserted text</ins>
          </p>
          <p className="dm-body">
            Keyboard: <kbd style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 4, padding: '2px 8px', fontSize: 13 }}>Ctrl</kbd> + <kbd style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 4, padding: '2px 8px', fontSize: 13 }}>S</kbd>
          </p>
          <details style={{ marginBottom: 12, cursor: 'pointer' }}>
            <summary style={{ color: M.blue, fontFamily: FONTS.bold, fontSize: 15, marginBottom: 8, letterSpacing: 0.5 }}>
              Expandable Details ▸
            </summary>
            <div style={{ paddingLeft: 16, color: M.whiteMedium, fontSize: 14 }}>
              Hidden content revealed on click. Useful for FAQs or collapsible sections.
            </div>
          </details>
          <fieldset style={{ border: `1px solid ${M.border}`, borderRadius: 8, padding: 16, marginBottom: 12 }}>
            <legend style={{ color: M.blue, fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 1, padding: '0 8px' }}>FIELDSET</legend>
            <p className="dm-body-secondary" style={{ margin: 0 }}>Grouped content inside a fieldset with legend.</p>
          </fieldset>
          <p className="dm-body">
            Color input: <label htmlFor="dm-color" className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>Color picker</label><input id="dm-color" type="color" defaultValue="#2196F3" style={{ verticalAlign: 'middle', marginLeft: 8, border: 'none', background: 'transparent', width: 36, height: 28, cursor: 'pointer' }} />
          </p>
          <p className="dm-body">
            File input: <label htmlFor="dm-file" className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>File upload</label><input id="dm-file" type="file" style={{ colorScheme: 'dark', fontSize: 14 }} />
          </p>
        </div>

        {/* ─── BACK BUTTON ─── */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 32, paddingBottom: 24 }}>
          <Pressable onPress={onBackDown} accessibilityRole="button" accessibilityLabel="Back to App">
            <View style={{
              borderRadius: 10,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.15)',
              overflow: 'hidden' as any,
            }}>
              <div style={{
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                paddingTop: 16,
                paddingBottom: 16,
                paddingLeft: 56,
                paddingRight: 56,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                <span style={{
                  fontFamily: FONTS.regular,
                  fontSize: 18,
                  color: 'rgba(255, 255, 255, 0.8)',
                  letterSpacing: 2,
                  textAlign: 'center' as const,
                }}>Back to App</span>
              </div>
            </View>
          </Pressable>
          <BackArrow />
        </div>
      </div>
    </div>
  );
}
