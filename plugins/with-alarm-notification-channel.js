const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const channelMetaName = 'com.google.firebase.messaging.default_notification_channel_id';

module.exports = function withAlarmNotificationChannel(config) {
  const notificationPlugin = config.plugins?.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-notifications');
  const defaultChannel = notificationPlugin?.[1]?.defaultChannel;
  if (!defaultChannel) throw new Error('Set expo-notifications defaultChannel before the alarm channel plugin');

  return withAndroidManifest(config, (nextConfig) => {
    const manifest = nextConfig.modResults.manifest;
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(nextConfig.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, channelMetaName, defaultChannel);
    const channel = application['meta-data'].find((entry) => entry.$?.['android:name'] === channelMetaName);

    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    channel.$['tools:replace'] = 'android:value';
    return nextConfig;
  });
};
