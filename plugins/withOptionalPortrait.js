const { withAndroidManifest } = require('@expo/config-plugins');

const PORTRAIT_FEATURE = 'android.hardware.screen.portrait';

/**
 * Portrait orientation implies android.hardware.screen.portrait is required.
 * Play then hides the app from devices that do not advertise that feature.
 * Declaring it optional keeps the screen in portrait and lets those devices install.
 */
function withOptionalPortrait(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const features = manifest['uses-feature'] ?? [];
    const existing = features.find((feature) => feature.$?.['android:name'] === PORTRAIT_FEATURE);

    if (existing) {
      existing.$['android:required'] = 'false';
    } else {
      features.push({
        $: {
          'android:name': PORTRAIT_FEATURE,
          'android:required': 'false',
        },
      });
    }

    manifest['uses-feature'] = features;
    return config;
  });
}

module.exports = withOptionalPortrait;
