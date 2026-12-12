const { withAppBuildGradle } = require('expo/config-plugins');

const debugReleaseSigning = `            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
`;

module.exports = function withStoreReleaseSigning(config) {
  return withAppBuildGradle(config, (nextConfig) => {
    const gradle = nextConfig.modResults;
    if (gradle.language !== 'groovy') throw new Error('Expected Groovy app/build.gradle');
    if (gradle.contents.includes(debugReleaseSigning)) {
      gradle.contents = gradle.contents.replace(debugReleaseSigning,
        '            // EAS Build injects the store release signing configuration.\n');
    } else if (gradle.contents.includes('signingConfig signingConfigs.debug', gradle.contents.indexOf('release {'))) {
      throw new Error('Could not safely remove debug signing from the release build');
    }
    return nextConfig;
  });
};
