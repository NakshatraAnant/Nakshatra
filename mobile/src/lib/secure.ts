import * as SecureStore from 'expo-secure-store';

/** Small secrets, kept by Android's keystore: the sign-in token, the key for saved screens, and the journal lock. */
const OPTIONS: SecureStore.SecureStoreOptions = { keychainService: 'nakshatra' };

export async function readSecret(key: string): Promise<string | null> {
  try { return await SecureStore.getItemAsync(key, OPTIONS); } catch {
    // A keystore entry can become unreadable (for example after the phone's lock was reset). Treat it as absent.
    await SecureStore.deleteItemAsync(key, OPTIONS).catch(() => undefined);
    return null;
  }
}
export const writeSecret = (key: string, value: string) => SecureStore.setItemAsync(key, value, OPTIONS);
export const dropSecret = (key: string) => SecureStore.deleteItemAsync(key, OPTIONS).catch(() => undefined);
