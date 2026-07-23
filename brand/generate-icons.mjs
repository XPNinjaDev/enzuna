import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const favicon = path.join(__dirname, 'assets/favicon.png');
const outDir = path.join(__dirname, '../mobile/assets/images');
const NAVY = { r: 10, g: 31, b: 68, alpha: 1 };

async function squareIcon(size, padding = 0.18) {
  const meta = await sharp(favicon).metadata();
  const maxDim = Math.max(meta.width, meta.height);
  const inner = Math.round(size * (1 - padding * 2));
  const scale = inner / maxDim;
  const w = Math.round(meta.width * scale);
  const h = Math.round(meta.height * scale);

  const mark = await sharp(favicon).resize(w, h).png().toBuffer();

  return sharp({
    create: { width: size, height: size, channels: 4, background: NAVY },
  })
    .composite([{ input: mark, gravity: 'center' }])
    .png()
    .toBuffer();
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });

  const icon1024 = await squareIcon(1024);
  await sharp(icon1024).toFile(path.join(outDir, 'icon.png'));

  const splash = await squareIcon(512, 0.22);
  await sharp(splash).toFile(path.join(outDir, 'splash-icon.png'));

  await sharp(icon1024).resize(48, 48).toFile(path.join(outDir, 'favicon.png'));

  const fg = await squareIcon(1024, 0.24);
  await sharp(fg).toFile(path.join(outDir, 'android-icon-foreground.png'));

  await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: NAVY },
  })
    .png()
    .toFile(path.join(outDir, 'android-icon-background.png'));

  await sharp(fg).grayscale().toFile(path.join(outDir, 'android-icon-monochrome.png'));

  console.log('App icons written to mobile/assets/images/');
  console.log('Run `npm run generate-icons:android` in mobile/ to sync native Android launcher + splash assets.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
