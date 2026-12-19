import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_PAPER_PALETTE, theme, type PaperBadgeColors } from '@/constants/theme';
import { useTheme } from '@/lib/theme-pack/useTheme';
import { getContactInitials } from '@/lib/utils/contact-initials';

export function getAvatarPalette(
  seed: string,
  palettes: readonly PaperBadgeColors[] = DEFAULT_PAPER_PALETTE.avatarTints,
): { bg: string; fg: string } {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const source = palettes.length > 0 ? palettes : DEFAULT_PAPER_PALETTE.avatarTints;
  return source[Math.abs(hash) % source.length];
}

export function getAvatarTint(
  seed: string,
  palettes: readonly PaperBadgeColors[] = DEFAULT_PAPER_PALETTE.avatarTints,
): string {
  return getAvatarPalette(seed, palettes).bg;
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

const SIZES = { sm: 36, md: 40, lg: 54, profile: 68, xl: 80 } as const;
const FONT_SIZES = { sm: 12, md: 13, lg: 18, profile: 24, xl: 26 } as const;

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
  const { paper } = useTheme();
  const palette = getAvatarPalette(seed, paper.avatarTints);
  const useSerif = size === 'lg' || size === 'profile' || size === 'xl';

  return (
    <View
      style={[
        styles.avatar,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
          backgroundColor: palette.bg,
        },
      ]}>
      <Text
        style={[
          useSerif ? styles.initialsSerif : styles.initialsSans,
          { fontSize: FONT_SIZES[size], color: palette.fg },
        ]}>
        {initials}
      </Text>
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
    flexShrink: 0,
  },
  initialsSans: {
    fontWeight: theme.font.weights.semibold,
    letterSpacing: 0.3,
  },
  initialsSerif: {
    fontFamily: theme.font.serifSemibold,
  },
});
