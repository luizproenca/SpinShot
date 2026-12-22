import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Easing, Image, ImageSourcePropType, Pressable,
  StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../hooks/useLanguage';

/** Animated, auto-advancing tour of the app shown on first launch. */

const PHOTOS = {
  prepare: require('../../assets/images/onboarding/prepare.jpg'),
  record: require('../../assets/images/onboarding/record.jpg'),
  effects: require('../../assets/images/onboarding/effects.jpg'),
  share: require('../../assets/images/onboarding/share.jpg'),
  friends: require('../../assets/images/onboarding/friends.jpg'),
};
const PHOTO_W = 768;
const PHOTO_H = 1376;
// Tablet screen inside share.jpg, in photo pixels.
const TABLET = { cx: 472, cy: 856.5, w: 59.1, h: 76.8 };
const QR_URL = 'https://apps.apple.com/app/id6762010914';

const DURATIONS = [3800, 4400, 4200, 4800, 3800];
const BG = '#0B0620';
const ACCENT = '#C084FC';
const PINK: [string, string] = ['#8B5CF6', '#EC4899'];

type Frame = { w: number; h: number; top: number; bottom: number };
type SceneProps = { t: Animated.Value; frame: Frame };

/** Interpolates the scene clock (seconds) with clamping. */
function at(t: Animated.Value, seconds: number[], out: number[] | string[]) {
  return t.interpolate({ inputRange: seconds, outputRange: out as number[], extrapolate: 'clamp' });
}

/** Coarse elapsed time, only for content that changes text (typing, counters). */
function useElapsed() {
  const [s, setS] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setS((Date.now() - start) / 1000), 80);
    return () => clearInterval(id);
  }, []);
  return s;
}

/** Full-bleed photo anchored to the bottom, so the platform is always visible. */
function photoRect({ w, h }: Frame) {
  const s = Math.max(w / PHOTO_W, h / PHOTO_H);
  return { s, width: PHOTO_W * s, height: PHOTO_H * s, left: (w - PHOTO_W * s) / 2, top: h - PHOTO_H * s };
}

function Photo({ source, frame }: { source: ImageSourcePropType; frame: Frame }) {
  const { width, height, left, top } = photoRect(frame);
  return <Image source={source} style={{ position: 'absolute', width, height, left, top }} fadeDuration={0} />;
}

/** Cropped thumbnail; x/y choose the focus point (0 to 1). */
function Crop({ source, w, h, x = 0.5, y = 0.5, zoom = 1, radius = 14 }: {
  source: ImageSourcePropType; w: number; h: number; x?: number; y?: number; zoom?: number; radius?: number;
}) {
  const s = Math.max(w / PHOTO_W, h / PHOTO_H) * zoom;
  const width = PHOTO_W * s;
  const height = PHOTO_H * s;
  return (
    <View style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden' }}>
      <Image source={source} fadeDuration={0} style={{ width, height, left: -(width - w) * x, top: -(height - h) * y }} />
    </View>
  );
}

function Shade({ from = 0.7 }: { from?: number }) {
  return (
    <LinearGradient
      style={StyleSheet.absoluteFill}
      colors={[BG, '#120A2C', 'rgba(26,12,60,0.45)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(7,5,15,0.85)']}
      locations={[0, 0.19, 0.25, 0.31, from, 1]}
    />
  );
}

function Title({ t, frame, children }: SceneProps & { children: string }) {
  return (
    <Animated.Text
      numberOfLines={2}
      adjustsFontSizeToFit
      style={[styles.title, {
        top: frame.top + 50,
        opacity: at(t, [0, 0.6], [0, 1]),
        transform: [{ translateY: at(t, [0, 0.6], [14, 0]) }],
      }]}
    >
      {children}
    </Animated.Text>
  );
}

function Pro({ style }: { style?: object }) {
  return (
    <LinearGradient colors={PINK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.pro, style]}>
      <Text style={styles.proText}>PRO</Text>
    </LinearGradient>
  );
}

/** Bottom card that slides up into place. */
function Sheet({ t, frame, delay, children }: SceneProps & { delay: number; children: React.ReactNode }) {
  return (
    <Animated.View
      style={[styles.sheet, {
        bottom: frame.bottom + 34,
        opacity: at(t, [delay, delay + 0.15], [0, 1]),
        transform: [{ translateY: at(t, [delay, delay + 0.6], [260, 0]) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}

// ── Scene 1: create the event ──
function Prepare({ t, frame }: SceneProps) {
  const { t: tr } = useLanguage();
  const o = tr.onboarding;
  const s = useElapsed();
  const name = o.sampleEventName;
  const typed = name.slice(0, Math.floor(Math.max(0, Math.min(1, (s - 0.8) / 1)) * name.length));
  const pick = (from: number) => ({
    opacity: at(t, [from, from + 0.3], [0, 1]),
    transform: [{ scale: at(t, [from, from + 0.3], [0.8, 1]) }],
  });
  const rows = [
    { label: o.frameLabel, value: o.frameValue, from: 2.3, pro: false },
    { label: o.logoLabel, value: o.logoValue, from: 2.6, pro: true },
    { label: o.musicLabel, value: o.musicValue, from: 2.9, pro: false },
  ];
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: at(t, [0, 3.8], [1, 1.07]) }] }]}>
        <Photo source={PHOTOS.prepare} frame={frame} />
      </Animated.View>
      <Shade />
      <Title t={t} frame={frame}>{o.prepareTitle}</Title>
      <Sheet t={t} frame={frame} delay={0.3}>
        <View style={{ padding: 16, gap: 10 }}>
          <Text style={styles.cardHeading}>{o.newEvent}</Text>
          <View style={styles.input}>
            <Text style={styles.inputText} numberOfLines={1}>
              {typed}<Text style={{ color: ACCENT }}>{s < 1.9 ? '|' : ''}</Text>
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{o.colorLabel}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {['#8B5CF6', '#EC4899', '#3B82F6', '#F59E0B'].map((c, i) => (
                <View key={c} style={[styles.swatch, { backgroundColor: c, borderColor: i === 1 && s > 2 ? '#fff' : c }]} />
              ))}
            </View>
          </View>
          {rows.map(r => (
            <View key={r.label} style={styles.row}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.rowLabel}>{r.label}</Text>
                {r.pro && <Pro />}
              </View>
              <Animated.View style={[styles.pill, pick(r.from)]}>
                <Text style={styles.pillText}>{r.value}</Text>
              </Animated.View>
            </View>
          ))}
        </View>
      </Sheet>
    </>
  );
}

// ── Scene 2: record ──
const CONFETTI_COLORS = ['#F472B6', '#FDE68A', '#60A5FA', '#A78BFA', '#34D399'];
const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 137.5) % 100,
  y: (i * 61.8) % 100,
  fall: 70 + ((i * 29) % 100),
  spin: (i % 2 ? 1 : -1) * (360 + ((i * 47) % 360)),
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
}));

function Record({ t, frame }: SceneProps) {
  const { t: tr } = useLanguage();
  const o = tr.onboarding;
  const s = useElapsed();
  const counting = s >= 1.1 && s < 2.8;
  const recording = s >= 2.8;
  const count = 3 - Math.floor((s - 1.1) / 0.567);
  const left = recording ? 12 - Math.floor((s - 2.8) * 1.25) : 12;
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: at(t, [0, 4.4], [1, 1.08]) }] }]}>
        <Photo source={PHOTOS.record} frame={frame} />
      </Animated.View>
      <Shade from={0.78} />
      <View style={StyleSheet.absoluteFill}>
        {CONFETTI.map((c, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', width: 6, height: 3, backgroundColor: c.color,
              left: (c.x / 100) * frame.w, top: frame.h * 0.24 + (c.y / 100) * frame.h * 0.45,
              transform: [
                { translateY: at(t, [0, 4.4], [0, c.fall * 3]) },
                { rotate: at(t, [0, 4.4], ['0deg', `${c.spin * 2}deg`]) },
              ],
            }}
          />
        ))}
      </View>
      <Title t={t} frame={frame}>{o.recordTitle}</Title>
      {counting && <Text style={[styles.count, { top: frame.top + 128 }]}>{count}</Text>}
      <Sheet t={t} frame={frame} delay={0.5}>
        <View style={styles.statusRow}>
          <View style={styles.miniPhone}><Text style={styles.miniText}>{counting ? count : left}</Text></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.recDot, { backgroundColor: recording ? '#EF4444' : '#8B5CF6' }]} />
              <Text style={styles.cardHeading}>{recording ? o.recording : counting ? o.getReady : o.ready}</Text>
            </View>
            <Text style={styles.sub}>{o.operatorHint}</Text>
          </View>
          <Pro style={{ alignSelf: 'flex-start' }} />
        </View>
      </Sheet>
    </>
  );
}

// ── Scene 3: effects ──
function Effects({ t, frame }: SceneProps) {
  const { t: tr } = useLanguage();
  const o = tr.onboarding;
  // Effect windows: Boomerang 0–1.4 s, Cinematic 1.4–2.8 s, Hype 2.8 s onwards.
  const scale = at(t,
    [0, 0.35, 0.7, 1.05, 1.4, 1.41, 2.8, 2.81, 3.1, 3.15, 3.45, 3.5, 3.8, 3.85, 4.2],
    [1.04, 1.2, 1.04, 1.2, 1.04, 1.08, 1.16, 1.18, 1.05, 1.18, 1.05, 1.18, 1.05, 1.18, 1.08]);
  const rotate = at(t,
    [0, 0.35, 0.7, 1.05, 1.4, 2.8, 2.81, 3.15, 3.16, 3.5, 3.51, 3.85, 3.86],
    ['-2deg', '2deg', '-2deg', '2deg', '0deg', '0deg', '-1.2deg', '-1.2deg', '1.2deg', '1.2deg', '-1.2deg', '-1.2deg', '1.2deg']);
  const translateX = at(t, [1.4, 1.41, 2.8, 2.81], [0, 14, -14, 0]);
  const cinematic = at(t, [1.4, 1.6, 2.8, 2.81], [0, 1, 1, 0]);
  const flash = at(t, [2.8, 2.81, 3.0, 3.15, 3.16, 3.35, 3.5, 3.51, 3.7], [0, 0.3, 0, 0, 0.3, 0, 0, 0.3, 0]);
  const chips = [
    { label: 'Boomerang', pro: false, active: at(t, [1.39, 1.4], [1, 0]) },
    { label: 'Cinematic', pro: true, active: at(t, [1.39, 1.4, 2.79, 2.8], [0, 1, 1, 0]) },
    { label: 'Hype', pro: true, active: at(t, [2.79, 2.8], [0, 1]) },
  ];
  const frameTop = frame.top + 132;
  const frameBottom = frame.bottom + 132;
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX }, { scale }, { rotate }] }]}>
        <Photo source={PHOTOS.effects} frame={frame} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(160,100,40,0.2)', opacity: cinematic }]} />
      <Shade />
      <Animated.View style={[styles.letterbox, { top: frame.top + 184, opacity: cinematic }]} />
      <Animated.View style={[styles.letterbox, { bottom: frameBottom, opacity: cinematic }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: flash }]} />
      <Animated.View style={[styles.videoFrame, { top: frameTop, bottom: frameBottom, opacity: at(t, [0.5, 1], [0, 1]) }]}>
        <View style={styles.frameLabel}><Text style={styles.frameLabelText}>{o.sampleEventName}</Text></View>
      </Animated.View>
      <Title t={t} frame={frame}>{o.effectsTitle}</Title>
      <View style={[styles.sheet, { bottom: frame.bottom + 34, paddingVertical: 12, gap: 10 }]}>
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 12 }}>
          {chips.map(c => (
            <View key={c.label} style={styles.chip}>
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: c.active }]}>
                <LinearGradient colors={PINK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
              </Animated.View>
              <Text style={styles.chipText}>{c.label}</Text>
              {c.pro && <Pro />}
            </View>
          ))}
        </View>
        <View style={styles.equalizer}>
          {Array.from({ length: 16 }, (_, i) => (
            <Animated.View
              key={i}
              style={[styles.eqBar, {
                transform: [{
                  scaleY: at(t,
                    Array.from({ length: 22 }, (_, k) => k * 0.2),
                    Array.from({ length: 22 }, (_, k) => 0.2 + 0.8 * Math.abs(Math.sin(k * 1.9 + i * 1.7)))),
                }],
              }]}
            />
          ))}
        </View>
      </View>
    </>
  );
}

// ── Scene 4: deliver by QR Code ──
function Share({ t, frame }: SceneProps) {
  const { t: tr } = useLanguage();
  const o = tr.onboarding;
  const rect = photoRect(frame);
  const w = TABLET.w * rect.s;
  const h = TABLET.h * rect.s;
  const cx = rect.left + TABLET.cx * rect.s;
  const cy = rect.top + TABLET.cy * rect.s;
  const zoom = {
    transformOrigin: [cx, cy, 0],
    transform: [
      { translateX: t.interpolate({ inputRange: [0.75, 2], outputRange: [0, -45], extrapolate: 'clamp', easing: Easing.inOut(Easing.quad) }) },
      { translateY: at(t, [0.75, 2], [0, 30]) },
      { scale: at(t, [0.75, 2], [1, 1.2]) },
    ],
  };
  const corners = [
    { left: 0, top: 0, borderRightWidth: 0, borderBottomWidth: 0 },
    { right: 0, top: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
    { left: 0, bottom: 0, borderRightWidth: 0, borderTopWidth: 0 },
    { right: 0, bottom: 0, borderLeftWidth: 0, borderTopWidth: 0 },
  ];
  const br = 56 * (frame.w / 390);
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, zoom]}>
        <Photo source={PHOTOS.share} frame={frame} />
        <Animated.View
          style={{
            position: 'absolute', left: cx - w / 2, top: cy - h / 2, width: w, height: h,
            alignItems: 'center', justifyContent: 'center', opacity: at(t, [0.4, 0.8], [0, 1]),
            transform: [{ rotate: '-2.4deg' }, { skewX: '2.8deg' }],
          }}
        >
          <QRCode value={QR_URL} size={w * 0.82} backgroundColor="transparent" />
          <Animated.View
            style={[styles.scanLine, {
              width: w * 0.92,
              opacity: at(t, [1.89, 1.9, 2.9, 2.91], [0, 1, 1, 0]),
              transform: [{ translateY: at(t, [1.9, 2.4, 2.9], [-w * 0.4, w * 0.4, -w * 0.4]) }],
            }]}
          />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute', left: cx - br / 2, top: cy - br / 2, width: br, height: br,
            opacity: at(t, [1.75, 2.1], [0, 1]),
            transform: [{ scale: at(t, [1.75, 2.1], [1.35, 1]) }],
          }}
        >
          {corners.map((c, i) => <View key={i} style={[styles.corner, c]} />)}
        </Animated.View>
      </Animated.View>
      <Shade from={0.76} />
      <Title t={t} frame={frame}>{o.shareTitle}</Title>
      <Animated.View style={[styles.qrChip, { top: frame.top + 138, opacity: at(t, [0.5, 0.9], [0, 1]) }]}>
        <Pro />
        <Text style={styles.qrChipText}>{o.qrChip}</Text>
      </Animated.View>
      <Sheet t={t} frame={frame} delay={3}>
        <View style={{ flexDirection: 'row', gap: 14, padding: 14 }}>
          <Crop source={PHOTOS.record} w={70} h={114} y={0.75} zoom={1.4} radius={12} />
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View style={{ gap: 4 }}>
              <Text style={styles.cardHeading}>{o.videoArrived}</Text>
              <Text style={styles.sub}>{o.sampleEventName}</Text>
            </View>
            <View style={styles.whatsapp}><Text style={styles.whatsappText}>{o.sendWhatsapp}</Text></View>
          </View>
        </View>
      </Sheet>
    </>
  );
}

// ── Scene 5: event gallery ──
function Gallery({ t, frame }: SceneProps) {
  const { t: tr } = useLanguage();
  const o = tr.onboarding;
  const s = useElapsed();
  const videos = Math.max(0, Math.min(4, Math.floor((s - 0.35) / 0.4) + 1));
  const top = frame.top + 138;
  const bottom = frame.bottom + 122; // room for the start button below
  const cellW = (frame.w - 46) / 2;
  const cellH = (frame.h - top - bottom - 34 - 8) / 2;
  const cells = [
    { source: PHOTOS.effects, x: 0.5, y: 0.75, zoom: 1.35 },
    { source: PHOTOS.friends, x: 0.5, y: 0.45, zoom: 1 },
    { source: PHOTOS.share, x: 0.35, y: 0.72, zoom: 1.5 },
    { source: PHOTOS.record, x: 0.5, y: 0.75, zoom: 1.35 },
  ];
  return (
    <>
      <LinearGradient style={StyleSheet.absoluteFill} colors={[BG, '#160B36', BG]} />
      <Title t={t} frame={frame}>{o.galleryTitle}</Title>
      <View style={{ position: 'absolute', top, left: 20, right: 20 }}>
        <View style={styles.galleryHeader}>
          <Text style={[styles.cardHeading, { flex: 1 }]} numberOfLines={1}>{o.sampleEventName}</Text>
          <Text style={styles.sub}>{videos} {videos === 1 ? o.videoOne : o.videoMany}</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {cells.map((c, i) => {
            const from = 0.35 + i * 0.4;
            return (
              <Animated.View
                key={i}
                style={{ opacity: at(t, [from, from + 0.35], [0, 1]), transform: [{ scale: at(t, [from, from + 0.35], [0.75, 1]) }] }}
              >
                <Crop {...c} w={cellW} h={cellH} radius={16} />
                <View style={styles.play}><View style={styles.playIcon} /></View>
              </Animated.View>
            );
          })}
        </View>
      </View>
    </>
  );
}

const SCENES = [Prepare, Record, Effects, Share, Gallery];

/** One scene with its own clock. Remounted (via key) on every change. */
function Scene({ index, frame, progress, onDone }: {
  index: number; frame: Frame; progress: Animated.Value; onDone: () => void;
}) {
  const t = useRef(new Animated.Value(0)).current;
  const seconds = DURATIONS[index] / 1000;
  const last = index === SCENES.length - 1;
  const Content = SCENES[index];

  useEffect(() => {
    progress.setValue(0);
    const anim = Animated.parallel([
      Animated.timing(t, { toValue: seconds, duration: DURATIONS[index], easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(progress, { toValue: 1, duration: DURATIONS[index], easing: Easing.linear, useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => { if (finished) onDone(); });
    return () => anim.stop();
  }, []);

  // Fade through the background colour between scenes.
  const fade = last
    ? at(t, [0, 0.25], [1, 0])
    : at(t, [0, index === 0 ? 0.01 : 0.25, seconds - 0.2, seconds], [index === 0 ? 0 : 1, 0, 0, 1]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Content t={t} frame={frame} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BG, opacity: fade }]} />
    </View>
  );
}

export function OnboardingStory({ onFinish }: { onFinish: () => void }) {
  const { t } = useLanguage();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const last = index === SCENES.length - 1;

  // Phone-shaped stage, centred on wide screens such as tablets.
  const width = Math.min(screen.width, screen.height * 0.58);
  const frame = useMemo<Frame>(
    () => ({ w: width, h: screen.height, top: insets.top, bottom: insets.bottom }),
    [width, screen.height, insets.top, insets.bottom],
  );
  const next = useCallback(() => setIndex(i => Math.min(i + 1, SCENES.length - 1)), []);

  return (
    <View style={styles.root}>
      <View style={{ width, height: screen.height, overflow: 'hidden' }}>
        <Scene key={index} index={index} frame={frame} progress={progress} onDone={next} />

        {/* Tap anywhere to move on. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={next} accessible={false} />

        {!last && (
          <Pressable style={[styles.skip, { top: insets.top + 12 }]} onPress={onFinish} hitSlop={12} accessibilityRole="button">
            <Text style={styles.skipText}>{t.onboarding.skip}</Text>
          </Pressable>
        )}

        {last && (
          <View style={[styles.cta, { bottom: insets.bottom + 38 }]}>
            <Pressable onPress={onFinish} accessibilityRole="button">
              <LinearGradient colors={PINK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.ctaBtn}>
                <Text style={styles.ctaText}>{t.onboarding.start}</Text>
              </LinearGradient>
            </Pressable>
            <Text style={styles.noCard}>{t.onboarding.noCard}</Text>
          </View>
        )}

        <View style={[styles.bars, { bottom: insets.bottom + 14 }]} pointerEvents="none">
          {SCENES.map((_, i) => (
            <View key={i} style={[styles.bar, i < index && { backgroundColor: ACCENT }]}>
              {i === index && (
                <Animated.View style={[styles.barFill, { transformOrigin: 'left', transform: [{ scaleX: progress }] }]} />
              )}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, alignItems: 'center' },
  title: {
    position: 'absolute', left: 16, right: 16, color: '#fff', textAlign: 'center',
    fontSize: 29, lineHeight: 36, fontWeight: '800',
  },
  skip: { position: 'absolute', right: 20 },
  skipText: { color: '#C4B5FD', fontSize: 14, fontWeight: '500' },
  sheet: {
    position: 'absolute', left: 16, right: 16, borderRadius: 20, overflow: 'hidden',
    backgroundColor: 'rgba(18,16,42,0.95)', borderWidth: 1, borderColor: 'rgba(139,92,246,0.6)',
  },
  cardHeading: { color: '#fff', fontSize: 16, fontWeight: '800' },
  sub: { color: '#C4B5FD', fontSize: 13 },
  input: {
    height: 40, borderRadius: 12, backgroundColor: '#07050F', borderWidth: 1, borderColor: '#3B3566',
    justifyContent: 'center', paddingHorizontal: 13,
  },
  inputText: { color: '#fff', fontSize: 15 },
  row: { height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLabel: { color: '#C4B5FD', fontSize: 13 },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  pill: { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(139,92,246,0.6)', paddingHorizontal: 11, paddingVertical: 4 },
  pillText: { color: '#fff', fontSize: 12 },
  pro: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  proText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  count: {
    position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: 68, fontWeight: '800',
    textShadowColor: '#8B5CF6', textShadowRadius: 30, textShadowOffset: { width: 0, height: 0 },
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 12 },
  miniPhone: {
    width: 36, height: 58, borderRadius: 7, borderWidth: 1.5, borderColor: '#C4B5FD',
    backgroundColor: '#07050F', alignItems: 'center', justifyContent: 'center',
  },
  miniText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  recDot: { width: 10, height: 10, borderRadius: 5 },
  letterbox: { position: 'absolute', left: 0, right: 0, height: 42, backgroundColor: '#000' },
  videoFrame: {
    position: 'absolute', left: 12, right: 12, borderWidth: 3, borderColor: ACCENT, borderRadius: 18,
    alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12,
  },
  frameLabel: { backgroundColor: 'rgba(11,6,32,0.85)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 5 },
  frameLabelText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  chip: {
    flex: 1, height: 40, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(139,92,246,0.6)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  equalizer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 4, height: 14 },
  eqBar: { width: 4, height: 14, borderRadius: 2, backgroundColor: ACCENT, transformOrigin: 'bottom' },
  scanLine: { position: 'absolute', height: 2, backgroundColor: '#8B5CF6' },
  corner: { position: 'absolute', width: 14, height: 14, borderWidth: 3, borderColor: ACCENT },
  qrChip: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(60,35,120,0.85)', borderWidth: 1, borderColor: 'rgba(139,92,246,0.6)',
  },
  qrChipText: { color: '#E9D5FF', fontSize: 13 },
  whatsapp: { height: 44, borderRadius: 22, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center' },
  whatsappText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  galleryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 34 },
  play: {
    position: 'absolute', left: 8, bottom: 8, width: 26, height: 26, borderRadius: 13,
    backgroundColor: 'rgba(11,6,32,0.7)', alignItems: 'center', justifyContent: 'center',
  },
  playIcon: {
    marginLeft: 3, borderLeftWidth: 9, borderTopWidth: 6, borderBottomWidth: 6,
    borderLeftColor: '#fff', borderTopColor: 'transparent', borderBottomColor: 'transparent',
  },
  cta: { position: 'absolute', left: 24, right: 24, gap: 8 },
  ctaBtn: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  noCard: { color: '#A39BC9', fontSize: 12, textAlign: 'center' },
  bars: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bar: { width: 20, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: '#3B3566' },
  barFill: { width: 20, height: 4, backgroundColor: ACCENT },
});
