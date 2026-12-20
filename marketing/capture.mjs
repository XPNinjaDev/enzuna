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
  ['screen-today-empty', '09-today-empty.png'],
  ['screen-today-completed', '10-today-completed.png'],
  ['screen-people-family', '11-people-family.png'],
  ['screen-people-walkthrough', '12-people-walkthrough.png'],
  ['screen-profile-followups', '13-profile-followups.png'],
  ['screen-profile-details', '14-profile-details.png'],
  ['screen-profile-overview', '15-profile-overview.png'],
  ['screen-notes', '16-notes.png'],
  ['screen-note-composer', '17-note-composer.png'],
  ['screen-feedback', '18-feedback.png'],
  ['screen-feedback-success', '19-feedback-success.png'],
  ['screen-onboarding-contacts', '20-onboarding-contacts.png'],
  ['screen-onboarding-intro', '21-onboarding-intro.png'],
  ['screen-list', '22-list.png'],
  ['screen-list-add-people', '23-list-add-people.png'],
  ['screen-sort-sheet', '24-sort-sheet.png'],
  ['screen-create-list', '25-create-list.png'],
  ['screen-manage-lists', '26-manage-lists.png'],
  ['screen-checkin-later', '27-checkin-later.png'],
  ['screen-followup-later', '28-followup-later.png'],
  ['screen-recurrence', '29-recurrence.png'],
  ['screen-walkthrough', '30-walkthrough.png'],
  ['screen-birthday-picker', '31-birthday-picker.png'],
  ['screen-settings-privacy', '32-settings-privacy.png'],
  ['screen-whats-new', '33-whats-new.png'],
  ['screen-today-whats-new', '34-today-whats-new.png'],
  ['screen-today-checkin', '35-today-checkin.png'],
  ['screen-today-related-birthday', '36-today-related-birthday.png'],
  ['screen-related-picker', '37-related-picker.png'],
  ['screen-feedback-topic', '38-feedback-topic.png'],
];

/** Newsletter crops. Default selector is .release-shot; use .phone when the whole screen is the feature. */
const RELEASE_SCREENS = [
  ['screen-release-editorial-paper', 'change-editorial-paper.png', '.phone'],
  ['screen-release-whats-new', 'change-whats-new.png'],
  ['screen-release-dated-notes', 'change-dated-notes.png'],
  ['screen-release-family-link', 'change-family-link.png'],
  ['screen-release-related-birthday', 'change-related-birthday.png'],
  ['screen-release-quick-checkin', 'change-quick-checkin.png'],
  ['screen-release-seasonal-themes', 'change-seasonal-themes.png'],
  ['screen-release-update-emails', 'change-update-emails.png'],
  ['screen-release-permissions', 'change-permissions.png'],
];

/** Google Play listing: 1080×1920 after resize. See marketing/play-store/README.md */
const PLAY_STORE_SCREENS = [
  ['screen-today', '01-today.png'],
  ['screen-people', '02-people.png'],
  ['screen-profile', '03-profile.png'],
  ['screen-profile-family', '04-profile-family.png'],
  ['screen-notes', '05-notes.png'],
  ['screen-settings', '06-settings.png'],
  ['screen-list', '07-list.png'],
  ['screen-onboarding-welcome', '08-onboarding-welcome.png'],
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
  await page.evaluateHandle('document.fonts.ready');
  if (playStoreMode) {
    await page.addStyleTag({
      content: `
        .phone { width: 360px; height: 640px; }
        .onboard-body { padding: 16px 24px 8px; }
        .brand-mark { width: 52px; height: 52px; margin-bottom: 14px; }
        .onboard-headline { font-size: 26px; line-height: 31px; }
        .onboard-copy { margin-top: 8px; }
        .feature-list { margin-top: 14px; }
        .feature-row { padding: 10px 0; }
        .onboard-actions { padding: 4px 24px 16px; }
      `,
    });
  }

  const jobs = playStoreMode ? PLAY_STORE_SCREENS : SCREENS;

  for (const [id, filename] of jobs) {
    const handle = await page.$(`#${id} .phone`);
    if (!handle) throw new Error(`Missing #${id} .phone`);
    await handle.screenshot({ path: path.join(outDir, filename) });
    const prefix = playStoreMode ? 'play-store/screenshots/' : 'screenshots/';
    console.log(`Wrote ${prefix}${filename}`);
  }

  if (!playStoreMode) {
    for (const [id, filename, selector = '.release-shot'] of RELEASE_SCREENS) {
      const handle = await page.$(`#${id} ${selector}`);
      if (!handle) throw new Error(`Missing #${id} ${selector}`);
      await handle.screenshot({ path: path.join(outDir, filename) });
      console.log(`Wrote screenshots/${filename}`);
    }
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
