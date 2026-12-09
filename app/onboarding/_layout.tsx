import { Stack } from 'expo-router';

import { theme } from '@/constants/theme';

export const unstable_settings = {
  initialRouteName: 'welcome',
};

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: theme.paper.background },
      }}>
      <Stack.Screen name="welcome" options={{ animation: 'none' }} />
      <Stack.Screen name="index" options={{ animation: 'none' }} />
    </Stack>
  );
}
