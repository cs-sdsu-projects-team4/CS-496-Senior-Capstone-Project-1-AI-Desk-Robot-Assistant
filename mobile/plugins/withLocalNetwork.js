const { withAndroidManifest } = require('@expo/config-plugins');
// WebView navigation itself is restricted to HTTPS or private LAN HTTP in App.tsx.
module.exports = config => withAndroidManifest(config, config => {
  config.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'true';
  return config;
});
