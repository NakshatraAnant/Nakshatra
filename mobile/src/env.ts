import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as { env?: string; apiUrl?: string; push?: boolean };

export const ENV = extra.env ?? 'production';
/** Development builds only: they may point at another computer on the same Wi-Fi and show the server screen. */
export const IS_DEV_BUILD = ENV === 'development';
export const DEFAULT_API = extra.apiUrl ?? '';
/** True when this build was made with a Firebase file, so it can receive push messages at all. */
export const CAN_PUSH = extra.push === true;
export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0';
