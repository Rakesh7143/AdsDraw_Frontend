// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // games/src is plain browser JavaScript that runs inside a WebView; the bundle is generated from it
    ignores: ['dist/*', 'games/src/*', 'games/build.js', 'games/bundle.generated.ts'],
  },
]);
