import { Stack } from 'expo-router';

import { theme } from '@/constants/theme';

export default function ListLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: theme.colors.accent,
        headerStyle: { backgroundColor: theme.colors.background },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}>
      <Stack.Screen name="[id]/index" options={{ title: 'Edit list', headerBackTitle: 'People' }} />
      <Stack.Screen
        name="[id]/add-people"
        options={{ title: 'Add people', headerBackTitle: 'Back' }}
      />
    </Stack>
  );
}
