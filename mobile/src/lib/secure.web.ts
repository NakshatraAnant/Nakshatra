/** Browser preview for development only; the Android app uses the keystore (secure.ts). Lasts until the tab is closed. */
export const readSecret = (key: string) => Promise.resolve(sessionStorage.getItem(`nk.${key}`));
export const writeSecret = (key: string, value: string) => Promise.resolve(sessionStorage.setItem(`nk.${key}`, value));
export const dropSecret = (key: string) => Promise.resolve(sessionStorage.removeItem(`nk.${key}`));
