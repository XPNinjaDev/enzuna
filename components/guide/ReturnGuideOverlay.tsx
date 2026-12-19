import { useEffect, useRef, useState, type RefObject } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { getReturnGuide, subscribeReturnGuide, type ReturnGuide } from '@/lib/notifications/return-guide';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

type Rect = { x: number; y: number; width: number; height: number };

const HOLE_PAD = 8;

export function useReturnGuide(): ReturnGuide | null {
  const [guide, setGuide] = useState<ReturnGuide | null>(getReturnGuide);
  useEffect(() => subscribeReturnGuide(() => setGuide(getReturnGuide())), []);
  return guide;
}

export function ReturnGuideOverlay({
  targetRef,
  label,
  visible,
  measureKey,
  onDismiss,
}: {
  targetRef: RefObject<View | null>;
  label: string;
  visible: boolean;
  measureKey: string;
  onDismiss: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const [host, setHost] = useState<Rect | null>(null);
  const [target, setTarget] = useState<Rect | null>(null);
  const hostRef = useRef<View | null>(null);

  useEffect(() => {
    if (!visible) return;
    let ticks = 0;
    const measure = () => {
      hostRef.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) setHost({ x, y, width, height });
      });
      targetRef.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) setTarget({ x, y, width, height });
      });
    };
    measure();
    const interval = setInterval(() => {
      measure();
      ticks += 1;
      if (ticks > 8) clearInterval(interval);
    }, 150);
    const show = Keyboard.addListener('keyboardDidShow', measure);
    const hide = Keyboard.addListener('keyboardDidHide', measure);
    return () => {
      clearInterval(interval);
      show.remove();
      hide.remove();
    };
  }, [visible, measureKey, targetRef]);

  if (!visible) return null;

  const hole =
    host && target
      ? {
          left: target.x - host.x - HOLE_PAD,
          top: target.y - host.y - HOLE_PAD,
          width: target.width + HOLE_PAD * 2,
          height: target.height + HOLE_PAD * 2,
        }
      : null;

  return (
    <View
      ref={hostRef}
      collapsable={false}
      style={styles.host}
      pointerEvents="box-none">
      {hole ? (
        <>
          <View pointerEvents="auto" style={[styles.scrim, { top: 0, left: 0, right: 0, height: Math.max(hole.top, 0) }]} />
          <View
            pointerEvents="auto"
            style={[styles.scrim, { top: hole.top, left: 0, width: Math.max(hole.left, 0), height: hole.height }]}
          />
          <View
            pointerEvents="auto"
            style={[
              styles.scrim,
              {
                top: hole.top,
                left: hole.left + hole.width,
                right: 0,
                height: hole.height,
              },
            ]}
          />
          <View
            pointerEvents="auto"
            style={[styles.scrim, { top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }]}
          />
          <View pointerEvents="none" style={[styles.ring, hole]} />
          <GuideTip label={label} hole={hole} />
        </>
      ) : (
        <View pointerEvents="auto" style={[styles.scrim, StyleSheet.absoluteFill]} />
      )}
      <Pressable onPress={onDismiss} style={styles.dismiss} accessibilityRole="button" accessibilityLabel="Not now">
        <Text style={styles.dismissLabel}>Not now</Text>
      </Pressable>
    </View>
  );
}

function GuideTip({
  label,
  hole,
}: {
  label: string;
  hole: { left: number; top: number; width: number; height: number };
}) {
  const styles = useThemedStyles(createStyles);
  const above = hole.top > 88;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.tip,
        above
          ? { left: Math.max(hole.left, 16), bottom: undefined, top: Math.max(hole.top - 74, 36) }
          : { left: Math.max(hole.left, 16), top: hole.top + hole.height + 10 },
      ]}>
      {above ? null : <View style={[styles.arrow, styles.arrowUp]} />}
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{label}</Text>
      </View>
      {above ? <View style={[styles.arrow, styles.arrowDown]} /> : null}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    host: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 30,
    },
    scrim: {
      position: 'absolute',
      backgroundColor: 'rgba(23, 24, 28, 0.52)',
    },
    ring: {
      position: 'absolute',
      borderWidth: 2,
      borderColor: paper.berry,
      borderRadius: theme.radius.lg,
    },
    dismiss: {
      position: 'absolute',
      top: theme.spacing[2],
      right: theme.spacing[4],
      zIndex: 2,
    },
    dismissLabel: {
      color: paper.onAccent,
      fontSize: theme.font.sizes.meta,
      fontWeight: theme.font.weights.semibold,
    },
    tip: {
      position: 'absolute',
      maxWidth: 248,
      zIndex: 2,
    },
    bubble: {
      backgroundColor: paper.berry,
      borderRadius: theme.radius.lg,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: 10,
    },
    bubbleText: {
      color: paper.onAccent,
      fontSize: theme.font.sizes.subhead,
      fontWeight: theme.font.weights.semibold,
      lineHeight: 20,
    },
    arrow: {
      width: 0,
      height: 0,
      marginLeft: 18,
      borderLeftWidth: 6,
      borderRightWidth: 6,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
    },
    arrowDown: {
      borderTopWidth: 7,
      borderTopColor: paper.berry,
    },
    arrowUp: {
      borderBottomWidth: 7,
      borderBottomColor: paper.berry,
    },
  });
