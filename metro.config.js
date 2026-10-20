const { getSentryExpoConfig } = require('@sentry/react-native/metro');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getSentryExpoConfig(__dirname);

// expo-sqlite on web imports wa-sqlite.wasm. Official SDK 54 setup:
// https://docs.expo.dev/versions/v54.0.0/sdk/sqlite/
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

const previousEnhanceMiddleware = config.server?.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const withSharedArrayBufferHeaders = (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return middleware(req, res, next);
  };
  return previousEnhanceMiddleware
    ? previousEnhanceMiddleware(withSharedArrayBufferHeaders, server)
    : withSharedArrayBufferHeaders;
};

module.exports = config;
