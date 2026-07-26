import {
  Modal,
  Pressable,
  StyleSheet,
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
      <Pressable
        style={[
          styles.backdrop,
          backdropPaddingBottom > 0 ? { paddingBottom: backdropPaddingBottom } : null,
        ]}
        onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: sheetPaddingBottom }, sheetStyle]}
          onPress={(event) => event.stopPropagation()}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
  },
});
