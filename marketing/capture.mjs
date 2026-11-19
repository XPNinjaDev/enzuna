import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SCREENS = [
  ['screen-today', '01-today.png'],
  ['screen-people', '02-people.png'],
  ['screen-profile', '03-profile.png'],
  ['screen-profile-family', '04-profile-family.png'],
  ['screen-profile-preferences', '05-profile-preferences.png'],
  ['screen-onboarding-welcome', '06-onboarding-welcome.png'],
  ['screen-onboarding-notifications', '07-onboarding-notifications.png'],
  ['screen-settings', '08-settings.png'],
  ['screen-profile-followup', '09-profile-followup.png'],
  ['screen-profile-followup-done', '10-profile-followup-done.png'],
];

/** Feature-specific screens for release newsletters (one per change). Default crop: .release-shot */
const RELEASE_SCREENSHOT_SELECTOR = '.release-shot';

const RELEASE_SCREENS = [
  // Legacy full-phone captures — prefer .release-shot for new releases
  ['screen-release-snooze', 'change-snooze-reminders.png', '.phone'],
  ['screen-release-keyboard', 'change-keyboard-forms.png', '.phone'],
  ['screen-release-recurrence', 'change-recurring-followups.png', '.phone'],
  ['screen-release-location', 'change-current-location.png', '.phone'],
  ['screen-release-first-met', 'change-first-met-anniversary.png', '.phone'],
  ['screen-release-past-followups', 'change-past-followups.png'],
  ['screen-release-birthday-picker', 'change-birthday-picker.png'],
  ['screen-release-feedback-photos', 'change-feedback-photos.png'],
  ['screen-release-followup-dates', 'change-followup-dates.png'],
  ['screen-release-followup-reopen', 'change-followup-reopen.png'],
  ['screen-release-today-due', 'change-today-due.png'],
  ['screen-release-notebook-backup', 'change-notebook-backup.png'],
  ['screen-release-lists', 'change-lists.png'],
  ['screen-release-sort', 'change-recently-updated.png'],
  ['screen-release-walkthrough', 'change-walkthrough.png'],
  ['screen-release-intro', 'change-onboarding-intro.png'],
];

/** Google Play listing — 1080×1920 (360×640 viewport @ 3×). See marketing/play-store/README.md */
const PLAY_STORE_SCREENS = [
  ['screen-today', '01-today.png'],
  ['screen-people', '02-people.png'],
  ['screen-profile', '03-profile.png'],
  ['screen-profile-family', '04-profile-family.png'],
  ['screen-settings', '05-settings.png'],
];

async function main() {
  const playStoreMode = process.argv.includes('--play-store');
  const outDir = playStoreMode
    ? path.join(__dirname, 'play-store', 'screenshots')
    : path.join(__dirname, 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await puppeteer.launch({ headless: true, protocolTimeout: 180_000 });
  const page = await browser.newPage();
  await page.setViewport(
    playStoreMode
      ? { width: 360, height: 640, deviceScaleFactor: 3 }
      : { width: 390, height: 844, deviceScaleFactor: 3 },
  );

  const htmlFile = path.join(__dirname, 'screens.html');
  await page.goto(`file://${htmlFile}`, { waitUntil: 'load', timeout: 60_000 });

  const jobs = playStoreMode
    ? PLAY_STORE_SCREENS.map(([screenId, file]) => [screenId, file, '.phone'])
    : [
        ...SCREENS.map(([screenId, file]) => [screenId, file, '.phone']),
        ...RELEASE_SCREENS.map(([screenId, file, selector]) => [
          screenId,
          file,
          selector ?? RELEASE_SCREENSHOT_SELECTOR,
        ]),
      ];

  for (const entry of jobs) {
    const [id, filename, selector] = entry;
    const handle = await page.$(`#${id} ${selector}`);
    if (!handle) throw new Error(`Missing #${id} ${selector}`);
    if (id === 'screen-release-first-met') {
      await page.evaluate((screenId) => {
        const scroll = document.querySelector(`#${screenId} .screen-scroll-inner`);
        if (scroll) scroll.scrollTop = 168;
      }, id);
    }
    await handle.screenshot({ path: path.join(outDir, filename) });
    const prefix = playStoreMode ? 'play-store/screenshots/' : 'screenshots/';
    console.log(`Wrote ${prefix}${filename}`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
