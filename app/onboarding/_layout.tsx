import { Stack } from 'expo-router';

import { useTheme } from '@/lib/theme-pack/useTheme';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

export default function OnboardingLayout() {
  const { paper } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: paper.background },
      }}>
      <Stack.Screen name="welcome" options={{ animation: 'none' }} />
      <Stack.Screen name="index" options={{ animation: 'none' }} />
    </Stack>
  );
}
