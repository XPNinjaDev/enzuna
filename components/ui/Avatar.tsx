import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import { getContactInitials } from '@/lib/utils/contact-initials';

const AVATAR_TINTS = ['#D8E4F0', '#E8EEF5', '#EDEAE2', '#F4ECDD', '#DDE8E0'];

export function getAvatarTint(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_TINTS[Math.abs(hash) % AVATAR_TINTS.length];
}

type AvatarProps = {
  name: string;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  photoUri?: string | null;
  cacheKey?: string;
  size?: 'sm' | 'md' | 'lg' | 'profile' | 'xl';
};

const SIZES = { sm: 36, md: 44, lg: 56, profile: 64, xl: 80 } as const;
const FONT_SIZES = { sm: 13, md: 15, lg: 18, profile: 19, xl: 24 } as const;

function InitialsAvatar({
  initials,
  seed,
  size,
  dimension,
}: {
  initials: string;
  seed: string;
  size: keyof typeof SIZES;
  dimension: number;
}) {
  return (
    <View
      style={[
        styles.avatar,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: getAvatarTint(seed),
        },
      ]}>
      <Text style={[styles.initials, { fontSize: FONT_SIZES[size] }]}>{initials}</Text>
    </View>
  );
}

export function Avatar({
  name,
  firstName,
  middleName,
  lastName,
  photoUri,
  cacheKey,
  size = 'md',
}: AvatarProps) {
  const dimension = SIZES[size];
  const [imageError, setImageError] = useState(false);
  const initials = useMemo(
    () => getContactInitials({ firstName, middleName, lastName, displayName: name }),
    [firstName, middleName, lastName, name],
  );

  useEffect(() => {
    setImageError(false);
  }, [photoUri, cacheKey]);

  if (photoUri && !imageError) {
    const separator = photoUri.includes('?') ? '&' : '?';
    const uri = cacheKey ? `${photoUri}${separator}v=${encodeURIComponent(cacheKey)}` : photoUri;

    return (
      <Image
        source={{ uri }}
        onError={() => setImageError(true)}
        style={{
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
        }}
      />
    );
  }

  return <InitialsAvatar initials={initials} seed={name} size={size} dimension={dimension} />;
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
