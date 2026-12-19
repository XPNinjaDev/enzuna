import { Stack } from 'expo-router';

import { useTheme } from '@/lib/theme-pack/useTheme';

export default function ListLayout() {
  const { paper } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerTintColor: paper.navy,
        headerStyle: { backgroundColor: paper.background },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: paper.background },
      }}>
      <Stack.Screen name="[id]/index" options={{ title: 'Edit list', headerBackTitle: 'People' }} />
      <Stack.Screen
        name="[id]/add-people"
        options={{ title: 'Add people', headerBackTitle: 'Back' }}
      />
    </Stack>
  );
}
