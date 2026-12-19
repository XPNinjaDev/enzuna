import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { useWhatsNew } from '@/lib/whats-new/useWhatsNew';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { hasUnread } = useWhatsNew();
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: paper.navy,
        tabBarInactiveTintColor: paper.text.tertiary,
        tabBarStyle: {
          backgroundColor: paper.background,
          borderTopColor: paper.border,
          borderTopWidth: 1,
          height: (Platform.OS === 'ios' ? 56 : 60) + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
        },
        tabBarLabelStyle: {
          fontSize: theme.font.sizes.tab,
          fontWeight: theme.font.weights.medium,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color }) => <Ionicons name="home-outline" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: 'People',
          tabBarIcon: ({ color }) => <Ionicons name="people-outline" size={21} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => (
            <View style={styles.iconWrap}>
              <Ionicons name="settings-outline" size={21} color={color} />
              {hasUnread ? <View style={styles.unreadDot} /> : null}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    iconWrap: {
      position: 'relative',
    },
    unreadDot: {
      position: 'absolute',
      top: -1,
      right: -3,
      width: 7,
      height: 7,
      borderRadius: theme.radius.full,
      backgroundColor: paper.logoDot,
      borderWidth: 1.2,
      borderColor: paper.background,
    },
  });
