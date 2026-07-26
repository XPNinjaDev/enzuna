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
];

/** Feature-specific screens for release newsletters (one per change). */
const RELEASE_SCREENS = [
  ['screen-release-snooze', 'change-snooze-reminders.png'],
  ['screen-release-keyboard', 'change-keyboard-forms.png'],
  ['screen-release-recurrence', 'change-recurring-followups.png'],
  ['screen-release-location', 'change-current-location.png'],
  ['screen-release-first-met', 'change-first-met-anniversary.png'],
];

async function main() {
  const outDir = path.join(__dirname, 'screenshots');
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3 });

  const htmlFile = path.join(__dirname, 'screens.html');
  await page.goto(`file://${htmlFile}`, { waitUntil: 'networkidle0' });

  for (const [id, filename] of [...SCREENS, ...RELEASE_SCREENS]) {
    const handle = await page.$(`#${id} .phone`);
    if (!handle) throw new Error(`Missing #${id} .phone`);
    if (id === 'screen-release-first-met') {
      await page.evaluate((screenId) => {
        const scroll = document.querySelector(`#${screenId} .screen-scroll-inner`);
        if (scroll) scroll.scrollTop = 168;
      }, id);
    }
    await handle.screenshot({ path: path.join(outDir, filename) });
    console.log(`Wrote screenshots/${filename}`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
