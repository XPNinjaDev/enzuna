const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

/** Material DatePicker requires Theme.Material3.DayNight.NoActionBar (datetimepicker docs). */
function withMaterial3Theme(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const stylesPath = path.join(
        config.modRequest.platformProjectRoot,
        'app/src/main/res/values/styles.xml',
      );

      if (!fs.existsSync(stylesPath)) {
        return config;
      }

      const contents = fs.readFileSync(stylesPath, 'utf8');
      const updated = contents.replace(
        /Theme\.AppCompat\.DayNight\.NoActionBar/g,
        'Theme.Material3.DayNight.NoActionBar',
      );

      if (updated !== contents) {
        fs.writeFileSync(stylesPath, updated);
      }

      return config;
    },
  ]);
}

module.exports = withMaterial3Theme;
