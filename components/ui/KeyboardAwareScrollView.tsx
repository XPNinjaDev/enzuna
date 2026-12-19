import { useHeaderHeight } from '@react-navigation/elements';
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
  type TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ScrollToElementOptions = {
  animated?: boolean;
  expandedBodyHeight?: number;
  scrollAlign?: 'auto' | 'bottom';
};

type KeyboardScrollContextValue = {
  scrollToFocusedInput: (input: TextInput | null) => void;
  scrollToElement: (target: View | null, options?: ScrollToElementOptions) => void;
};

const KeyboardScrollContext = createContext<KeyboardScrollContextValue | null>(null);

const KEYBOARD_GAP = 24;
const INPUT_VISIBLE_PADDING = 112;
const SECTION_VISIBLE_PADDING = 24;
const DEFAULT_ANDROID_KEYBOARD = 300;

export function useKeyboardScroll() {
  return useContext(KeyboardScrollContext);
}

export type KeyboardAwareScrollViewRef = {
  scrollToEnd: (options?: { animated?: boolean }) => void;
  scrollToFocusedInput: (input: TextInput | null) => void;
  scrollToElement: (target: View | null, options?: ScrollToElementOptions) => void;
};

type KeyboardAwareScrollViewProps = ScrollViewProps & {
  children: ReactNode;
};

function getVisibleScrollHeight(
  headerHeight: number,
  bottomInset: number,
  keyboardHeight: number,
): number {
  const windowHeight = Dimensions.get('window').height;
  const screenHeight = Dimensions.get('screen').height;
  const effectiveKeyboard =
    keyboardHeight ||
    (typeof Keyboard.metrics === 'function' ? Keyboard.metrics()?.height : undefined) ||
    (Platform.OS === 'android' ? DEFAULT_ANDROID_KEYBOARD : 0);

  if (Platform.OS === 'android') {
    const windowAlreadyAdjusted =
      keyboardHeight > 0 && windowHeight <= screenHeight - effectiveKeyboard + 80;
    if (windowAlreadyAdjusted) {
      return windowHeight - headerHeight - bottomInset - KEYBOARD_GAP;
    }
    return windowHeight - headerHeight - effectiveKeyboard - bottomInset - KEYBOARD_GAP;
  }

  return windowHeight - headerHeight - effectiveKeyboard - bottomInset - KEYBOARD_GAP;
}

export const KeyboardAwareScrollView = forwardRef<
  KeyboardAwareScrollViewRef,
  KeyboardAwareScrollViewProps
>(function KeyboardAwareScrollView(
  { children, contentContainerStyle, ...scrollProps },
  ref,
) {
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const scrollYRef = useRef(0);
  const focusedInputRef = useRef<TextInput | null>(null);
  const lastScrollTargetRef = useRef<View | null>(null);
  const lastScrollOptionsRef = useRef<ScrollToElementOptions>({});
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const performScrollToElement = useCallback(
    (
      target: View | null,
      animated = true,
      expandedBodyHeight?: number,
      scrollAlign: 'auto' | 'bottom' = 'auto',
    ) => {
      const content = contentRef.current;
      if (!target || !content || !scrollRef.current) return;

      target.measureLayout(
        content,
        (_x, y, _width, height) => {
          const visibleHeight = getVisibleScrollHeight(
            headerHeight,
            insets.bottom,
            keyboardHeight,
          );
          const padding = SECTION_VISIBLE_PADDING;
          const sectionTop = y;
          const sectionHeight =
            expandedBodyHeight != null ? height + expandedBodyHeight : height;
          const sectionBottom = sectionTop + sectionHeight;
          const scrollForTop = sectionTop - padding;
          const scrollForBottom = sectionBottom + padding - visibleHeight;
          const currentScrollY = scrollYRef.current;
          const viewportBottom = currentScrollY + visibleHeight;

          if (scrollAlign === 'bottom' && expandedBodyHeight != null) {
            if (sectionBottom + padding <= viewportBottom) return;
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollForBottom),
              animated,
            });
            return;
          }

          if (
            sectionTop >= currentScrollY + padding &&
            sectionBottom + padding <= viewportBottom
          ) {
            return;
          }

          let targetY: number;
          if (sectionHeight <= visibleHeight - padding * 2) {
            targetY = Math.max(0, Math.min(scrollForTop, Math.max(0, scrollForBottom)));
          } else {
            targetY = Math.max(0, scrollForTop);
          }

          scrollRef.current?.scrollTo({
            y: targetY,
            animated,
          });
        },
        () => {},
      );
    },
    [headerHeight, insets.bottom, keyboardHeight],
  );

  const scrollToElement = useCallback(
    (target: View | null, options?: ScrollToElementOptions) => {
      if (!target) return;
      lastScrollTargetRef.current = target;
      lastScrollOptionsRef.current = options ?? {};
      performScrollToElement(
        target,
        options?.animated ?? true,
        options?.expandedBodyHeight,
        options?.scrollAlign ?? 'auto',
      );
    },
    [performScrollToElement],
  );

  const rerunLastScrollToElement = useCallback(() => {
    const target = lastScrollTargetRef.current;
    if (!target) return;
    const options = lastScrollOptionsRef.current;
    performScrollToElement(
      target,
      options.animated ?? true,
      options.expandedBodyHeight,
      options.scrollAlign ?? 'auto',
    );
  }, [performScrollToElement]);

  const performScroll = useCallback(
    (input: TextInput | null) => {
      const content = contentRef.current;
      if (!input || !content || !scrollRef.current) return;

      input.measureLayout(
        content,
        (_x, y, _width, height) => {
          const visibleHeight = getVisibleScrollHeight(
            headerHeight,
            insets.bottom,
            keyboardHeight,
          );
          const targetY = y + height + INPUT_VISIBLE_PADDING - visibleHeight;
          scrollRef.current?.scrollTo({
            y: Math.max(0, targetY),
            animated: true,
          });
        },
        () => {},
      );
    },
    [headerHeight, insets.bottom, keyboardHeight],
  );

  const scrollToFocusedInput = useCallback(
    (input: TextInput | null) => {
      focusedInputRef.current = input;
      if (!input) return;

      performScroll(input);
      requestAnimationFrame(() => performScroll(input));
      setTimeout(() => performScroll(input), 120);
      setTimeout(() => performScroll(input), 280);
      setTimeout(() => performScroll(input), 480);
    },
    [performScroll],
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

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
  }, []);

  useEffect(() => {
    if (keyboardHeight > 0 && focusedInputRef.current) {
      performScroll(focusedInputRef.current);
      setTimeout(() => performScroll(focusedInputRef.current), 80);
    }
    if (keyboardHeight > 0 && lastScrollTargetRef.current) {
      rerunLastScrollToElement();
      setTimeout(rerunLastScrollToElement, 80);
    }
  }, [keyboardHeight, performScroll, rerunLastScrollToElement]);

  useImperativeHandle(ref, () => ({
    scrollToEnd: (options) => scrollRef.current?.scrollToEnd(options),
    scrollToFocusedInput,
    scrollToElement,
  }));

  const keyboardPadding = keyboardHeight > 0 ? keyboardHeight + insets.bottom + 32 : 0;

  return (
    <KeyboardScrollContext.Provider value={{ scrollToFocusedInput, scrollToElement }}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={headerHeight}>
        <ScrollView
          ref={scrollRef}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          scrollEventThrottle={16}
          onScroll={(event) => {
            scrollYRef.current = event.nativeEvent.contentOffset.y;
            scrollProps.onScroll?.(event);
          }}
          contentContainerStyle={[
            contentContainerStyle,
            keyboardPadding > 0 ? { paddingBottom: keyboardPadding } : null,
          ]}
          {...scrollProps}>
          <View ref={contentRef}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </KeyboardScrollContext.Provider>
  );
});

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
