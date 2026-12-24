import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLAY_STORE_DIR = path.join(__dirname, 'play-store');
const PLAY_STORE_MID_DIR = path.join(__dirname, 'play-store-mid');
const VARIANTS_DIR = path.join(PLAY_STORE_DIR, 'variants');
const SCREENS_HTML = path.join(__dirname, 'screens.html');
const STYLES_CSS = path.join(__dirname, 'styles.css');
const FONTS_DIR = path.join(__dirname, '..', 'assets', 'fonts');

const ANDROID_STATUS_BAR_HTML = `
  <span class="android-time">10:00</span>
  <span class="android-icons" aria-hidden="true">
    <svg width="15" height="12" viewBox="0 0 18 14" fill="currentColor">
      <path d="M9 11.2a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9Zm-3.6-2.4a5.2 5.2 0 0 1 7.2 0l1.2-1.2a6.9 6.9 0 0 0-9.6 0l1.2 1.2Zm-2.7-2.7a9 9 0 0 1 12.6 0l1.2-1.2a10.7 10.7 0 0 0-15 0l1.2 1.2Z"/>
    </svg>
    <svg width="13" height="12" viewBox="0 0 16 14" fill="currentColor">
      <rect x="1" y="9" width="2.4" height="4" rx="0.6"/>
      <rect x="4.8" y="6.5" width="2.4" height="6.5" rx="0.6"/>
      <rect x="8.6" y="4" width="2.4" height="9" rx="0.6"/>
      <rect x="12.4" y="1" width="2.4" height="12" rx="0.6"/>
    </svg>
    <svg width="10" height="13" viewBox="0 0 10 15" fill="currentColor">
      <rect x="3" y="0.5" width="4" height="1.8" rx="0.6"/>
      <rect x="1" y="2.3" width="8" height="12.2" rx="1.6"/>
    </svg>
  </span>
`;

const SHOTS = [
  {
    file: '01-today.png',
    screenId: 'screen-today',
    theme: 'navy',
    flattenBg: { r: 10, g: 35, b: 68 },
    eyebrow: 'Today',
    headlineLine1: 'Remember who',
    headlineAccent: 'matters.',
    tiltAngle: -3.5,
    calloutTilt: 1.8,
    calloutTopUpright: 344,
    calloutTopTilted: 350,
    extraPhoneCss: `
      #screen-today-inner .highlight-card {
        opacity: 0;
      }
    `,
    calloutHtml: `
      <div class="callout-card callout-birthday">
        <div class="callout-avatar sage">MR</div>
        <div class="callout-copy">
          <div class="callout-tag sand">Birthday today</div>
          <div class="callout-title">Maya Rosen</div>
          <div class="callout-meta">Turning 39 · Dec 19, 1987</div>
        </div>
        <div class="callout-dismiss">×</div>
      </div>
    `,
  },
  {
    file: '02-profile-notes.png',
    screenId: 'screen-profile',
    theme: 'sand',
    flattenBg: { r: 244, g: 237, b: 224 },
    eyebrow: 'Private notes',
    headlineLine1: 'Keep the',
    headlineAccent: 'little details.',
    tiltAngle: 3.2,
    calloutTilt: -1.6,
    calloutTopUpright: 540,
    calloutTopTilted: 538,
    extraPhoneCss: `
      #screen-profile-inner .notes-card .note-row:nth-of-type(2) {
        opacity: 0;
      }
      #screen-profile-inner .notes-card .note-row:nth-of-type(3) {
        padding-top: 18px;
      }
    `,
    calloutHtml: `
      <div class="callout-card callout-note">
        <div class="callout-note-head">
          <span class="callout-tag muted">Today · Note</span>
          <span class="callout-note-person">Alex Morgan</span>
        </div>
        <div class="callout-body">Asked about the pottery class. Wants to try a weekend workshop.</div>
      </div>
    `,
  },
  {
    file: '03-family.png',
    screenId: 'screen-profile-family',
    theme: 'slate',
    flattenBg: { r: 235, g: 240, b: 246 },
    eyebrow: 'Family & close ones',
    headlineLine1: 'Partners, kids,',
    headlineAccent: 'birthdays.',
    tiltAngle: -3.2,
    calloutTilt: 1.6,
    calloutTopUpright: 492,
    calloutTopTilted: 498,
    extraPhoneCss: `
      #screen-profile-family-inner .family-card:first-of-type {
        opacity: 0;
      }
    `,
    calloutHtml: `
      <div class="callout-card callout-family">
        <div class="callout-family-top">
          <span class="callout-tag muted">Partner</span>
          <span class="callout-pill sage">⇄ Linked both ways</span>
        </div>
        <div class="callout-family-row">
          <div class="callout-avatar pink">RS</div>
          <div class="callout-copy">
            <div class="callout-title">Rina Shah</div>
            <div class="callout-meta">Birthday Oct 12 · Pediatric nursing</div>
          </div>
          <div class="callout-chevron">›</div>
        </div>
      </div>
    `,
  },
  {
    file: '04-people.png',
    screenId: 'screen-people',
    theme: 'paper',
    flattenBg: { r: 237, g: 231, b: 218 },
    eyebrow: 'Your circle',
    headlineLine1: 'Organize',
    headlineAccent: 'your circle.',
    tiltAngle: 3.2,
    calloutTilt: 0,
    calloutTopUpright: 0,
    calloutTopTilted: 0,
    extraPhoneCss: '',
    calloutHtml: '',
  },
  {
    file: '05-privacy.png',
    screenId: 'screen-settings-privacy',
    theme: 'navy',
    flattenBg: { r: 10, g: 35, b: 68 },
    eyebrow: 'Local first',
    headlineLine1: 'Private.',
    headlineAccent: 'On your device.',
    tiltAngle: -3.2,
    calloutTilt: 1.6,
    calloutTopUpright: 730,
    calloutTopTilted: 724,
    extraPhoneCss: `
      #screen-settings-privacy-inner .settings-section:first-child {
        display: none;
      }
      #screen-settings-privacy-inner .screen-scroll-inner {
        margin-top: 0 !important;
        padding-top: 2px;
      }
      #screen-settings-privacy-inner .privacy-pills,
      #screen-settings-privacy-inner .settings-footer {
        display: none;
      }
      #screen-settings-privacy-inner .privacy-note {
        font-size: 11px;
        line-height: 15.5px;
      }
    `,
    calloutHtml: `
      <div class="callout-card callout-privacy">
        <div class="callout-privacy-head">
          <span class="callout-lock" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="4" y="11" width="16" height="10" rx="2"/>
              <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
            </svg>
          </span>
          <span class="callout-title small">Stays on your phone</span>
        </div>
        <div class="callout-pills">
          <span class="callout-pill blue">Device only</span>
          <span class="callout-pill blue">No sign-in</span>
          <span class="callout-pill sage">No ads</span>
        </div>
      </div>
    `,
  },
];

function fontFaceCss() {
  const regular = `file://${path.join(FONTS_DIR, 'SourceSerif4-Regular.ttf')}`;
  const semibold = `file://${path.join(FONTS_DIR, 'SourceSerif4-Semibold.ttf')}`;
  return `
    @font-face {
      font-family: 'Source Serif 4';
      src: url('${regular}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'Source Serif 4';
      src: url('${semibold}') format('truetype');
      font-weight: 600;
      font-style: normal;
    }
  `;
}

function buildScreenshotHtml({ shot, phoneHtml, stylesCss, tilted }) {
  const modeClass = tilted ? 'mode-tilted' : 'mode-upright';
  const phoneTransform = tilted
    ? `translateX(-50%) rotate(${shot.tiltAngle}deg) scale(0.93)`
    : `translateX(-50%) scale(0.98)`;

  const calloutTop = tilted ? shot.calloutTopTilted : shot.calloutTopUpright;
  const calloutTransform = tilted
    ? `translateX(-50%) rotate(${shot.calloutTilt}deg)`
    : `translateX(-50%)`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
${stylesCss}
${fontFaceCss()}

html, body {
  width: 540px;
  height: 960px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: transparent;
}

.canvas {
  width: 540px;
  height: 960px;
  position: relative;
  overflow: hidden;
  font-family: var(--sans);
}

/* Brand theme backgrounds */
.theme-navy {
  background:
    radial-gradient(circle at 86% 18%, rgba(74, 111, 165, 0.28) 0%, rgba(74, 111, 165, 0) 48%),
    radial-gradient(circle at 12% 84%, rgba(217, 139, 95, 0.14) 0%, rgba(217, 139, 95, 0) 44%),
    linear-gradient(160deg, #0A2344 0%, #112C51 58%, #16325B 100%);
}
.theme-sand {
  background:
    radial-gradient(circle at 85% 16%, rgba(217, 139, 95, 0.18) 0%, rgba(217, 139, 95, 0) 46%),
    radial-gradient(circle at 14% 88%, rgba(22, 50, 91, 0.08) 0%, rgba(22, 50, 91, 0) 48%),
    linear-gradient(165deg, #F5EFE2 0%, #ECE2CE 100%);
}
.theme-slate {
  background:
    radial-gradient(circle at 18% 18%, rgba(74, 111, 165, 0.18) 0%, rgba(74, 111, 165, 0) 48%),
    radial-gradient(circle at 88% 82%, rgba(217, 139, 95, 0.12) 0%, rgba(217, 139, 95, 0) 44%),
    linear-gradient(165deg, #ECF1F7 0%, #DCE6F2 100%);
}
.theme-paper {
  background:
    radial-gradient(circle at 84% 20%, rgba(61, 110, 89, 0.12) 0%, rgba(61, 110, 89, 0) 45%),
    radial-gradient(circle at 15% 80%, rgba(217, 139, 95, 0.13) 0%, rgba(217, 139, 95, 0) 45%),
    linear-gradient(165deg, #EFE9DC 0%, #E3DAC8 100%);
}

/* Top headline area (~18% height) */
.copy-zone {
  position: relative;
  z-index: 4;
  padding: 36px 36px 0;
  text-align: center;
}
.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #D98B5F;
}
.theme-navy .eyebrow-pill { color: #A9BDD9; }
.theme-sand .eyebrow-pill,
.theme-paper .eyebrow-pill { color: #7B6751; }
.theme-slate .eyebrow-pill { color: #4A668C; }

.headline {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 42px;
  line-height: 45px;
  letter-spacing: -0.9px;
}
.theme-navy .headline { color: #F9F7F3; }
.theme-navy .headline .accent { color: #E8AC82; }

.theme-sand .headline,
.theme-paper .headline,
.theme-slate .headline { color: #17181C; }
.theme-sand .headline .accent,
.theme-paper .headline .accent,
.theme-slate .headline .accent { color: #16325B; }

/* Framed phone screen sized cleanly inside the canvas */
.phone-stage {
  position: absolute;
  left: 50%;
  top: 190px;
  transform-origin: center top;
  transform: ${phoneTransform};
  z-index: 2;
}
.mode-tilted .phone-stage {
  top: 204px;
}

.phone-frame {
  padding: 8px;
  border-radius: 40px;
  position: relative;
}
.theme-navy .phone-frame {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.08) 100%);
  box-shadow:
    0 34px 68px rgba(4, 12, 26, 0.52),
    0 12px 24px rgba(4, 12, 26, 0.32);
}
.theme-sand .phone-frame,
.theme-slate .phone-frame,
.theme-paper .phone-frame {
  background: linear-gradient(180deg, rgba(22, 50, 91, 0.14) 0%, rgba(22, 50, 91, 0.06) 100%);
  box-shadow:
    0 32px 60px rgba(22, 50, 91, 0.18),
    0 10px 22px rgba(23, 24, 28, 0.09);
}
.mode-tilted .phone-frame {
  box-shadow:
    0 42px 80px rgba(6, 16, 34, 0.34),
    0 14px 28px rgba(6, 16, 34, 0.2);
}

.phone-frame .phone {
  width: 390px;
  height: 742px;
  border-radius: 32px;
  overflow: hidden;
  border: 1px solid rgba(23, 24, 28, 0.06);
}

/* Clean Android status bar */
.status-bar {
  height: 40px;
  padding: 10px 22px 0;
  font-size: 13px;
  font-weight: 600;
  color: #17181C;
}
.android-icons {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #17181C;
}

.stack-nav .back {
  font-weight: 500;
}

${shot.extraPhoneCss}

/* True lifted pop-out callout cards centered across the frame */
.callout-wrap {
  position: absolute;
  z-index: 6;
  left: 50%;
  top: ${calloutTop}px;
  transform: ${calloutTransform};
}

.callout-card {
  width: 448px;
  border-radius: 22px;
  background: #FFFFFF;
  border: 1px solid #E5DFD4;
  box-shadow:
    0 24px 48px rgba(10, 35, 68, 0.22),
    0 8px 18px rgba(10, 35, 68, 0.12);
}
.theme-navy .callout-card {
  box-shadow:
    0 28px 56px rgba(3, 10, 22, 0.54),
    0 10px 22px rgba(3, 10, 22, 0.32);
}

.callout-birthday {
  background: #F4EDE0;
  border: 1.5px solid #E3D3B4;
  padding: 17px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
}
.callout-copy {
  flex: 1;
  min-width: 0;
}
.callout-dismiss {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.78);
  color: #C2744E;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 500;
  flex-shrink: 0;
}
.callout-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 17px;
  flex-shrink: 0;
}
.callout-avatar.sage { background: #DFE8E2; color: #2D5241; }
.callout-avatar.pink { background: #F0E6EA; color: #7A4459; }
.callout-tag {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 2px;
}
.callout-tag.sand { color: #876736; }
.callout-tag.muted { color: #8F897F; }
.callout-title {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 20px;
  line-height: 24px;
  color: #17181C;
}
.callout-title.small {
  font-size: 18px;
  line-height: 22px;
}
.callout-meta {
  font-size: 13.5px;
  color: #6E6A63;
  margin-top: 2px;
}

.callout-note {
  padding: 13px 20px;
  border-left: 4px solid #16325B;
}
.callout-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.callout-note-person {
  font-size: 12px;
  font-weight: 600;
  color: #16325B;
}
.callout-body {
  font-size: 15.5px;
  line-height: 22px;
  color: #17181C;
}

.callout-family {
  padding: 16px 20px;
  background: #FCFBF8;
}
.callout-family-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 11px;
}
.callout-family-row {
  display: flex;
  align-items: center;
  gap: 13px;
}
.callout-chevron {
  font-size: 20px;
  color: #9E9990;
  padding-right: 2px;
}

.callout-privacy {
  padding: 14px 20px;
  background: #FCFBF8;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.callout-privacy-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.callout-lock {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #EBF0F6;
  color: #16325B;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.callout-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.callout-pill {
  font-size: 12.5px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 999px;
}
.callout-pill.blue { background: #EBF0F6; color: #16325B; }
.callout-pill.sage { background: #E7F0EB; color: #3D6E59; }
</style>
</head>
<body>
  <div class="canvas theme-${shot.theme} ${modeClass}">
    <div class="copy-zone">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot.eyebrow}</div>
      <div class="headline">${shot.headlineLine1}<br/><span class="accent">${shot.headlineAccent}</span></div>
    </div>
    <div class="phone-stage">
      <div class="phone-frame" id="${shot.screenId}-inner">
        ${phoneHtml}
      </div>
    </div>
    ${shot.calloutHtml ? `<div class="callout-wrap">${shot.calloutHtml}</div>` : ''}
  </div>
</body>
</html>`;
}

function buildFeatureGraphicHtml({ stylesCss, tilted }) {
  const modeClass = tilted ? 'mode-tilted' : 'mode-upright';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
${stylesCss}
${fontFaceCss()}

html, body {
  width: 1024px;
  height: 500px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: #0A2344;
}

.fg {
  width: 1024px;
  height: 500px;
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 82% 28%, rgba(74, 111, 165, 0.34) 0%, rgba(74, 111, 165, 0) 48%),
    radial-gradient(circle at 14% 88%, rgba(217, 139, 95, 0.16) 0%, rgba(217, 139, 95, 0) 44%),
    linear-gradient(135deg, #0A2344 0%, #112C51 54%, #16325B 100%);
  font-family: var(--sans);
}

/* Keep all key elements strictly inside the 54px outer safe margin */
.fg-left {
  position: absolute;
  left: 68px;
  top: 50%;
  transform: translateY(-50%);
  width: 452px;
  z-index: 4;
}
.fg-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 1.7px;
  text-transform: uppercase;
  color: #A9BDD9;
  margin-bottom: 16px;
}
.fg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #D98B5F;
}
.fg-headline {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 54px;
  line-height: 60px;
  letter-spacing: -1.1px;
  color: #F9F7F3;
}
.fg-headline .accent {
  color: #E8AC82;
}

.fg-right {
  position: absolute;
  right: 72px;
  top: 50%;
  transform: translateY(-50%);
  width: 386px;
  height: 364px;
  z-index: 3;
}
.mode-tilted .fg-right {
  width: 374px;
  height: 348px;
  right: 76px;
}

.fg-back-card {
  display: none;
}
.mode-tilted .fg-back-card {
  display: block;
  position: absolute;
  inset: 10px 6px 6px 14px;
  border-radius: 24px;
  background: rgba(249, 247, 243, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.16);
  transform: rotate(3.2deg);
}

.fg-card {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 24px;
  background: #F9F7F3;
  border: 1px solid rgba(255, 255, 255, 0.65);
  box-shadow:
    0 28px 56px rgba(3, 10, 22, 0.5),
    0 10px 22px rgba(3, 10, 22, 0.3);
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-sizing: border-box;
}
.mode-tilted .fg-card {
  transform: rotate(-3.2deg);
}

.fg-card-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.fg-card-eyebrow {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: #9E9990;
  margin-bottom: 2px;
}
.fg-card-title {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 27px;
  line-height: 31px;
  letter-spacing: -0.5px;
  color: #17181C;
}
.fg-badge {
  font-size: 11px;
  font-weight: 600;
  color: #3D6E59;
  background: #E7F0EB;
  padding: 4px 10px;
  border-radius: 999px;
}

.fg-bday {
  background: #F4EDE0;
  border: 1px solid #E8DEC9;
  border-radius: 16px;
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.fg-av {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 15px;
  flex-shrink: 0;
}
.fg-av.sage { background: #DFE8E2; color: #2D5241; }
.fg-av.tan { background: #EDE8DE; color: #6E6352; }
.fg-bday-tag {
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.9px;
  text-transform: uppercase;
  color: #876736;
}
.fg-name {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 16.5px;
  line-height: 20px;
  color: #17181C;
}
.fg-meta {
  font-size: 12px;
  color: #6E6A63;
}
.fg-due {
  color: #16325B;
  font-weight: 600;
}

.fg-section-label {
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: #9E9990;
  margin-bottom: 7px;
}
.fg-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 13px;
  background: #FFFFFF;
  border: 1px solid #E8E3D9;
  border-radius: 14px;
}
.fg-ring {
  width: 19px;
  height: 19px;
  border-radius: 50%;
  border: 1.8px solid #16325B;
  flex-shrink: 0;
}
.fg-row-grow {
  flex: 1;
  min-width: 0;
}
.fg-pill {
  font-size: 11px;
  font-weight: 600;
  color: #16325B;
  background: #EBF0F6;
  padding: 5px 10px;
  border-radius: 999px;
  flex-shrink: 0;
}
</style>
</head>
<body>
  <div class="fg ${modeClass}">
    <div class="fg-left">
      <div class="fg-eyebrow"><span class="fg-dot"></span>Private relationship notebook</div>
      <div class="fg-headline">Remember the people who <span class="accent">matter.</span></div>
    </div>
    <div class="fg-right">
      <div class="fg-back-card"></div>
      <div class="fg-card">
        <div class="fg-card-top">
          <div>
            <div class="fg-card-eyebrow">Saturday, 19 December</div>
            <div class="fg-card-title">Today</div>
          </div>
          <span class="fg-badge">On device</span>
        </div>

        <div class="fg-bday">
          <div class="fg-av sage">MR</div>
          <div>
            <div class="fg-bday-tag">Birthday today</div>
            <div class="fg-name">Maya Rosen</div>
            <div class="fg-meta">Turning 39 · Dec 19, 1987</div>
          </div>
        </div>

        <div>
          <div class="fg-section-label">Follow-ups</div>
          <div class="fg-row">
            <div class="fg-ring"></div>
            <div class="fg-row-grow">
              <div class="fg-name">Daniel Kim</div>
              <div class="fg-meta">Trip to Lisbon · <span class="fg-due">Due today</span></div>
            </div>
          </div>
        </div>

        <div class="fg-row">
          <div class="fg-av tan" style="width:30px;height:30px;font-size:12px">LO</div>
          <div class="fg-row-grow">
            <div class="fg-name" style="font-size:14.5px">Lee Okafor</div>
            <div class="fg-meta" style="font-size:11px">Last in touch 10 months ago</div>
          </div>
          <span class="fg-pill">Reached out</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function extractPhones(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(`file://${SCREENS_HTML}`, { waitUntil: 'load', timeout: 60_000 });
  await page.evaluateHandle('document.fonts.ready');

  const ids = [...new Set(SHOTS.map((s) => s.screenId))];
  const phones = await page.evaluate(
    (screenIds, androidStatusHtml) => {
      const out = {};
      for (const id of screenIds) {
        const phone = document.querySelector(`#${id} .phone`);
        if (!phone) throw new Error(`Missing #${id} .phone in screens.html`);
        const clone = phone.cloneNode(true);
        const sb = clone.querySelector('.status-bar');
        if (sb) sb.innerHTML = androidStatusHtml;
        out[id] = clone.outerHTML;
      }
      return out;
    },
    ids,
    ANDROID_STATUS_BAR_HTML,
  );

  await page.close();
  return phones;
}

async function renderVariant({ browser, variantName, tilted, phones, stylesCss }) {
  const outDir = path.join(VARIANTS_DIR, variantName);
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Render 5 portrait screenshots (1080x1920 opaque 24-bit PNG)
  const shotPage = await browser.newPage();
  await shotPage.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });

  for (const shot of SHOTS) {
    const html = buildScreenshotHtml({
      shot,
      phoneHtml: phones[shot.screenId],
      stylesCss,
      tilted,
    });
    await shotPage.setContent(html, { waitUntil: 'load' });
    await shotPage.evaluateHandle('document.fonts.ready');

    const rawBuf = await shotPage.screenshot({ type: 'png' });
    const outPath = path.join(outDir, shot.file);
    await sharp(rawBuf)
      .resize(1080, 1920, { fit: 'cover' })
      .flatten({ background: shot.flattenBg })
      .png({ compressionLevel: 9 })
      .toFile(outPath);

    console.log(`Wrote play-store/variants/${variantName}/${shot.file}`);
  }
  await shotPage.close();

  // 2. Render Feature Graphic (1024x500 opaque 24-bit PNG)
  const fgPage = await browser.newPage();
  await fgPage.setViewport({ width: 1024, height: 500, deviceScaleFactor: 2 });
  const fgHtml = buildFeatureGraphicHtml({ stylesCss, tilted });
  await fgPage.setContent(fgHtml, { waitUntil: 'load' });
  await fgPage.evaluateHandle('document.fonts.ready');

  const fgRaw = await fgPage.screenshot({ type: 'png' });
  const fgOutPath = path.join(outDir, 'feature-graphic-1024x500.png');
  await sharp(fgRaw)
    .resize(1024, 500, { kernel: 'lanczos3' })
    .flatten({ background: { r: 10, g: 35, b: 68 } })
    .png({ compressionLevel: 9 })
    .toFile(fgOutPath);

  console.log(`Wrote play-store/variants/${variantName}/feature-graphic-1024x500.png`);
  await fgPage.close();
}

function buildPanoramaStripHtml({ phones, stylesCss }) {
  const shot1 = SHOTS[0];
  const shot2 = SHOTS[1];
  const shot3 = SHOTS[2];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
${stylesCss}
${fontFaceCss()}

html, body {
  width: 1620px;
  height: 960px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: #0A2344;
}

.pano {
  width: 1620px;
  height: 960px;
  position: relative;
  overflow: hidden;
  font-family: var(--sans);
}

/* Continuous 3-panel Editorial Paper background */
.pano-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
}

/* Subtle shared editorial thread running behind the phones across all 3 tiles */
.pano-ribbon {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

/* Individual panel headline zones (each centered inside its 540px tile) */
.panel-copy {
  position: absolute;
  top: 0;
  width: 540px;
  padding: 36px 36px 0;
  text-align: center;
  z-index: 4;
  box-sizing: border-box;
}
.panel-copy.p1 { left: 0; }
.panel-copy.p2 { left: 540px; }
.panel-copy.p3 { left: 1080px; }

.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #D98B5F;
}
.p1 .eyebrow-pill { color: #A9BDD9; }
.p2 .eyebrow-pill { color: #7B6751; }
.p3 .eyebrow-pill { color: #4A668C; }

.headline {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 42px;
  line-height: 45px;
  letter-spacing: -0.9px;
}
.p1 .headline { color: #F9F7F3; }
.p1 .headline .accent { color: #E8AC82; }
.p2 .headline,
.p3 .headline { color: #17181C; }
.p2 .headline .accent,
.p3 .headline .accent { color: #16325B; }

/* Upright phone stages inside each tile */
.phone-stage {
  position: absolute;
  top: 190px;
  transform-origin: center top;
  transform: translateX(-50%) scale(0.98);
  z-index: 2;
}
.phone-stage.p1 { left: 256px; }
.phone-stage.p2 { left: 816px; }
.phone-stage.p3 { left: 1364px; }

.phone-frame {
  padding: 8px;
  border-radius: 40px;
  position: relative;
}
.phone-stage.p1 .phone-frame {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.08) 100%);
  box-shadow:
    0 34px 68px rgba(4, 12, 26, 0.5),
    0 12px 24px rgba(4, 12, 26, 0.3);
}
.phone-stage.p2 .phone-frame,
.phone-stage.p3 .phone-frame {
  background: linear-gradient(180deg, rgba(22, 50, 91, 0.14) 0%, rgba(22, 50, 91, 0.06) 100%);
  box-shadow:
    0 32px 60px rgba(22, 50, 91, 0.18),
    0 10px 22px rgba(23, 24, 28, 0.09);
}

.phone-frame .phone {
  width: 390px;
  height: 742px;
  border-radius: 32px;
  overflow: hidden;
  border: 1px solid rgba(23, 24, 28, 0.06);
}

/* Clean Android status bar */
.status-bar {
  height: 40px;
  padding: 10px 22px 0;
  font-size: 13px;
  font-weight: 600;
  color: #17181C;
}
.android-icons {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #17181C;
}
.stack-nav .back { font-weight: 500; }

/* Hide duplicated in-phone source rows beneath the lifted cards */
#screen-today-inner .highlight-card { opacity: 0; }
#screen-profile-inner .notes-card .note-row:nth-of-type(2) { opacity: 0; }
#screen-profile-inner .notes-card .note-row:nth-of-type(3) { padding-top: 18px; }
#screen-profile-family-inner .family-card:first-of-type { opacity: 0; }

/* Lifted cards: Shots 1 and 2 extend calmly across seams (x=540 and x=1080) with all text safely inside their own tile */
.pano-callout {
  position: absolute;
  z-index: 6;
}
.pano-callout.c1 {
  left: 42px;
  top: 344px;
  width: 546px; /* crosses x=540 by 48px into Shot 2 margin; phone 2 starts at x=617 */
}
.pano-callout.c2 {
  left: 594px;
  top: 540px;
  width: 526px; /* crosses x=1080 by 40px into Shot 3 margin; phone 3 starts at x=1165 */
}
.pano-callout.c3 {
  left: 1146px;
  top: 492px;
  width: 444px; /* finishes cleanly inside Shot 3 with clear breathing room from c2 tail */
}

.callout-card {
  width: 100%;
  border-radius: 22px;
  background: #FFFFFF;
  border: 1px solid #E5DFD4;
  box-shadow:
    0 24px 48px rgba(10, 35, 68, 0.22),
    0 8px 18px rgba(10, 35, 68, 0.12);
  box-sizing: border-box;
}
.c1 .callout-card {
  box-shadow:
    0 28px 56px rgba(3, 10, 22, 0.48),
    0 10px 22px rgba(3, 10, 22, 0.28);
}

.callout-birthday {
  background: #F4EDE0;
  border: 1.5px solid #E3D3B4;
  padding: 17px 22px 17px 20px;
  display: flex;
  align-items: center;
  gap: 14px;
}
.callout-copy { flex: 1; min-width: 0; }
.callout-bridge-tail {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding-left: 18px;
  padding-right: 4px;
  flex-shrink: 0;
}
.bridge-line {
  width: 44px;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(217, 139, 95, 0.25) 0%, #D98B5F 100%);
}
.bridge-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #D98B5F;
  box-shadow: 0 0 0 4px rgba(217, 139, 95, 0.22);
}

.callout-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 17px;
  flex-shrink: 0;
}
.callout-avatar.sage { background: #DFE8E2; color: #2D5241; }
.callout-avatar.pink { background: #F0E6EA; color: #7A4459; }
.callout-tag {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 2px;
}
.callout-tag.sand { color: #876736; }
.callout-tag.muted { color: #8F897F; }
.callout-title {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 20px;
  line-height: 24px;
  color: #17181C;
}
.callout-meta {
  font-size: 13.5px;
  color: #6E6A63;
  margin-top: 2px;
}

.callout-note {
  padding: 13px 20px;
  border-left: 4px solid #16325B;
  display: flex;
  align-items: center;
  gap: 14px;
}
.callout-note-main {
  flex: 1;
  min-width: 0;
  padding-right: 12px;
}
.callout-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 5px;
}
.callout-note-person {
  font-size: 12px;
  font-weight: 600;
  color: #16325B;
}
.callout-body {
  font-size: 15px;
  line-height: 21px;
  color: #17181C;
}

.callout-family {
  padding: 16px 20px;
  background: #FCFBF8;
}
.callout-family-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 11px;
}
.callout-family-row {
  display: flex;
  align-items: center;
  gap: 13px;
}
.callout-pill {
  font-size: 12.5px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 999px;
}
.callout-pill.sage { background: #E7F0EB; color: #3D6E59; }
.callout-chevron {
  font-size: 20px;
  color: #9E9990;
  padding-right: 2px;
}
</style>
</head>
<body>
  <div class="pano">
    <!-- Continuous background sweep: Navy (Shot 1) -> Warm Sand (Shot 2) -> Soft Slate (Shot 3) -->
    <svg class="pano-bg" width="1620" height="960" viewBox="0 0 1620 960" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="navyBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0A2344"/>
          <stop offset="100%" stop-color="#16325B"/>
        </linearGradient>
        <linearGradient id="sandBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#F6F0E4"/>
          <stop offset="100%" stop-color="#EBE0CC"/>
        </linearGradient>
        <linearGradient id="slateBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ECF1F7"/>
          <stop offset="100%" stop-color="#DCE6F2"/>
        </linearGradient>
      </defs>
      <!-- Base sand across middle -->
      <rect x="0" y="0" width="1620" height="960" fill="url(#sandBg)"/>
      <!-- Shot 1 deep navy with a wider sweep into Shot 2 -->
      <path d="M0,0 L652,0 C708,170 612,340 676,520 C724,680 628,820 668,960 L0,960 Z" fill="url(#navyBg)"/>
      <!-- Subtle warm terracotta accent glow along the Shot 1->2 curve -->
      <path d="M652,0 C708,170 612,340 676,520 C724,680 628,820 668,960" fill="none" stroke="#D98B5F" stroke-width="3" stroke-opacity="0.55"/>
      <!-- Shot 3 soft slate starts after the Shot 2 seam; cream from Shot 2 reaches into Shot 3 -->
      <path d="M1188,0 L1620,0 L1620,960 L1164,960 C1128,820 1210,680 1172,500 C1136,320 1204,160 1188,0 Z" fill="url(#slateBg)"/>
      <path d="M1188,0 C1204,160 1136,320 1172,500 C1210,680 1128,820 1164,960" fill="none" stroke="#4A6FA5" stroke-width="2" stroke-opacity="0.28"/>
    </svg>

    <!-- Calm continuous editorial ribbon connecting all 3 shots behind the phones -->
    <svg class="pano-ribbon" width="1620" height="960" viewBox="0 0 1620 960" xmlns="http://www.w3.org/2000/svg">
      <path d="M-20,660 C210,560 410,610 580,520 C750,430 910,490 1100,455 C1290,420 1440,510 1640,470"
        fill="none" stroke="#D98B5F" stroke-width="84" stroke-opacity="0.11" stroke-linecap="round"/>
      <path d="M-20,660 C210,560 410,610 580,520 C750,430 910,490 1100,455 C1290,420 1440,510 1640,470"
        fill="none" stroke="#D98B5F" stroke-width="2" stroke-opacity="0.42" stroke-dasharray="6 8"/>
    </svg>

    <!-- Headlines -->
    <div class="panel-copy p1">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot1.eyebrow}</div>
      <div class="headline">${shot1.headlineLine1}<br/><span class="accent">${shot1.headlineAccent}</span></div>
    </div>
    <div class="panel-copy p2">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot2.eyebrow}</div>
      <div class="headline">${shot2.headlineLine1}<br/><span class="accent">${shot2.headlineAccent}</span></div>
    </div>
    <div class="panel-copy p3">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot3.eyebrow}</div>
      <div class="headline">${shot3.headlineLine1}<br/><span class="accent">${shot3.headlineAccent}</span></div>
    </div>

    <!-- Upright Phones -->
    <div class="phone-stage p1">
      <div class="phone-frame" id="screen-today-inner">${phones['screen-today']}</div>
    </div>
    <div class="phone-stage p2">
      <div class="phone-frame" id="screen-profile-inner">${phones['screen-profile']}</div>
    </div>
    <div class="phone-stage p3">
      <div class="phone-frame" id="screen-profile-family-inner">${phones['screen-profile-family']}</div>
    </div>

    <!-- Lifted Callouts: Shots 1 & 2 gently bridge the seam, Shot 3 resolves cleanly -->
    <div class="pano-callout c1">
      <div class="callout-card callout-birthday">
        <div class="callout-avatar sage">MR</div>
        <div class="callout-copy">
          <div class="callout-tag sand">Birthday today</div>
          <div class="callout-title">Maya Rosen</div>
          <div class="callout-meta">Turning 39 · Dec 19, 1987</div>
        </div>
        <div class="callout-bridge-tail" aria-hidden="true">
          <span class="bridge-line"></span>
          <span class="bridge-dot"></span>
        </div>
      </div>
    </div>

    <div class="pano-callout c2">
      <div class="callout-card callout-note">
        <div class="callout-note-main">
          <div class="callout-note-head">
            <span class="callout-tag muted">Today · Note</span>
            <span class="callout-note-person">Alex Morgan</span>
          </div>
          <div class="callout-body">Asked about the pottery class. Wants to try a weekend workshop.</div>
        </div>
        <div class="callout-bridge-tail" aria-hidden="true">
          <span class="bridge-line"></span>
          <span class="bridge-dot"></span>
        </div>
      </div>
    </div>

    <div class="pano-callout c3">
      <div class="callout-card callout-family">
        <div class="callout-family-top">
          <span class="callout-tag muted">Partner</span>
          <span class="callout-pill sage">⇄ Linked both ways</span>
        </div>
        <div class="callout-family-row">
          <div class="callout-avatar pink">RS</div>
          <div class="callout-copy">
            <div class="callout-title">Rina Shah</div>
            <div class="callout-meta">Birthday Oct 12 · Pediatric nursing</div>
          </div>
          <div class="callout-chevron">›</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function renderPanoramaVariant({ browser, phones, stylesCss }) {
  const variantName = 'panorama';
  const outDir = path.join(VARIANTS_DIR, variantName);
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Render Shots 1-3 as a single 1620x960 (@2x = 3240x1920) connected canvas and slice cleanly
  const panoPage = await browser.newPage();
  await panoPage.setViewport({ width: 1620, height: 960, deviceScaleFactor: 2 });
  const panoHtml = buildPanoramaStripHtml({ phones, stylesCss });
  await panoPage.setContent(panoHtml, { waitUntil: 'load' });
  await panoPage.evaluateHandle('document.fonts.ready');

  const stripBuf = await panoPage.screenshot({ type: 'png' });
  await panoPage.close();

  for (let i = 0; i < 3; i++) {
    const shot = SHOTS[i];
    const outPath = path.join(outDir, shot.file);
    await sharp(stripBuf)
      .extract({ left: i * 1080, top: 0, width: 1080, height: 1920 })
      .flatten({ background: shot.flattenBg })
      .png({ compressionLevel: 9 })
      .toFile(outPath);
    console.log(`Wrote play-store/variants/${variantName}/${shot.file}`);
  }

  // 2. Shots 4-5 return to clean self-contained upright frames
  const shotPage = await browser.newPage();
  await shotPage.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });
  for (let i = 3; i < SHOTS.length; i++) {
    const shot = SHOTS[i];
    const html = buildScreenshotHtml({
      shot,
      phoneHtml: phones[shot.screenId],
      stylesCss,
      tilted: false,
    });
    await shotPage.setContent(html, { waitUntil: 'load' });
    await shotPage.evaluateHandle('document.fonts.ready');

    const rawBuf = await shotPage.screenshot({ type: 'png' });
    const outPath = path.join(outDir, shot.file);
    await sharp(rawBuf)
      .resize(1080, 1920, { fit: 'cover' })
      .flatten({ background: shot.flattenBg })
      .png({ compressionLevel: 9 })
      .toFile(outPath);
    console.log(`Wrote play-store/variants/${variantName}/${shot.file}`);
  }
  await shotPage.close();

  // 3. Matching upright Feature Graphic (1024x500 opaque 24-bit PNG)
  const fgPage = await browser.newPage();
  await fgPage.setViewport({ width: 1024, height: 500, deviceScaleFactor: 2 });
  const fgHtml = buildFeatureGraphicHtml({ stylesCss, tilted: false });
  await fgPage.setContent(fgHtml, { waitUntil: 'load' });
  await fgPage.evaluateHandle('document.fonts.ready');

  const fgRaw = await fgPage.screenshot({ type: 'png' });
  const fgOutPath = path.join(outDir, 'feature-graphic-1024x500.png');
  await sharp(fgRaw)
    .resize(1024, 500, { kernel: 'lanczos3' })
    .flatten({ background: { r: 10, g: 35, b: 68 } })
    .png({ compressionLevel: 9 })
    .toFile(fgOutPath);
  console.log(`Wrote play-store/variants/${variantName}/feature-graphic-1024x500.png`);
  await fgPage.close();
}

function buildMidPanoramaStripHtml({ phones, stylesCss }) {
  const shot2 = SHOTS[1];
  const shot3 = SHOTS[2];
  const shot4 = SHOTS[3];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
${stylesCss}
${fontFaceCss()}

html, body {
  width: 1620px;
  height: 960px;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background: #F6F0E4;
}

.pano {
  width: 1620px;
  height: 960px;
  position: relative;
  overflow: hidden;
  font-family: var(--sans);
}

.pano-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.pano-ribbon {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

.panel-copy {
  position: absolute;
  top: 0;
  width: 540px;
  padding: 36px 36px 0;
  text-align: center;
  z-index: 4;
  box-sizing: border-box;
}
.panel-copy.p2 { left: 0; }
.panel-copy.p3 { left: 540px; }
.panel-copy.p4 { left: 1080px; }

.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #D98B5F;
}
.p2 .eyebrow-pill,
.p4 .eyebrow-pill { color: #7B6751; }
.p3 .eyebrow-pill { color: #4A668C; }

.headline {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 42px;
  line-height: 45px;
  letter-spacing: -0.9px;
}
.p2 .headline,
.p3 .headline,
.p4 .headline { color: #17181C; }
.p2 .headline .accent,
.p3 .headline .accent,
.p4 .headline .accent { color: #16325B; }

.phone-stage {
  position: absolute;
  top: 190px;
  transform-origin: center top;
  transform: translateX(-50%) scale(0.98);
  z-index: 2;
}
.phone-stage.p2 { left: 270px; }
.phone-stage.p3 { left: 810px; }
.phone-stage.p4 { left: 1350px; }

.phone-frame {
  padding: 8px;
  border-radius: 40px;
  position: relative;
  background: linear-gradient(180deg, rgba(22, 50, 91, 0.14) 0%, rgba(22, 50, 91, 0.06) 100%);
  box-shadow:
    0 32px 60px rgba(22, 50, 91, 0.18),
    0 10px 22px rgba(23, 24, 28, 0.09);
}

.phone-frame .phone {
  width: 390px;
  height: 742px;
  border-radius: 32px;
  overflow: hidden;
  border: 1px solid rgba(23, 24, 28, 0.06);
}

.status-bar {
  height: 40px;
  padding: 10px 22px 0;
  font-size: 13px;
  font-weight: 600;
  color: #17181C;
}
.android-icons {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #17181C;
}
.stack-nav .back { font-weight: 500; }

#screen-profile-inner .notes-card .note-row:nth-of-type(2) { opacity: 0; }
#screen-profile-inner .notes-card .note-row:nth-of-type(3) { padding-top: 18px; }
#screen-profile-family-inner .family-card:first-of-type { opacity: 0; }

.pano-callout {
  position: absolute;
  z-index: 6;
}
.pano-callout.c2 {
  left: 54px;
  top: 540px;
  width: 526px; /* crosses x=540 by 40px into Shot 3; phone 3 starts near x=611 */
}
.pano-callout.c3 {
  left: 606px;
  top: 492px;
  width: 514px; /* crosses x=1080 by 40px into Shot 4; phone 4 starts near x=1151 */
}

.callout-card {
  width: 100%;
  border-radius: 22px;
  background: #FFFFFF;
  border: 1px solid #E5DFD4;
  box-shadow:
    0 24px 48px rgba(10, 35, 68, 0.22),
    0 8px 18px rgba(10, 35, 68, 0.12);
  box-sizing: border-box;
}

.callout-copy { flex: 1; min-width: 0; }
.callout-bridge-tail {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding-left: 18px;
  padding-right: 4px;
  flex-shrink: 0;
}
.bridge-line {
  width: 44px;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(217, 139, 95, 0.25) 0%, #D98B5F 100%);
}
.bridge-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #D98B5F;
  box-shadow: 0 0 0 4px rgba(217, 139, 95, 0.22);
}

.callout-avatar {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 17px;
  flex-shrink: 0;
}
.callout-avatar.pink { background: #F0E6EA; color: #7A4459; }
.callout-tag {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 2px;
}
.callout-tag.muted { color: #8F897F; }
.callout-title {
  font-family: 'Source Serif 4', Georgia, serif;
  font-weight: 600;
  font-size: 20px;
  line-height: 24px;
  color: #17181C;
}
.callout-meta {
  font-size: 13.5px;
  color: #6E6A63;
  margin-top: 2px;
}

.callout-note {
  padding: 13px 20px;
  border-left: 4px solid #16325B;
  display: flex;
  align-items: center;
  gap: 14px;
}
.callout-note-main {
  flex: 1;
  min-width: 0;
  padding-right: 12px;
}
.callout-note-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 5px;
}
.callout-note-person {
  font-size: 12px;
  font-weight: 600;
  color: #16325B;
}
.callout-body {
  font-size: 15px;
  line-height: 21px;
  color: #17181C;
}

.callout-family {
  padding: 16px 12px 16px 20px;
  background: #FCFBF8;
  display: flex;
  align-items: center;
  gap: 8px;
}
.callout-family-main {
  flex: 1;
  min-width: 0;
}
.callout-family-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 11px;
  gap: 10px;
}
.callout-family-row {
  display: flex;
  align-items: center;
  gap: 13px;
}
.callout-pill {
  font-size: 12.5px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 999px;
}
.callout-pill.sage { background: #E7F0EB; color: #3D6E59; }
.callout-chevron {
  font-size: 20px;
  color: #9E9990;
  padding-right: 2px;
}
</style>
</head>
<body>
  <div class="pano">
    <!-- Continuous background sweep: Warm Sand (Shot 2) -> Soft Slate (Shot 3) -> Paper (Shot 4) -->
    <svg class="pano-bg" width="1620" height="960" viewBox="0 0 1620 960" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sandBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#F6F0E4"/>
          <stop offset="100%" stop-color="#EBE0CC"/>
        </linearGradient>
        <linearGradient id="slateBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ECF1F7"/>
          <stop offset="100%" stop-color="#DCE6F2"/>
        </linearGradient>
        <linearGradient id="paperBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#EFE9DC"/>
          <stop offset="100%" stop-color="#E3DAC8"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1620" height="960" fill="url(#sandBg)"/>
      <!-- Shot 3 slate starts after the Shot 2 seam; cream from Shot 2 reaches into Shot 3 -->
      <path d="M648,0 L1620,0 L1620,960 L624,960 C588,820 670,680 632,500 C596,320 664,160 648,0 Z" fill="url(#slateBg)"/>
      <path d="M648,0 C664,160 596,320 632,500 C670,680 588,820 624,960" fill="none" stroke="#4A6FA5" stroke-width="2" stroke-opacity="0.28"/>
      <!-- Shot 4 paper starts after the Shot 3 seam; slate from Shot 3 reaches into Shot 4 -->
      <path d="M1188,0 L1620,0 L1620,960 L1164,960 C1128,820 1210,680 1172,500 C1136,320 1204,160 1188,0 Z" fill="url(#paperBg)"/>
      <path d="M1188,0 C1204,160 1136,320 1172,500 C1210,680 1128,820 1164,960" fill="none" stroke="#D98B5F" stroke-width="2" stroke-opacity="0.32"/>
    </svg>

    <svg class="pano-ribbon" width="1620" height="960" viewBox="0 0 1620 960" xmlns="http://www.w3.org/2000/svg">
      <path d="M-20,660 C210,560 410,610 580,520 C750,430 910,490 1100,455 C1290,420 1440,510 1640,470"
        fill="none" stroke="#D98B5F" stroke-width="84" stroke-opacity="0.11" stroke-linecap="round"/>
      <path d="M-20,660 C210,560 410,610 580,520 C750,430 910,490 1100,455 C1290,420 1440,510 1640,470"
        fill="none" stroke="#D98B5F" stroke-width="2" stroke-opacity="0.42" stroke-dasharray="6 8"/>
    </svg>

    <div class="panel-copy p2">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot2.eyebrow}</div>
      <div class="headline">${shot2.headlineLine1}<br/><span class="accent">${shot2.headlineAccent}</span></div>
    </div>
    <div class="panel-copy p3">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot3.eyebrow}</div>
      <div class="headline">${shot3.headlineLine1}<br/><span class="accent">${shot3.headlineAccent}</span></div>
    </div>
    <div class="panel-copy p4">
      <div class="eyebrow-pill"><span class="eyebrow-dot"></span>${shot4.eyebrow}</div>
      <div class="headline">${shot4.headlineLine1}<br/><span class="accent">${shot4.headlineAccent}</span></div>
    </div>

    <div class="phone-stage p2">
      <div class="phone-frame" id="screen-profile-inner">${phones['screen-profile']}</div>
    </div>
    <div class="phone-stage p3">
      <div class="phone-frame" id="screen-profile-family-inner">${phones['screen-profile-family']}</div>
    </div>
    <div class="phone-stage p4">
      <div class="phone-frame" id="screen-people-inner">${phones['screen-people']}</div>
    </div>

    <div class="pano-callout c2">
      <div class="callout-card callout-note">
        <div class="callout-note-main">
          <div class="callout-note-head">
            <span class="callout-tag muted">Today · Note</span>
            <span class="callout-note-person">Alex Morgan</span>
          </div>
          <div class="callout-body">Asked about the pottery class. Wants to try a weekend workshop.</div>
        </div>
        <div class="callout-bridge-tail" aria-hidden="true">
          <span class="bridge-line"></span>
          <span class="bridge-dot"></span>
        </div>
      </div>
    </div>

    <div class="pano-callout c3">
      <div class="callout-card callout-family">
        <div class="callout-family-main">
          <div class="callout-family-top">
            <span class="callout-tag muted">Partner</span>
            <span class="callout-pill sage">⇄ Linked both ways</span>
          </div>
          <div class="callout-family-row">
            <div class="callout-avatar pink">RS</div>
            <div class="callout-copy">
              <div class="callout-title">Rina Shah</div>
              <div class="callout-meta">Birthday Oct 12 · Pediatric nursing</div>
            </div>
            <div class="callout-chevron">›</div>
          </div>
        </div>
        <div class="callout-bridge-tail" aria-hidden="true">
          <span class="bridge-line"></span>
          <span class="bridge-dot"></span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function renderStandaloneShot({ page, shot, phones, stylesCss, outDir, variantName }) {
  const html = buildScreenshotHtml({
    shot,
    phoneHtml: phones[shot.screenId],
    stylesCss,
    tilted: false,
  });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluateHandle('document.fonts.ready');

  const rawBuf = await page.screenshot({ type: 'png' });
  const outPath = path.join(outDir, shot.file);
  await sharp(rawBuf)
    .resize(1080, 1920, { fit: 'cover' })
    .flatten({ background: shot.flattenBg })
    .png({ compressionLevel: 9 })
    .toFile(outPath);
  console.log(`Wrote play-store/variants/${variantName}/${shot.file}`);
}

async function renderMidPanoramaVariant({ browser, phones, stylesCss }) {
  const variantName = 'panorama-mid';
  const outDir = path.join(VARIANTS_DIR, variantName);
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Shot 1 stays a self-contained upright frame, matching Shot 5
  const shotPage = await browser.newPage();
  await shotPage.setViewport({ width: 540, height: 960, deviceScaleFactor: 2 });
  await renderStandaloneShot({
    page: shotPage,
    shot: SHOTS[0],
    phones,
    stylesCss,
    outDir,
    variantName,
  });

  // 2. Shots 2-4 as a single 1620x960 (@2x = 3240x1920) connected canvas and slice cleanly
  const panoPage = await browser.newPage();
  await panoPage.setViewport({ width: 1620, height: 960, deviceScaleFactor: 2 });
  const panoHtml = buildMidPanoramaStripHtml({ phones, stylesCss });
  await panoPage.setContent(panoHtml, { waitUntil: 'load' });
  await panoPage.evaluateHandle('document.fonts.ready');

  const stripBuf = await panoPage.screenshot({ type: 'png' });
  await panoPage.close();

  for (let i = 1; i <= 3; i++) {
    const shot = SHOTS[i];
    const outPath = path.join(outDir, shot.file);
    await sharp(stripBuf)
      .extract({ left: (i - 1) * 1080, top: 0, width: 1080, height: 1920 })
      .flatten({ background: shot.flattenBg })
      .png({ compressionLevel: 9 })
      .toFile(outPath);
    console.log(`Wrote play-store/variants/${variantName}/${shot.file}`);
  }

  // 3. Shot 5 stays a self-contained upright frame
  await renderStandaloneShot({
    page: shotPage,
    shot: SHOTS[4],
    phones,
    stylesCss,
    outDir,
    variantName,
  });
  await shotPage.close();

  // 4. Matching upright Feature Graphic (1024x500 opaque 24-bit PNG)
  const fgPage = await browser.newPage();
  await fgPage.setViewport({ width: 1024, height: 500, deviceScaleFactor: 2 });
  const fgHtml = buildFeatureGraphicHtml({ stylesCss, tilted: false });
  await fgPage.setContent(fgHtml, { waitUntil: 'load' });
  await fgPage.evaluateHandle('document.fonts.ready');

  const fgRaw = await fgPage.screenshot({ type: 'png' });
  const fgOutPath = path.join(outDir, 'feature-graphic-1024x500.png');
  await sharp(fgRaw)
    .resize(1024, 500, { kernel: 'lanczos3' })
    .flatten({ background: { r: 10, g: 35, b: 68 } })
    .png({ compressionLevel: 9 })
    .toFile(fgOutPath);
  console.log(`Wrote play-store/variants/${variantName}/feature-graphic-1024x500.png`);
  await fgPage.close();
}

function publishMidPanoramaFolder() {
  const srcDir = path.join(VARIANTS_DIR, 'panorama-mid');
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Mid panorama variant not found: ${srcDir}. Generate variants first.`);
  }

  const destScreenshots = path.join(PLAY_STORE_MID_DIR, 'screenshots');
  fs.mkdirSync(destScreenshots, { recursive: true });

  const iconSrc = path.join(PLAY_STORE_DIR, 'play-icon-512.png');
  if (fs.existsSync(iconSrc)) {
    fs.copyFileSync(iconSrc, path.join(PLAY_STORE_MID_DIR, 'play-icon-512.png'));
    console.log('Wrote play-store-mid/play-icon-512.png');
  }

  fs.copyFileSync(
    path.join(srcDir, 'feature-graphic-1024x500.png'),
    path.join(PLAY_STORE_MID_DIR, 'feature-graphic-1024x500.png'),
  );
  console.log('Wrote play-store-mid/feature-graphic-1024x500.png');

  for (const existing of fs.readdirSync(destScreenshots)) {
    if (existing.endsWith('.png')) {
      fs.unlinkSync(path.join(destScreenshots, existing));
    }
  }
  for (const shot of SHOTS) {
    fs.copyFileSync(path.join(srcDir, shot.file), path.join(destScreenshots, shot.file));
    console.log(`Wrote play-store-mid/screenshots/${shot.file}`);
  }
}

async function createComparisonSheet() {
  const thumbW = 240;
  const thumbH = 427;
  const gap = 16;
  const padX = 48;
  const fgW = 512;
  const fgH = 250;

  const stripW = SHOTS.length * thumbW + (SHOTS.length - 1) * gap;
  const canvasW = padX * 2 + stripW;
  const sectionH = 74 + fgH + 28 + thumbH + 36;

  const variants = [
    {
      key: 'upright',
      label: 'SET A · UPRIGHT (SELF-CONTAINED)',
      note: 'Standalone upright frames · Editorial Paper Navy, Sand, and Slate',
    },
    {
      key: 'tilted',
      label: 'SET B · TILTED',
      note: 'Subtle alternating tilt across the strip · Angled Today card on Feature Graphic',
    },
    {
      key: 'panorama',
      label: 'SET C · UPRIGHT PANORAMA (SHOTS 1 TO 3 CONNECTED)',
      note: 'Upright phones · Continuous background curve, ribbon, and bridge cards across shots 1 to 3',
    },
    {
      key: 'panorama-mid',
      label: 'SET D · MID PANORAMA (SHOTS 2 TO 4 CONNECTED)',
      note: 'Shot 1 and Shot 5 standalone · Continuous background curve, ribbon, and bridge cards across shots 2 to 4',
    },
  ];

  const canvasH = 72 + sectionH * variants.length + 24;
  const composites = [];

  const titleSvg = Buffer.from(
    `<svg width="${canvasW}" height="72" xmlns="http://www.w3.org/2000/svg">
      <text x="${padX}" y="48" fill="#17181C" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="26" font-weight="700">
        Enzuna Play Store Variants · Upright vs. Tilted vs. Panorama vs. Mid Panorama
      </text>
    </svg>`,
  );
  composites.push({ input: titleSvg, top: 0, left: 0 });

  for (let vi = 0; vi < variants.length; vi++) {
    const { key, label, note } = variants[vi];
    const baseY = 72 + vi * sectionH;
    const dir = path.join(VARIANTS_DIR, key);

    const headerSvg = Buffer.from(
      `<svg width="${canvasW}" height="60" xmlns="http://www.w3.org/2000/svg">
        <line x1="${padX}" y1="12" x2="${canvasW - padX}" y2="12" stroke="#D7D1C6" stroke-width="1"/>
        <text x="${padX}" y="46" fill="#16325B" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="700" letter-spacing="1.2">
          ${label}
        </text>
      </svg>`,
    );
    composites.push({ input: headerSvg, top: baseY, left: 0 });

    const fgBuf = await sharp(path.join(dir, 'feature-graphic-1024x500.png'))
      .resize(fgW, fgH)
      .png()
      .toBuffer();
    composites.push({ input: fgBuf, top: baseY + 68, left: padX });

    const fgNoteSvg = Buffer.from(
      `<svg width="680" height="250" xmlns="http://www.w3.org/2000/svg">
        <text x="24" y="108" fill="#17181C" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18" font-weight="600">
          Feature Graphic (1024 × 500 px)
        </text>
        <text x="24" y="138" fill="#6E6A63" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14">
          ${note}
        </text>
        <text x="24" y="168" fill="#6E6A63" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14">
          5 Portrait Screenshots below (1080 × 1920 px · 9:16 · Opaque 24-bit PNG)
        </text>
      </svg>`,
    );
    composites.push({ input: fgNoteSvg, top: baseY + 68, left: padX + fgW });

    for (let si = 0; si < SHOTS.length; si++) {
      const shotBuf = await sharp(path.join(dir, SHOTS[si].file))
        .resize(thumbW, thumbH)
        .png()
        .toBuffer();
      composites.push({
        input: shotBuf,
        top: baseY + 68 + fgH + 28,
        left: padX + si * (thumbW + gap),
      });
    }
  }

  const comparePath = path.join(VARIANTS_DIR, 'compare-all-variants.png');
  await sharp({
    create: {
      width: canvasW,
      height: canvasH,
      channels: 3,
      background: { r: 245, g: 242, b: 235 },
    },
  })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(comparePath);

  console.log('Wrote play-store/variants/compare-all-variants.png');

  // Also write a close-up preview of Set C Shots 1-3 as Google Play displays them (12px gap)
  const closeW = 360;
  const closeH = 640;
  const playGap = 14;
  const closePad = 36;
  const closeCanvasW = closePad * 2 + closeW * 3 + playGap * 2;
  const closeCanvasH = closePad * 2 + closeH + 46;
  const closeComposites = [
    {
      input: Buffer.from(
        `<svg width="${closeCanvasW}" height="46" xmlns="http://www.w3.org/2000/svg">
          <text x="${closePad}" y="32" fill="#16325B" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="700" letter-spacing="1.1">
            SET C · PLAY SEARCH PREVIEW (SHOTS 1 TO 3 WITH PLAY STORE GAP)
          </text>
        </svg>`,
      ),
      top: closePad - 10,
      left: 0,
    },
  ];
  for (let i = 0; i < 3; i++) {
    const buf = await sharp(path.join(VARIANTS_DIR, 'panorama', SHOTS[i].file))
      .resize(closeW, closeH)
      .png()
      .toBuffer();
    closeComposites.push({
      input: buf,
      top: closePad + 46,
      left: closePad + i * (closeW + playGap),
    });
  }
  await sharp({
    create: {
      width: closeCanvasW,
      height: closeCanvasH,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite(closeComposites)
    .png({ compressionLevel: 9 })
    .toFile(path.join(VARIANTS_DIR, 'panorama-strip-preview.png'));

  console.log('Wrote play-store/variants/panorama-strip-preview.png');

  // Close-up preview of Set D Shots 2-4 as Google Play displays them (12px gap)
  const midCloseComposites = [
    {
      input: Buffer.from(
        `<svg width="${closeCanvasW}" height="46" xmlns="http://www.w3.org/2000/svg">
          <text x="${closePad}" y="32" fill="#16325B" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="16" font-weight="700" letter-spacing="1.1">
            SET D · PLAY LISTING PREVIEW (SHOTS 2 TO 4 WITH PLAY STORE GAP)
          </text>
        </svg>`,
      ),
      top: closePad - 10,
      left: 0,
    },
  ];
  for (let i = 1; i <= 3; i++) {
    const buf = await sharp(path.join(VARIANTS_DIR, 'panorama-mid', SHOTS[i].file))
      .resize(closeW, closeH)
      .png()
      .toBuffer();
    midCloseComposites.push({
      input: buf,
      top: closePad + 46,
      left: closePad + (i - 1) * (closeW + playGap),
    });
  }
  await sharp({
    create: {
      width: closeCanvasW,
      height: closeCanvasH,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite(midCloseComposites)
    .png({ compressionLevel: 9 })
    .toFile(path.join(VARIANTS_DIR, 'panorama-mid-strip-preview.png'));

  console.log('Wrote play-store/variants/panorama-mid-strip-preview.png');
}

function applyVariant(variantName) {
  if (
    variantName !== 'upright' &&
    variantName !== 'tilted' &&
    variantName !== 'panorama' &&
    variantName !== 'panorama-mid'
  ) {
    throw new Error(
      `Invalid variant "${variantName}". Use --apply upright, --apply tilted, --apply panorama, or --apply panorama-mid.`,
    );
  }
  const srcDir = path.join(VARIANTS_DIR, variantName);
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Variant directory not found: ${srcDir}. Generate variants first.`);
  }

  const destScreenshots = path.join(PLAY_STORE_DIR, 'screenshots');
  fs.mkdirSync(destScreenshots, { recursive: true });

  fs.copyFileSync(
    path.join(srcDir, 'feature-graphic-1024x500.png'),
    path.join(PLAY_STORE_DIR, 'feature-graphic-1024x500.png'),
  );
  console.log(`Applied ${variantName}/feature-graphic-1024x500.png → play-store/feature-graphic-1024x500.png`);

  for (const existing of fs.readdirSync(destScreenshots)) {
    if (existing.endsWith('.png')) {
      fs.unlinkSync(path.join(destScreenshots, existing));
    }
  }
  for (const shot of SHOTS) {
    fs.copyFileSync(path.join(srcDir, shot.file), path.join(destScreenshots, shot.file));
    console.log(`Applied ${variantName}/${shot.file} → play-store/screenshots/${shot.file}`);
  }
}

async function main() {
  const applyIdx = process.argv.indexOf('--apply');
  if (applyIdx !== -1) {
    const choice = process.argv[applyIdx + 1];
    applyVariant(choice);
    return;
  }

  fs.mkdirSync(VARIANTS_DIR, { recursive: true });
  const stylesCss = fs.readFileSync(STYLES_CSS, 'utf8');

  const browser = await puppeteer.launch({ headless: true, protocolTimeout: 180_000 });
  try {
    const phones = await extractPhones(browser);
    await renderVariant({ browser, variantName: 'upright', tilted: false, phones, stylesCss });
    await renderVariant({ browser, variantName: 'tilted', tilted: true, phones, stylesCss });
    await renderPanoramaVariant({ browser, phones, stylesCss });
    await renderMidPanoramaVariant({ browser, phones, stylesCss });
  } finally {
    await browser.close();
  }

  await createComparisonSheet();
  publishMidPanoramaFolder();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
