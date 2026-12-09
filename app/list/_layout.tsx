import { Stack } from 'expo-router';

import { theme } from '@/constants/theme';

export default function ListLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: theme.paper.navy,
        headerStyle: { backgroundColor: theme.paper.background },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.paper.background },
      }}>
      <Stack.Screen name="[id]/index" options={{ title: 'Edit list', headerBackTitle: 'People' }} />
      <Stack.Screen
        name="[id]/add-people"
        options={{ title: 'Add people', headerBackTitle: 'Back' }}
      />
    </Stack>
  );
}
