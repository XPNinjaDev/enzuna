import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme, type PaperPalette } from '@/constants/theme';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

const SHEET_BASE_PADDING_BOTTOM = theme.spacing[6];
const DISMISS_DISTANCE = 80;
const DISMISS_VELOCITY = 0.65;

/**
 * Keyboard overlap while `active` is true.
 * Reads current metrics immediately so a sheet opened over an already-visible
 * keyboard still lifts, then follows show and hide events.
 */
export function useSheetKeyboardHeight(active: boolean) {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!active) {
      setKeyboardHeight(0);
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const metrics = typeof Keyboard.metrics === 'function' ? Keyboard.metrics() : undefined;
    if (Keyboard.isVisible() && metrics?.height) {
      setKeyboardHeight(metrics.height);
    }

    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [active]);

  return keyboardHeight;
}

const SHEET_TOP_GAP = 12;
const SHEET_HANDLE_BLOCK = 28;
const SHEET_OPEN_RATIO = 0.96;

/**
 * Max height for a sheet's scrolling region.
 * Closed keyboards keep `closedMaxHeight`. An open keyboard shrinks the region
 * so pinned actions stay above the keys, matching the Family person picker.
 */
export function useKeyboardListMaxHeight(
  active: boolean,
  closedMaxHeight: number,
  reservedBodyHeight: number,
) {
  const keyboardHeight = useSheetKeyboardHeight(active);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  if (!active || keyboardHeight <= 0) return closedMaxHeight;

  const screenHeight = Dimensions.get('screen').height;
  const windowAlreadyAdjusted =
    Platform.OS === 'android' && windowHeight <= screenHeight - keyboardHeight + 80;
  const overlap = windowAlreadyAdjusted
    ? 0
    : keyboardHeight + (Platform.OS === 'android' ? insets.bottom : 0);
  const budget =
    (windowHeight - insets.top - SHEET_TOP_GAP - overlap) * SHEET_OPEN_RATIO -
    SHEET_HANDLE_BLOCK -
    SHEET_BASE_PADDING_BOTTOM -
    reservedBodyHeight -
    8;

  if (!Number.isFinite(budget)) return closedMaxHeight;
  return Math.max(88, Math.min(closedMaxHeight, Math.round(budget)));
}

/** Bottom inset for sheets and other bottom-anchored overlays (e.g. slide-up pickers). */
export function useBottomSheetInsets(keyboardHeight = 0) {
  const insets = useSafeAreaInsets();
  const androidKeyboardExtra = Platform.OS === 'android' ? insets.bottom : 0;

  return {
    insets,
    backdropPaddingBottom: keyboardHeight > 0 ? keyboardHeight + androidKeyboardExtra : 0,
    sheetPaddingBottom: SHEET_BASE_PADDING_BOTTOM + (keyboardHeight > 0 ? 0 : insets.bottom),
  };
}

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  animationType?: 'fade' | 'slide' | 'none';
  /**
   * Extra keyboard overlap. The sheet also tracks the keyboard itself, so
   * every modal lifts the same way. Pass this only to override that measurement.
   */
  keyboardHeight?: number;
  sheetStyle?: StyleProp<ViewStyle>;
  hideHandle?: boolean;
  /** Allow swiping downward on the handle or non-scrolling sheet areas to dismiss. */
  swipeToDismiss?: boolean;
};

export function BottomSheet({
  visible,
  onClose,
  children,
  animationType = 'fade',
  keyboardHeight = 0,
  sheetStyle,
  hideHandle = false,
  swipeToDismiss = true,
}: BottomSheetProps) {
  const styles = useThemedStyles(createStyles);
  const trackedKeyboardHeight = useSheetKeyboardHeight(visible);
  const resolvedKeyboardHeight = Math.max(keyboardHeight, trackedKeyboardHeight);
  const { insets, backdropPaddingBottom, sheetPaddingBottom } =
    useBottomSheetInsets(resolvedKeyboardHeight);
  const translateY = useRef(new Animated.Value(0)).current;
  const onCloseRef = useRef(onClose);
  const swipeEnabledRef = useRef(swipeToDismiss);
  const dismissingRef = useRef(false);

  onCloseRef.current = onClose;
  swipeEnabledRef.current = swipeToDismiss;

  useEffect(() => {
    if (visible) {
      dismissingRef.current = false;
      translateY.setValue(0);
    }
  }, [visible, translateY]);

  const finishGesture = (dy: number, vy: number) => {
    if (dismissingRef.current) return;
    if (dy > DISMISS_DISTANCE || (dy > 24 && vy > DISMISS_VELOCITY)) {
      dismissingRef.current = true;
      Keyboard.dismiss();
      Animated.timing(translateY, {
        toValue: 420,
        duration: 180,
        useNativeDriver: true,
      }).start(() => {
        onCloseRef.current();
      });
      return;
    }

    Animated.spring(translateY, {
      toValue: 0,
      bounciness: 4,
      speed: 18,
      useNativeDriver: true,
    }).start();
  };

  const handlePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => swipeEnabledRef.current,
        onMoveShouldSetPanResponder: (_, gesture) =>
          swipeEnabledRef.current && gesture.dy > 4 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          translateY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          finishGesture(gesture.dy, gesture.vy);
        },
        onPanResponderTerminate: (_, gesture) => {
          finishGesture(gesture.dy, gesture.vy);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translateY],
  );

  const sheetPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          swipeEnabledRef.current &&
          gesture.dy > 8 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.4,
        onPanResponderMove: (_, gesture) => {
          translateY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          finishGesture(gesture.dy, gesture.vy);
        },
        onPanResponderTerminate: (_, gesture) => {
          finishGesture(gesture.dy, gesture.vy);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [translateY],
  );

  return (
    <Modal visible={visible} transparent animationType={animationType} onRequestClose={onClose}>
      <View
        pointerEvents="box-none"
        style={[
          styles.backdrop,
          { paddingTop: insets.top + 12 },
          backdropPaddingBottom > 0 ? { paddingBottom: backdropPaddingBottom } : null,
        ]}>
        <View pointerEvents="box-none" style={styles.contentArea}>
          <Pressable style={styles.dismissArea} onPress={onClose} accessibilityRole="button" />
          <Animated.View
            {...sheetPanResponder.panHandlers}
            style={[
              styles.sheet,
              { paddingBottom: sheetPaddingBottom, transform: [{ translateY }] },
              sheetStyle,
              resolvedKeyboardHeight > 0 ? styles.sheetWithKeyboard : null,
            ]}>
            {!hideHandle ? (
              <View
                {...handlePanResponder.panHandlers}
                style={styles.handleTouchArea}
                accessible={false}>
                <View style={styles.handle} />
              </View>
            ) : null}
            {children}
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: paper.overlayScrim,
    },
    contentArea: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    dismissArea: {
      flex: 1,
    },
    sheet: {
      maxHeight: '100%',
      backgroundColor: paper.background,
      borderTopLeftRadius: theme.radius['2xl'],
      borderTopRightRadius: theme.radius['2xl'],
      paddingTop: 0,
    },
    /** Fill the space above the keyboard so pinned actions stay on screen and the list can shrink. */
    sheetWithKeyboard: {
      maxHeight: '96%',
      flexShrink: 1,
    },
    handleTouchArea: {
      width: '100%',
      alignItems: 'center',
      paddingTop: 10,
      paddingBottom: 14,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: theme.radius.full,
      backgroundColor: paper.handle,
    },
  });
