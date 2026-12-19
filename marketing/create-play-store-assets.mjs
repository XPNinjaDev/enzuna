import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'play-store');
const SCREENSHOTS = path.join(__dirname, 'screenshots');
const ICON_SOURCE = path.join(__dirname, '..', 'assets', 'images', 'icon.png');
const ICON_BG = { r: 10, g: 35, b: 68 }; // #0A2344

/** Keep the E mark and dot; flatten all background blues to one color. */
function flattenIconBackground(data, channels) {
  for (let i = 0; i < data.length; i += channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = channels === 4 ? data[i + 3] : 255;
    if (a === 0) continue;

    const isCream = r > 175 && g > 165 && b > 145;
    const isOrange = r > 130 && r < 245 && g > 85 && g < 195 && b < 145;
    if (isCream || isOrange) continue;

    data[i] = ICON_BG.r;
    data[i + 1] = ICON_BG.g;
    data[i + 2] = ICON_BG.b;
    if (channels === 4) data[i + 3] = 255;
  }
}

async function loadFlattenedIcon(size) {
  const { data, info } = await sharp(ICON_SOURCE)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  flattenIconBackground(data, info.channels);

  let pipeline = sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  });

  if (size) {
    pipeline = pipeline.resize(size, size, { fit: 'cover' });
  }

  return pipeline.png({ compressionLevel: 9 });
}

async function createPlayIcon() {
  const pipeline = await loadFlattenedIcon(512);
  await pipeline.toFile(path.join(OUT_DIR, 'play-icon-512.png'));

  console.log('Wrote play-store/play-icon-512.png (512×512, background #0A2344)');
}

async function createFeatureGraphic() {
  const width = 1024;
  const height = 500;

  const phone = await sharp(path.join(SCREENSHOTS, '01-today.png'))
    .resize(220, null)
    .png()
    .toBuffer();
  const phoneMeta = await sharp(phone).metadata();
  const phoneHeight = phoneMeta.height ?? 476;
  const phoneTop = Math.round((height - phoneHeight) / 2);
  const phoneLeft = width - 260;

  const background = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0A2344"/>
          <stop offset="100%" stop-color="#16325B"/>
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)"/>
      <circle cx="860" cy="250" r="180" fill="#4A6FA5" opacity="0.18"/>
      <circle cx="120" cy="420" r="120" fill="#4A6FA5" opacity="0.12"/>
    </svg>`,
  );

  const copy = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <text x="72" y="190" fill="#F5F0E8" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="44" font-weight="700">
        Remember the people
      </text>
      <text x="72" y="242" fill="#F5F0E8" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="44" font-weight="700">
        who matter
      </text>
      <text x="72" y="302" fill="#C8D4E8" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" font-weight="400">
        Private notes and gentle reminders
      </text>
      <text x="72" y="340" fill="#9FB0CC" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="400">
        Your notebook stays on your device
      </text>
    </svg>`,
  );

  await sharp(background)
    .composite([
      { input: copy, top: 0, left: 0 },
      { input: phone, top: phoneTop, left: phoneLeft },
    ])
    .png({ compressionLevel: 9, force: true })
    .toFile(path.join(OUT_DIR, 'feature-graphic-1024x500.png'));

  console.log('Wrote play-store/feature-graphic-1024x500.png (1024×500, no alpha)');
}

async function resizePlayScreenshots() {
  const srcDir = path.join(OUT_DIR, 'screenshots');
  if (!fs.existsSync(srcDir)) {
    console.warn('Skip resize: run npm run capture:play-store first');
    return;
  }

  const files = fs.readdirSync(srcDir).filter((name) => name.endsWith('.png'));
  for (const file of files) {
    const input = path.join(srcDir, file);
    const meta = await sharp(input).metadata();
    if (meta.width === 1080 && meta.height === 1920) {
      console.log(`OK ${file} already 1080×1920`);
      continue;
    }
    await sharp(input)
      .resize(1080, 1920, { fit: 'cover', position: 'top' })
      .png({ compressionLevel: 9 })
      .toFile(path.join(srcDir, `.tmp-${file}`));
    fs.renameSync(path.join(srcDir, `.tmp-${file}`), input);
    console.log(`Resized play-store/screenshots/${file} → 1080×1920`);
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await createPlayIcon();
  // Feature graphic and phone screenshots now come from create-play-store-variants.mjs.
  if (process.argv.includes('--legacy-graphics')) {
    await createFeatureGraphic();
    await resizePlayScreenshots();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
