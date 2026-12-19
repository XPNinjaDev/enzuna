import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { trackListDeleted } from '@/lib/analytics/events';
import { deleteContactList, reorderContactLists, type ContactListSummary } from '@/lib/database/contact-lists';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

const ROW_HEIGHT = 64;
const AUTO_SCROLL_EDGE = 36;
const AUTO_SCROLL_STEP = 12;

type ManageListsSheetProps = {
  visible: boolean;
  lists: ContactListSummary[];
  onClose: () => void;
  onCreate: () => void;
  onEdit: (listId: string) => void;
  onChanged: () => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved!);
  return next;
}

function neighborShift(index: number, activeIndex: number | null, hoverIndex: number | null) {
  if (activeIndex == null || hoverIndex == null || index === activeIndex) return 0;
  if (hoverIndex > activeIndex && index > activeIndex && index <= hoverIndex) return -ROW_HEIGHT;
  if (hoverIndex < activeIndex && index < activeIndex && index >= hoverIndex) return ROW_HEIGHT;
  return 0;
}

export function ManageListsSheet({
  visible,
  lists,
  onClose,
  onCreate,
  onEdit,
  onChanged,
}: ManageListsSheetProps) {
  const styles = useThemedStyles(createStyles);
  const [rows, setRows] = useState(lists);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const dragY = useRef(new Animated.Value(0)).current;
  const rowsRef = useRef(rows);
  const session = useRef<{ index: number; startScroll: number } | null>(null);
  const hoverRef = useRef<number | null>(null);
  const scrollOffset = useRef(0);
  const scrollRef = useRef<ScrollView>(null);
  const frame = useRef({ y: 0, height: 0 });
  const latestDy = useRef(0);
  const autoSpeed = useRef(0);
  const autoFrame = useRef<number | null>(null);
  const autoRunning = useRef(false);

  rowsRef.current = rows;
  const scrollMaxHeight = useKeyboardListMaxHeight(visible, 340, 120);

  useEffect(() => {
    if (session.current) return;
    setRows(lists);
  }, [lists]);

  useEffect(() => {
    if (visible) return;
    session.current = null;
    hoverRef.current = null;
    setActiveIndex(null);
    setHoverIndex(null);
    dragY.setValue(0);
  }, [dragY, visible]);

  useEffect(() => {
    return () => {
      if (autoFrame.current != null) cancelAnimationFrame(autoFrame.current);
    };
  }, []);

  function measureList() {
    scrollRef.current?.measureInWindow((_x, y, _width, height) => {
      if (height > 0) frame.current = { y, height };
    });
  }

  function maxScroll() {
    return Math.max(0, rowsRef.current.length * ROW_HEIGHT - frame.current.height);
  }

  function updateHover(dy: number) {
    const current = session.current;
    if (!current) return;
    const delta = dy + (scrollOffset.current - current.startScroll);
    dragY.setValue(delta);
    const next = clamp(current.index + Math.round(delta / ROW_HEIGHT), 0, rowsRef.current.length - 1);
    if (hoverRef.current !== next) {
      hoverRef.current = next;
      setHoverIndex(next);
    }
  }

  function stopAutoScroll() {
    autoSpeed.current = 0;
    autoRunning.current = false;
    if (autoFrame.current != null) {
      cancelAnimationFrame(autoFrame.current);
      autoFrame.current = null;
    }
  }

  function tickAutoScroll() {
    autoFrame.current = null;
    if (!session.current || autoSpeed.current === 0) {
      autoRunning.current = false;
      return;
    }
    const next = clamp(scrollOffset.current + autoSpeed.current, 0, maxScroll());
    if (next !== scrollOffset.current) {
      scrollOffset.current = next;
      scrollRef.current?.scrollTo({ y: next, animated: false });
      updateHover(latestDy.current);
    }
    if (autoSpeed.current !== 0 && session.current) {
      autoFrame.current = requestAnimationFrame(tickAutoScroll);
      return;
    }
    autoRunning.current = false;
  }

  function beginDrag(index: number) {
    measureList();
    session.current = { index, startScroll: scrollOffset.current };
    hoverRef.current = index;
    latestDy.current = 0;
    dragY.setValue(0);
    setActiveIndex(index);
    setHoverIndex(index);
  }

  function moveDrag(index: number, dy: number, fingerY: number) {
    if (!session.current || session.current.index !== index) return;
    latestDy.current = dy;
    const top = frame.current.y;
    const bottom = top + frame.current.height;
    if (frame.current.height <= 0) autoSpeed.current = 0;
    else if (fingerY < top + AUTO_SCROLL_EDGE) autoSpeed.current = -AUTO_SCROLL_STEP;
    else if (fingerY > bottom - AUTO_SCROLL_EDGE) autoSpeed.current = AUTO_SCROLL_STEP;
    else autoSpeed.current = 0;
    if (autoSpeed.current !== 0 && !autoRunning.current) {
      autoRunning.current = true;
      autoFrame.current = requestAnimationFrame(tickAutoScroll);
    }
    if (autoSpeed.current === 0) stopAutoScroll();
    updateHover(dy);
  }

  async function persist(orderedIds: string[]) {
    try {
      await reorderContactLists(orderedIds);
      onChanged();
    } catch (error) {
      console.error(error);
      onChanged();
    }
  }

  function endDrag() {
    stopAutoScroll();
    const current = session.current;
    const hover = hoverRef.current;
    session.current = null;
    hoverRef.current = null;
    setActiveIndex(null);
    setHoverIndex(null);
    if (current && hover != null && hover !== current.index) {
      const next = moveItem(rowsRef.current, current.index, hover);
      rowsRef.current = next;
      setRows(next);
      void persist(next.map((list) => list.id));
    }
    requestAnimationFrame(() => dragY.setValue(0));
  }

  function confirmDelete(list: ContactListSummary) {
    Alert.alert(
      `Delete “${list.name}”?`,
      'People and their Enzuna details stay safe. Only this list is removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete list',
          style: 'destructive',
          onPress: () => {
            void deleteList(list.id);
          },
        },
      ],
    );
  }

  async function deleteList(listId: string) {
    try {
      await deleteContactList(listId);
      trackListDeleted();
      onChanged();
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} sheetStyle={styles.sheet}>
      <View style={styles.header}>
        <Text style={styles.title}>Manage lists</Text>
        <Pressable onPress={onCreate} hitSlop={8} accessibilityRole="button" accessibilityLabel="New list">
          <Text style={styles.newList}>New list</Text>
        </Pressable>
      </View>
      <Text style={styles.subtitle}>
        {lists.length} {lists.length === 1 ? 'list' : 'lists'}
      </Text>
      <View style={styles.card}>
        <ScrollView
          ref={scrollRef}
          style={[styles.scroll, { maxHeight: scrollMaxHeight }]}
          scrollEnabled={activeIndex == null}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onLayout={measureList}
          onScroll={(event) => {
            scrollOffset.current = event.nativeEvent.contentOffset.y;
          }}>
          {rows.map((list, index) => (
            <ListRow
              key={list.id}
              list={list}
              isLast={index === rows.length - 1}
              dragging={index === activeIndex}
              shift={neighborShift(index, activeIndex, hoverIndex)}
              dragY={dragY}
              onEdit={() => {
                if (session.current) return;
                onEdit(list.id);
              }}
              onDelete={() => confirmDelete(list)}
              onGrant={() => beginDrag(index)}
              onMove={(dy, fingerY) => moveDrag(index, dy, fingerY)}
              onRelease={endDrag}
            />
          ))}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

function ListRow({
  list,
  isLast,
  dragging,
  shift,
  dragY,
  onEdit,
  onDelete,
  onGrant,
  onMove,
  onRelease,
}: {
  list: ContactListSummary;
  isLast: boolean;
  dragging: boolean;
  shift: number;
  dragY: Animated.Value;
  onEdit: () => void;
  onDelete: () => void;
  onGrant: () => void;
  onMove: (dy: number, fingerY: number) => void;
  onRelease: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const handlers = useRef({ onGrant, onMove, onRelease });
  handlers.current = { onGrant, onMove, onRelease };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => handlers.current.onGrant(),
        onPanResponderMove: (_event, gesture) => handlers.current.onMove(gesture.dy, gesture.moveY),
        onPanResponderRelease: () => handlers.current.onRelease(),
        onPanResponderTerminate: () => handlers.current.onRelease(),
      }),
    [],
  );

  return (
    <Animated.View
      style={[
        styles.row,
        isLast && styles.rowLast,
        dragging && styles.rowDragging,
        {
          transform: [{ translateY: dragging ? dragY : shift }],
          zIndex: dragging ? 2 : 0,
        },
      ]}>
      <Pressable
        style={styles.rowMain}
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${list.name}`}>
        <Text style={styles.name}>{list.name}</Text>
        <Text style={styles.count}>
          {list.memberCount} {list.memberCount === 1 ? 'person' : 'people'}
        </Text>
      </Pressable>
      <View
        {...pan.panHandlers}
        style={styles.handle}
        accessibilityRole="adjustable"
        accessibilityLabel={`Drag to reorder ${list.name}`}>
        <Ionicons name="reorder-three" size={22} color={paper.text.tertiary} />
      </View>
      <Pressable
        onPress={onDelete}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${list.name}`}
        style={styles.iconButton}>
        <Ionicons name="trash-outline" size={18} color={paper.clay} />
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    sheet: {
      maxHeight: '75%',
      paddingHorizontal: 22,
    },
    header: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
    },
    newList: {
      color: paper.navy,
      fontSize: 14,
      fontWeight: theme.font.weights.semibold,
    },
    subtitle: {
      flexShrink: 0,
      marginTop: 4,
      marginBottom: 14,
      fontSize: 13,
      color: paper.text.secondary,
    },
    card: {
      flexShrink: 1,
      minHeight: 0,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 16,
      overflow: 'hidden',
    },
    scroll: {
      flexGrow: 0,
      flexShrink: 1,
      minHeight: 0,
    },
    row: {
      height: ROW_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      backgroundColor: paper.surface,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    rowDragging: {
      shadowColor: '#000000',
      shadowOpacity: 0.12,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    rowMain: {
      flex: 1,
      justifyContent: 'center',
    },
    name: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.primary,
    },
    count: {
      marginTop: 2,
      fontSize: 12.5,
      color: paper.text.secondary,
    },
    handle: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconButton: {
      minWidth: 34,
      minHeight: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
