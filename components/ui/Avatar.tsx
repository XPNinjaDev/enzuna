import { Image, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

const AVATAR_TINTS = ['#E8EEF5', '#F4ECDD', '#EDEAE2', '#E8EFE9', '#F2EEE6'];

export function getAvatarTint(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_TINTS[Math.abs(hash) % AVATAR_TINTS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

type AvatarProps = {
  name: string;
  photoUri?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
};

const SIZES = { sm: 36, md: 44, lg: 56, xl: 80 } as const;
const FONT_SIZES = { sm: 13, md: 15, lg: 18, xl: 24 } as const;

export function Avatar({ name, photoUri, size = 'md' }: AvatarProps) {
  const dimension = SIZES[size];

  if (photoUri) {
    return (
      <Image
        source={{ uri: photoUri }}
        style={{
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
        }}
      />
    );
  }

  return (
    <View
      style={[
        styles.avatar,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: getAvatarTint(name),
        },
      ]}>
      <Text style={[styles.initials, { fontSize: FONT_SIZES[size] }]}>{getInitials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: theme.colors.text.primary,
    fontWeight: theme.font.weights.medium,
  },
});
