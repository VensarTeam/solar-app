const { withAppBuildGradle } = require('expo/config-plugins');

const propertiesBlock = `def localReleaseSigningPropertiesFile = new File(projectRoot, '.signing/keystore.properties')
def localReleaseSigningProperties = new Properties()
if (localReleaseSigningPropertiesFile.isFile()) {
    localReleaseSigningPropertiesFile.withInputStream { localReleaseSigningProperties.load(it) }
}
def localReleaseSigningAvailable = ['storeFile', 'storePassword', 'keyAlias', 'keyPassword'].every {
    localReleaseSigningProperties.getProperty(it)?.trim()
}
`;

const signingConfigBlock = `    signingConfigs {
        if (localReleaseSigningAvailable) {
            release {
                storeFile file(new File(projectRoot, localReleaseSigningProperties.getProperty('storeFile')))
                storePassword localReleaseSigningProperties.getProperty('storePassword')
                keyAlias localReleaseSigningProperties.getProperty('keyAlias')
                keyPassword localReleaseSigningProperties.getProperty('keyPassword')
            }
        }
`;

const releaseBuildTypeBlock = `        release {
            // EAS Build injects signing when the local keystore is absent.
            if (localReleaseSigningAvailable) {
                signingConfig signingConfigs.release
            }
`;

module.exports = function withStoreReleaseSigning(config) {
  return withAppBuildGradle(config, (nextConfig) => {
    const gradle = nextConfig.modResults;
    if (gradle.language !== 'groovy') throw new Error('Expected Groovy app/build.gradle');

    let contents = gradle.contents;
    const projectRootLine = 'def projectRoot = rootDir.getAbsoluteFile().getParentFile().getAbsolutePath()\n';
    if (!contents.includes('def localReleaseSigningPropertiesFile =')) {
      if (!contents.includes(projectRootLine)) throw new Error('Could not locate Android project root');
      contents = contents.replace(projectRootLine, `${projectRootLine}\n${propertiesBlock}`);
    }

    if (!contents.includes('if (localReleaseSigningAvailable) {\n            release {')) {
      if (!contents.includes('    signingConfigs {\n')) throw new Error('Could not locate signing configs');
      contents = contents.replace('    signingConfigs {\n', signingConfigBlock);
    }

    const defaultDebugSigning = [
      '            // Caution! In production, you need to generate your own keystore file.',
      '            // see https://reactnative.dev/docs/signed-apk-android.',
      '            signingConfig signingConfigs.debug',
      '',
    ].join('\n');
    contents = contents.replace(defaultDebugSigning, '');

    const releaseStart = '        release {\n';
    const releasePosition = contents.indexOf(releaseStart, contents.indexOf('    buildTypes {'));
    if (releasePosition < 0) throw new Error('Could not locate release build type');
    const releaseEnd = contents.indexOf('\n        }', releasePosition);
    const releaseContents = contents.slice(releasePosition, releaseEnd);
    if (releaseContents.includes('signingConfig signingConfigs.debug')) {
      throw new Error('Could not safely remove debug signing from the release build');
    }
    if (!releaseContents.includes('if (localReleaseSigningAvailable)')) {
      contents = contents.slice(0, releasePosition) + releaseBuildTypeBlock + contents.slice(releasePosition + releaseStart.length);
      contents = contents.replace('            // EAS Build injects the store release signing configuration.\n', '');
    }

    gradle.contents = contents;
    return nextConfig;
  });
};
