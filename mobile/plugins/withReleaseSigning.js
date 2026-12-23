const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Signs release builds with the upload key when its four values are in the environment (GitHub secrets). Without them
 * a release build is signed with Android's public debug key: fine for testing on a phone, refused by Google Play.
 */
module.exports = (config) => withAppBuildGradle(config, (c) => {
  const signing = `
        upload {
            if (System.getenv("UPLOAD_KEYSTORE_FILE")) {
                storeFile file(System.getenv("UPLOAD_KEYSTORE_FILE"))
                storePassword System.getenv("UPLOAD_KEYSTORE_PASSWORD")
                keyAlias System.getenv("UPLOAD_KEY_ALIAS")
                keyPassword System.getenv("UPLOAD_KEY_PASSWORD")
            }
        }`;
  let src = c.modResults.contents;
  if (src.includes('signingConfigs.upload')) return c;
  const block = /signingConfigs \{/;
  const release = /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!block.test(src) || !release.test(src)) throw new Error('The Android template changed: release signing could not be set up.');
  src = src.replace(block, (m) => m + signing);
  src = src.replace(release, '$1signingConfig System.getenv("UPLOAD_KEYSTORE_FILE") ? signingConfigs.upload : signingConfigs.debug');
  c.modResults.contents = src;
  return c;
});
