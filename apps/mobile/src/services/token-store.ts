import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'ep_refresh_token';

/**
 * The refresh token lives in the platform keystore (Keychain / Android Keystore).
 * The browser preview has no keystore, and a refresh token must never go to localStorage,
 * so there it is kept in memory only: reloading the page signs the user out.
 */
let memoryToken: string | null = null;
const native = Platform.OS !== 'web';

export const tokenStore = {
  get: async () => (native ? SecureStore.getItemAsync(KEY) : memoryToken),
  set: async (token: string) => {
    if (native) await SecureStore.setItemAsync(KEY, token);
    else memoryToken = token;
  },
  clear: async () => {
    if (native) await SecureStore.deleteItemAsync(KEY);
    else memoryToken = null;
  },
};
