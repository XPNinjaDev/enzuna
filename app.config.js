const base = require('./app.json').expo;

const sentryOrg = process.env.SENTRY_ORG;
const sentryProject = process.env.SENTRY_PROJECT || 'enzuna';

const plugins = (base.plugins ?? []).filter((plugin) => plugin !== '@sentry/react-native');

if (sentryOrg) {
  plugins.push([
    '@sentry/react-native/expo',
    {
      url: 'https://sentry.io/',
      organization: sentryOrg,
      project: sentryProject,
    },
  ]);
} else {
  plugins.push('@sentry/react-native');
}

/** @type {import('expo/config').ExpoConfig} */
module.exports = {
  expo: {
    ...base,
    android: {
      ...base.android,
      blockedPermissions: [
        ...(base.android?.blockedPermissions ?? []),
        'android.permission.RECORD_AUDIO',
      ],
    },
    plugins,
  },
};
