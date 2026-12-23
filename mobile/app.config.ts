import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';

/**
 * Three environments. `APP_ENV` picks one at build time:
 *   development  installs beside the others and may use a server on this network over http
 *   staging      a copy of production with its own server
 *   production   the Play Store app: refuses to be built against anything but a real https server
 */
const ENVIRONMENTS = {
  development: { id: 'in.nakshatra.app.dev', name: 'Nakshatra Dev' },
  staging: { id: 'in.nakshatra.app.staging', name: 'Nakshatra Staging' },
  production: { id: 'in.nakshatra.app', name: 'Nakshatra' },
} as const;

const env = (process.env.APP_ENV ?? 'development') as keyof typeof ENVIRONMENTS;
if (!(env in ENVIRONMENTS)) throw new Error(`APP_ENV must be one of ${Object.keys(ENVIRONMENTS).join(', ')}.`);
const dev = env === 'development';

/** 10.0.2.2 is how an Android emulator reaches the computer it runs on. */
const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? (dev ? 'http://10.0.2.2:4400' : '')).replace(/\/+$/, '');

export function assertServer(environment: string, address: string): URL {
  let url: URL;
  try { url = new URL(address); } catch { throw new Error(`EXPO_PUBLIC_API_URL must be the address of the ${environment} server.`); }
  if (environment !== 'development') {
    if (url.protocol !== 'https:') throw new Error(`A ${environment} build needs an https server.`);
    const local = /^(localhost|.*\.localhost|.*\.local|.*\.test|.*\.internal|\[.*\]|127\..*|10\..*|0\.0\.0\.0|192\.168\..*|172\.(1[6-9]|2\d|3[01])\..*)$/;
    if (local.test(url.hostname) || !url.hostname.includes('.')) throw new Error(`A ${environment} build cannot use a server on a private network.`);
    if (url.pathname !== '/' || url.search) throw new Error('EXPO_PUBLIC_API_URL must have no path.');
  }
  return url;
}
const server = assertServer(env, apiUrl);

const version = '1.0.0';
const googleServices = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
const ground = '#0f1230';

const config: ExpoConfig = {
  name: ENVIRONMENTS[env].name,
  slug: 'nakshatra',
  scheme: dev ? 'nakshatra-dev' : env === 'staging' ? 'nakshatra-staging' : 'nakshatra',
  version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: ground,
  ios: { bundleIdentifier: ENVIRONMENTS[env].id, supportsTablet: false },
  android: {
    package: ENVIRONMENTS[env].id,
    versionCode: Number(process.env.APP_VERSION_CODE ?? 1),
    // Tokens and saved screens must never end up in a cloud backup.
    allowBackup: false,
    adaptiveIcon: { backgroundColor: ground, foregroundImage: './assets/adaptive-foreground.png', monochromeImage: './assets/adaptive-monochrome.png' },
    ...(existsSync(googleServices) ? { googleServicesFile: googleServices } : {}),
    blockedPermissions: [
      'android.permission.CAMERA', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.READ_MEDIA_IMAGES',
      'android.permission.READ_MEDIA_VIDEO', 'android.permission.READ_MEDIA_AUDIO', 'android.permission.READ_MEDIA_VISUAL_USER_SELECTED', 'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.FOREGROUND_SERVICE', 'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK', 'android.permission.FOREGROUND_SERVICE_MICROPHONE', 'android.permission.MODIFY_AUDIO_SETTINGS',
      'com.google.android.gms.permission.AD_ID',
    ],
    intentFilters: [{
      action: 'VIEW', autoVerify: !dev, category: ['BROWSABLE', 'DEFAULT'],
      data: ['/c/join/', '/i/', '/s/', '/verify-email', '/reset-password', '/gifts/claim/'].map((pathPrefix) => ({ scheme: server.protocol.replace(':', ''), host: server.hostname, ...(server.port ? { port: server.port } : {}), pathPrefix })),
    }],
  },
  plugins: [
    'expo-router',
    ['expo-secure-store', { configureAndroidBackup: false, faceIDPermission: 'Nakshatra uses this to unlock your journal.' }],
    ['expo-splash-screen', { image: './assets/splash.png', imageWidth: 160, backgroundColor: ground }],
    ['expo-notifications', { icon: './assets/notification.png', color: '#f38c48', defaultChannel: 'default' }],
    ['expo-audio', { microphonePermission: 'Nakshatra uses the microphone only while you record a voice note.' }],
    ['expo-image-picker', { photosPermission: 'Nakshatra opens only the photos you pick.', cameraPermission: false, microphonePermission: false }],
    ['expo-build-properties', { android: { usesCleartextTraffic: dev, enableMinifyInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true, buildArchs: ['armeabi-v7a', 'arm64-v8a', 'x86_64'] } }],
    ['expo-local-authentication', { faceIDPermission: 'Nakshatra uses this to unlock your journal.' }],
    ['expo-navigation-bar', { enforceContrast: false }],
    'expo-font', 'expo-image', 'expo-localization', 'expo-sharing', 'expo-status-bar',
    './plugins/withReleaseSigning.js',
  ],
  experiments: { typedRoutes: false },
  extra: { env, apiUrl, push: existsSync(googleServices), router: {} },
};

export default config;
