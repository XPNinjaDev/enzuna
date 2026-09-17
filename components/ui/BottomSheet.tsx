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
};

export function BottomSheet({
  visible,
  onClose,
  children,
  animationType = 'fade',
  keyboardHeight = 0,
  sheetStyle,
}: BottomSheetProps) {
  const { backdropPaddingBottom, sheetPaddingBottom } = useBottomSheetInsets(keyboardHeight);

  return (
    <Modal visible={visible} transparent animationType={animationType} onRequestClose={onClose}>
      <View
        style={[
          styles.backdrop,
          backdropPaddingBottom > 0 ? { paddingBottom: backdropPaddingBottom } : null,
        ]}>
        <Pressable style={styles.backdropPressable} onPress={onClose} accessibilityRole="button" />
        <View style={[styles.sheet, { paddingBottom: sheetPaddingBottom }, sheetStyle]}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  backdropPressable: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
  },
});
