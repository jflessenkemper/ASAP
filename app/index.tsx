import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  useWindowDimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { Easing } from 'react-native';
import FlagHeading from '../components/FlagHeading';
import TypewriterText from '../components/TypewriterText';
import GlassmorphicButton from '../components/GlassmorphicButton';
import ThreeBackground from '../components/ThreeBackground';
import AquaGradientBackground from '../components/AquaGradientBackground';
import { COLORS, FONTS } from '../constants/theme';

const QUADRANT_SEQUENCE = ['TL', 'TR', 'BR', 'BL'] as const;

function Greeting({ visible }: { visible: boolean }) {
  const hour = new Date().getHours();
  let word: string, emoji: string, gradientClass: string;
  if (hour < 12) {
    word = 'Morning';
    emoji = ' ☀️';
    gradientClass = 'greeting-morning';
  } else if (hour < 18) {
    word = 'Afternoon';
    emoji = ' ⛅';
    gradientClass = 'greeting-afternoon';
  } else {
    word = 'Evening';
    emoji = ' 🌙';
    gradientClass = 'greeting-evening';
  }

  const fullText = `Good `;
  const coloredText = word;
  const totalLength = fullText.length + coloredText.length;
  const [charIndex, setCharIndex] = useState(0);
  const [greetingDone, setGreetingDone] = useState(false);

  // "What can we help you with?" typewriter
  const helpText = 'What can we help you with?';
  const [helpCharIndex, setHelpCharIndex] = useState(0);
  const [helpDone, setHelpDone] = useState(false);

  // Category selection
  const [categorySelected, setCategorySelected] = useState(false);
  const categoryFade = useRef(new Animated.Value(0)).current;

  // Issue prompt typewriter
  const issueText = 'Tell us about the issue you\'re having...';
  const [issueCharIndex, setIssueCharIndex] = useState(0);
  const [issueDone, setIssueDone] = useState(false);

  // Textarea fade
  const textareaFade = useRef(new Animated.Value(0)).current;

  // Greeting typewriter
  useEffect(() => {
    if (!visible) return;
    setCharIndex(0);
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setCharIndex(i);
      if (i >= totalLength) {
        clearInterval(interval);
        setGreetingDone(true);
      }
    }, 80);
    return () => clearInterval(interval);
  }, [visible]);

  // Help text typewriter (starts after greeting)
  useEffect(() => {
    if (!greetingDone) return;
    const delay = setTimeout(() => {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setHelpCharIndex(i);
        if (i >= helpText.length) {
          clearInterval(interval);
          setHelpDone(true);
        }
      }, 50);
      return () => clearInterval(interval);
    }, 300);
    return () => clearTimeout(delay);
  }, [greetingDone]);

  // Category button fade-in after help text done
  useEffect(() => {
    if (!helpDone || categorySelected) return;
    Animated.timing(categoryFade, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [helpDone]);

  // Issue text typewriter (starts after category selected)
  useEffect(() => {
    if (!categorySelected) return;
    const delay = setTimeout(() => {
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setIssueCharIndex(i);
        if (i >= issueText.length) {
          clearInterval(interval);
          setIssueDone(true);
        }
      }, 50);
      return () => clearInterval(interval);
    }, 300);
    return () => clearTimeout(delay);
  }, [categorySelected]);

  // Textarea fade-in after issue text done
  useEffect(() => {
    if (!issueDone) return;
    Animated.timing(textareaFade, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, [issueDone]);

  const handleCategoryPress = () => {
    Animated.timing(categoryFade, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setCategorySelected(true));
  };

  if (!visible) return null;

  const whiteChars = Math.min(charIndex, fullText.length);
  const coloredChars = Math.max(0, charIndex - fullText.length);
  const showEmoji = charIndex >= totalLength;

  return (
    <>
      <style>{`
        .greeting-morning { color: #FF9800; display: inline; }
        .greeting-afternoon { color: #2196F3; display: inline; }
        .greeting-evening { color: #CE93D8; display: inline; }
        .screen2-textarea {
          width: 100%;
          min-height: 120px;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 10px;
          color: rgba(255, 255, 255, 0.8);
          font-family: ${FONTS.regular};
          font-size: 18px;
          letter-spacing: 2px;
          padding: 16px 24px;
          resize: vertical;
          outline: none;
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
        }
        .screen2-textarea::placeholder {
          color: rgba(255, 255, 255, 0.3);
        }
      `}</style>

      {/* Greeting */}
      <div style={{
        position: 'absolute' as const,
        top: 40,
        left: 24,
        right: 24,
        fontFamily: FONTS.bold,
        fontSize: 42,
        fontWeight: 700,
        color: '#FFFFFF',
        userSelect: 'none' as const,
      }}>
        {fullText.slice(0, whiteChars)}<span className={gradientClass}>{coloredText.slice(0, coloredChars)}</span>{showEmoji ? emoji : ''}
      </div>

      {/* "What can we help you with?" + aqua underline */}
      {greetingDone && (
        <div style={{
          position: 'absolute' as const,
          top: 100,
          left: 24,
          right: 24,
          userSelect: 'none' as const,
        }}>
          {categorySelected && (
            <div style={{
              fontFamily: FONTS.regular,
              fontSize: 22,
              color: '#FFFFFF',
              marginBottom: 8,
            }}>
              🖥️ Technology
            </div>
          )}
          <div style={{
            fontFamily: FONTS.regular,
            fontSize: 22,
            color: 'rgba(255, 255, 255, 0.8)',
          }}>
            {helpText.slice(0, helpCharIndex)}
          </div>
          <div style={{
            height: 2,
            backgroundColor: COLORS.accent,
            marginTop: 8,
            width: helpCharIndex > 0 ? '100%' : '0%',
            transition: 'width 0.3s ease',
          }} />
          {/* Issue prompt typewriter */}
          {categorySelected && (
            <div style={{
              fontFamily: FONTS.regular,
              fontSize: 22,
              color: 'rgba(255, 255, 255, 0.8)',
              marginTop: 16,
            }}>
              {issueText.slice(0, issueCharIndex)}
            </div>
          )}
        </div>
      )}

      {/* Technology button (bottom) */}
      {helpDone && !categorySelected && (
        <Animated.View style={{
          position: 'absolute',
          bottom: 40,
          alignSelf: 'center',
          opacity: categoryFade,
        }}>
          <Pressable onPress={handleCategoryPress}>
            <View style={{
              borderRadius: 10,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.15)',
              overflow: 'hidden' as const,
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
                }}>🖥️ Technology</span>
              </div>
            </View>
          </Pressable>
        </Animated.View>
      )}

      {/* Glassmorphism textarea (bottom) */}
      {issueDone && (
        <Animated.View style={{
          position: 'absolute',
          bottom: 40,
          left: 24,
          right: 24,
          opacity: textareaFade,
        }}>
          <textarea
            className="screen2-textarea"
            placeholder="Type here..."
          />
        </Animated.View>
      )}
    </>
  );
}

function BouncingArrow() {
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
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
      style={{
        marginTop: 6,
        alignItems: 'center',
        transform: [{ translateY: bounce }],
      }}
    >
      <Text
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

export default function HomeScreen() {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && windowWidth > 1024;
  const uiScale = Math.min(windowWidth / 1024, 1);

  // Three.js ready gate
  const [threeReady, setThreeReady] = useState(false);
  const appFade = useRef(new Animated.Value(0)).current;

  // Animation state
  const [headingDone, setHeadingDone] = useState(false);
  const [typingDone, setTypingDone] = useState(false);
  const buttonFade = useRef(new Animated.Value(0)).current;
  const logoFade = useRef(new Animated.Value(0)).current;

  // Screen 2 visible after support button transition
  const [screen2Visible, setScreen2Visible] = useState(false);

  // Vertical transition: Screen 1 → Screen 2
  const translateY = useRef(new Animated.Value(0)).current;

  // Horizontal transition: left column → Panel 1
  const translateX = useRef(new Animated.Value(0)).current;

  // Quadrant tap sequence (ref avoids stale closure issues)
  const quadrantProgressRef = useRef(0);

  // Fade in app once Three.js is ready
  useEffect(() => {
    if (threeReady) {
      Animated.timing(appFade, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [threeReady]);

  // Show button after typing completes
  useEffect(() => {
    if (typingDone) {
      Animated.timing(buttonFade, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
      if (isDesktop) {
        Animated.timing(logoFade, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }).start();
      }
    }
  }, [typingDone]);

  const handleHelpPress = () => {
    Animated.timing(translateY, {
      toValue: -windowHeight,
      duration: 700,
      useNativeDriver: true,
    }).start(() => setScreen2Visible(true));
  };

  const handleScreen1Press = (e: any) => {
    const { pageX, pageY } = e.nativeEvent;
    const isLeft = pageX < windowWidth / 2;
    const isTop = pageY < windowHeight / 2;

    let quadrant: string;
    if (isTop && isLeft) quadrant = 'TL';
    else if (isTop && !isLeft) quadrant = 'TR';
    else if (!isTop && !isLeft) quadrant = 'BR';
    else quadrant = 'BL';

    if (quadrant === QUADRANT_SEQUENCE[quadrantProgressRef.current]) {
      quadrantProgressRef.current += 1;
      if (quadrantProgressRef.current >= QUADRANT_SEQUENCE.length) {
        quadrantProgressRef.current = 0;
        Animated.timing(translateX, {
          toValue: -windowWidth,
          duration: 700,
          useNativeDriver: true,
        }).start();
      }
    } else {
      quadrantProgressRef.current = 0;
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <Animated.View
        style={[
          styles.outerContainer,
          {
            width: windowWidth * 2,
            height: windowHeight,
            transform: [{ translateX }],
          },
        ]}
      >
        {/* Left column: vertical Screen 1 + Screen 2 stack */}
        <View style={{ width: windowWidth, height: windowHeight, overflow: 'hidden' as const }}>
          <Animated.View
            style={{
              width: windowWidth,
              height: windowHeight * 2,
              transform: [{ translateY }],
            }}
          >
            {/* ====== SCREEN 1 — Hero/Splash ====== */}
            <Pressable
              style={[styles.screen1, { width: windowWidth, height: windowHeight }]}
              onPress={handleScreen1Press}
            >
              <ThreeBackground onReady={() => setThreeReady(true)} />
              <Animated.View style={[styles.screen1Content, { opacity: appFade }]}>
                <FlagHeading onFadeComplete={() => setHeadingDone(true)} scale={uiScale} />
                <View style={styles.subtitleContainer}>
                  {headingDone && (
                    <TypewriterText
                      text="As Soon As Possible"
                      delay={300}
                      speed={80}
                      scale={uiScale}
                      onComplete={() => setTypingDone(true)}
                    />
                  )}
                </View>
                {isDesktop && (
                  <Animated.View style={[styles.storeLogos, { opacity: logoFade, gap: 36 * uiScale, marginTop: 30 * uiScale }]}>
                    <div dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 384 512" width="${66 * uiScale}" height="${66 * uiScale}" fill="rgba(255,255,255,0.5)"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>` }} />
                    <div dangerouslySetInnerHTML={{ __html: `<svg viewBox="0 0 24 24" width="${66 * uiScale}" height="${66 * uiScale}" fill="rgba(255,255,255,0.5)"><path d="M6 18c0 .55.45 1 1 1h1v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h2v3.5c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8C2.67 8 2 8.67 2 9.5v7c0 .83.67 1.5 1.5 1.5S5 17.33 5 16.5v-7C5 8.67 4.33 8 3.5 8zm17 0c-.83 0-1.5.67-1.5 1.5v7c0 .83.67 1.5 1.5 1.5s1.5-.67 1.5-1.5v-7c0-.83-.67-1.5-1.5-1.5zm-4.97-5.84l1.3-1.3c.2-.2.2-.51 0-.71-.2-.2-.51-.2-.71 0l-1.48 1.48A5.84 5.84 0 0 0 12 1c-.96 0-1.86.23-2.66.63L7.85.15c-.2-.2-.51-.2-.71 0-.2.2-.2.51 0 .71l1.31 1.31A5.983 5.983 0 0 0 6 7h12c0-2.21-1.2-4.15-2.97-5.18-.15-.09-.17-.26-.5.16zM10 5H9V4h1v1zm5 0h-1V4h1v1z"/></svg>` }} />
                  </Animated.View>
                )}
              </Animated.View>
              {!isDesktop && (
                <Animated.View
                  style={[styles.buttonContainer, { opacity: buttonFade }]}
                >
                  <GlassmorphicButton label="Support" onPress={handleHelpPress} />
                  <BouncingArrow />
                </Animated.View>
              )}
            </Pressable>

            {/* ====== SCREEN 2 ====== */}
            <View style={[styles.screen2, { width: windowWidth, height: windowHeight }]}>
              <Greeting visible={screen2Visible} />
            </View>
          </Animated.View>
        </View>

        {/* ====== PANEL 1 — Aqua Gradient ====== */}
        <View style={{ width: windowWidth, height: windowHeight }}>
          <AquaGradientBackground />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
  outerContainer: {
    flexDirection: 'row',
  },
  screen1: {
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  screen1Content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtitleContainer: {
    marginTop: 6,
    minHeight: 38,
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
  },
  screen2: {
    backgroundColor: COLORS.backgroundLight,
  },
  storeLogos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
