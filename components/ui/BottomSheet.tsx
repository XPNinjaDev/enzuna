import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme } from '@/constants/theme';

const SHEET_BASE_PADDING_BOTTOM = theme.spacing[6];

/** Bottom inset for sheets and other bottom-anchored overlays (e.g. slide-up pickers). */
export function useBottomSheetInsets(keyboardHeight = 0) {
  const insets = useSafeAreaInsets();

  return {
    insets,
    backdropPaddingBottom: keyboardHeight,
    sheetPaddingBottom: SHEET_BASE_PADDING_BOTTOM + (keyboardHeight > 0 ? 0 : insets.bottom),
  };
}

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  animationType?: 'fade' | 'slide' | 'none';
  /** Lift the sheet above an open keyboard; nav-bar inset is skipped while keyboard is visible. */
  keyboardHeight?: number;
  sheetStyle?: StyleProp<ViewStyle>;
  hideHandle?: boolean;
};

export function BottomSheet({
  visible,
  onClose,
  children,
  animationType = 'fade',
  keyboardHeight = 0,
  sheetStyle,
  hideHandle = false,
}: BottomSheetProps) {
  const { backdropPaddingBottom, sheetPaddingBottom } = useBottomSheetInsets(keyboardHeight);

  return (
    <Modal visible={visible} transparent animationType={animationType} onRequestClose={onClose}>
      <View
        pointerEvents="box-none"
        style={[
          styles.backdrop,
          backdropPaddingBottom > 0 ? { paddingBottom: backdropPaddingBottom } : null,
        ]}>
        <Pressable style={styles.dismissArea} onPress={onClose} accessibilityRole="button" />
        <View style={[styles.sheet, { paddingBottom: sheetPaddingBottom }, sheetStyle]}>
          {!hideHandle ? <View style={styles.handle} /> : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 24, 28, 0.34)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: theme.paper.background,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: 10,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: theme.radius.full,
    backgroundColor: theme.paper.handle,
    alignSelf: 'center',
    marginBottom: 14,
  },
});
