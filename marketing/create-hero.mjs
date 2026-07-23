import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS = path.join(__dirname, 'screenshots');
const HERO = path.join(__dirname, 'hero');

async function roundedPhone(inputPath, width, rotate = 0) {
  const meta = await sharp(inputPath).metadata();
  const scale = width / meta.width;
  const height = Math.round(meta.height * scale);

  const phone = await sharp(inputPath).resize(width, height).png().toBuffer();

  const radius = Math.round(width * 0.12);
  const mask = Buffer.from(
    `<svg width="${width}" height="${height}">
      <rect x="0" y="0" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="white"/>
    </svg>`,
  );

  const rounded = await sharp(phone)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  if (rotate === 0) return rounded;

  return sharp(rounded)
    .rotate(rotate, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

async function phoneShadow(w, h) {
  return sharp({
    create: {
      width: w + 40,
      height: h + 40,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      {
        input: Buffer.from(
          `<svg width="${w + 40}" height="${h + 40}">
            <defs>
              <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="16" stdDeviation="24" flood-color="#1A1A1A" flood-opacity="0.12"/>
              </filter>
            </defs>
            <rect x="20" y="20" width="${w}" height="${h}" rx="${Math.round(w * 0.12)}" fill="white" filter="url(#s)"/>
          </svg>`,
        ),
        top: 0,
        left: 0,
      },
    ])
    .png()
    .toBuffer();
}

async function createHero3Up() {
  const width = 2400;
  const height = 1400;
  const bg = '#FAFAF8';

  const today = await roundedPhone(path.join(SCREENSHOTS, '01-today.png'), 320, -8);
  const people = await roundedPhone(path.join(SCREENSHOTS, '02-people.png'), 340, 0);
  const profile = await roundedPhone(path.join(SCREENSHOTS, '03-profile.png'), 320, 8);

  const todayMeta = await sharp(today).metadata();
  const peopleMeta = await sharp(people).metadata();
  const profileMeta = await sharp(profile).metadata();

  const todayShadow = await phoneShadow(todayMeta.width, todayMeta.height);
  const peopleShadow = await phoneShadow(peopleMeta.width, peopleMeta.height);
  const profileShadow = await phoneShadow(profileMeta.width, profileMeta.height);

  const canvas = sharp({
    create: { width, height, channels: 4, background: bg },
  });

  const composites = [
    { input: todayShadow, top: 220, left: 420 },
    { input: today, top: 240, left: 440 },
    { input: peopleShadow, top: 180, left: 980 },
    { input: people, top: 200, left: 1000 },
    { input: profileShadow, top: 220, left: 1540 },
    { input: profile, top: 240, left: 1560 },
  ];

  await canvas
    .composite(composites)
    .png()
    .toFile(path.join(HERO, 'hero-3-screens.png'));

  console.log('Wrote hero/hero-3-screens.png');
}

async function createFeature({ filename, title, subtitle, leftFile, rightFile, leftWidth = 280, rightWidth = 280 }) {
  const width = 2400;
  const height = 1400;
  const bg = '#FAFAF8';

  const left = await roundedPhone(path.join(SCREENSHOTS, leftFile), leftWidth, -4);
  const right = await roundedPhone(path.join(SCREENSHOTS, rightFile), rightWidth, 4);
  const leftMeta = await sharp(left).metadata();
  const rightMeta = await sharp(right).metadata();

  const titleSvg = Buffer.from(
    `<svg width="${width}" height="220">
      <style>
        .title { fill: #1A1A1A; font: 600 56px 'DM Sans', system-ui, sans-serif; }
        .sub { fill: #6B6B6B; font: 400 32px 'DM Sans', system-ui, sans-serif; }
      </style>
      <text x="120" y="90" class="title">${title}</text>
      <text x="120" y="160" class="sub">${subtitle}</text>
    </svg>`,
  );

  await sharp({
    create: { width, height, channels: 4, background: bg },
  })
    .composite([
      { input: titleSvg, top: 80, left: 0 },
      { input: left, top: 360, left: 320 },
      { input: right, top: 360, left: 1280 },
    ])
    .png()
    .toFile(path.join(HERO, filename));

  console.log(`Wrote hero/${filename}`);
}

async function main() {
  fs.mkdirSync(HERO, { recursive: true });

  await createHero3Up();
  await createFeature({
    filename: 'feature-reminders.png',
    title: 'Gentle reminders',
    subtitle: 'Birthdays, follow-ups, and quiet nudges — never spam.',
    leftFile: '01-today.png',
    rightFile: '07-onboarding-notifications.png',
  });
  await createFeature({
    filename: 'feature-profiles.png',
    title: 'Rich profiles',
    subtitle: 'Family, preferences, and life details in one calm place.',
    leftFile: '03-profile.png',
    rightFile: '04-profile-family.png',
  });
  await createFeature({
    filename: 'feature-private.png',
    title: 'Private by design',
    subtitle: 'Everything stays on your phone. No account, no cloud.',
    leftFile: '08-settings.png',
    rightFile: '06-onboarding-welcome.png',
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
