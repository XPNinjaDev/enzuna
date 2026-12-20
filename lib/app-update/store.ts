import { Linking, Platform } from 'react-native';

export const PLAY_STORE_PACKAGE = 'com.enzuna.app';
export const PLAY_STORE_MARKET_URL = `market://details?id=${PLAY_STORE_PACKAGE}`;
export const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;

export async function openPlayStoreListing(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  try {
    await Linking.openURL(PLAY_STORE_MARKET_URL);
    return true;
  } catch {
    try {
      await Linking.openURL(PLAY_STORE_WEB_URL);
      return true;
    } catch {
      return false;
    }
  }
}
