// Extends app.json with values from .env / .env.local (Expo loads them before this runs).
// Keep static settings in app.json; only environment-specific values go here.

module.exports = ({ config }) => {
  const admobAppId = process.env.ADMOB_APP_ID;

  const plugins = (config.plugins || []).map((plugin) => {
    if (admobAppId && Array.isArray(plugin) && plugin[0] === 'react-native-google-mobile-ads') {
      return [plugin[0], { ...plugin[1], androidAppId: admobAppId, iosAppId: admobAppId }];
    }
    return plugin;
  });

  return { ...config, plugins };
};
