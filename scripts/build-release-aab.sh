#!/usr/bin/env bash
# Build a signed Enzuna Android App Bundle via EAS production and save it for Play upload.
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EAS_PROFILE="${EAS_PROFILE:-production}"
SKIP_VERSION_BUMP="${SKIP_VERSION_BUMP:-0}"

cd "$PROJECT_DIR"

if ! npx eas-cli whoami >/dev/null 2>&1; then
  echo "Error: Not logged in to EAS. Run: npx eas-cli login" >&2
  exit 1
fi

if [[ "$SKIP_VERSION_BUMP" != "1" ]]; then
  echo "==> Bumping app version..."
  RELEASE_VERSION="${RELEASE_VERSION:-}" node <<'NODE'
const fs = require('fs');
const path = require('path');

const projectDir = process.cwd();
const appJsonPath = path.join(projectDir, 'app.json');
const packageJsonPath = path.join(projectDir, 'package.json');
const packageLockPath = path.join(projectDir, 'package-lock.json');
const settingsPath = path.join(projectDir, 'app/(tabs)/settings.tsx');

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const requested = (process.env.RELEASE_VERSION || '').trim();
let newVersion = requested;

if (newVersion) {
  if (!/^\d+\.\d+(?:\.\d+)?$/.test(newVersion)) {
    throw new Error(`Unsupported RELEASE_VERSION: ${newVersion}`);
  }
} else {
  const parts = appJson.expo.version.split('.').map(Number);
  if (parts.some((part) => !Number.isInteger(part))) {
    throw new Error(`Unsupported app version: ${appJson.expo.version}`);
  }
  newVersion =
    parts.length === 2
      ? `${parts[0]}.${parts[1] + 1}`
      : `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

appJson.expo.version = newVersion;
fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);

const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
packageJson.version = newVersion;
fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);

if (fs.existsSync(packageLockPath)) {
  const packageLock = JSON.parse(fs.readFileSync(packageLockPath, 'utf8'));
  packageLock.version = newVersion;
  if (packageLock.packages && packageLock.packages['']) {
    packageLock.packages[''].version = newVersion;
  }
  fs.writeFileSync(packageLockPath, `${JSON.stringify(packageLock, null, 2)}\n`);
}

let settings = fs.readFileSync(settingsPath, 'utf8');
settings = settings.replace(
  /Constants\.expoConfig\?\.version \?\? '\d+\.\d+(?:\.\d+)?'/,
  `Constants.expoConfig?.version ?? '${newVersion}'`,
);
settings = settings.replace(
  /Enzuna · v\d+\.\d+(?:\.\d+)?/,
  `Enzuna · v${newVersion}`,
);
fs.writeFileSync(settingsPath, settings);

console.log(`Version: ${newVersion} (versionCode stays ${appJson.expo.android.versionCode} until the production build auto-increments it)`);
NODE
else
  echo "==> Skipping version bump (SKIP_VERSION_BUMP=1)."
fi

NEW_VERSION="$(node -p "JSON.parse(require('fs').readFileSync('app.json','utf8')).expo.version")"

BUILD_MESSAGE="${BUILD_MESSAGE:-Enzuna v${NEW_VERSION} production AAB}"
echo "==> Starting EAS build (profile: ${EAS_PROFILE})..."
echo "    This usually takes 10–20 minutes."
echo "    Production autoIncrement updates android.versionCode."

BUILD_OUTPUT="$(mktemp)"
BUILD_JSON_FILE="$(mktemp)"
trap 'rm -f "$BUILD_OUTPUT" "$BUILD_JSON_FILE"' EXIT

npx eas-cli build \
  --platform android \
  --profile "$EAS_PROFILE" \
  --message "$BUILD_MESSAGE" \
  --non-interactive \
  --wait 2>&1 | tee "$BUILD_OUTPUT"

BUILD_ID="$(grep -Eo 'builds/[0-9a-f-]{36}' "$BUILD_OUTPUT" | tail -1 | cut -d/ -f2)"
if [[ -z "$BUILD_ID" ]]; then
  echo "Error: Could not determine build ID from EAS output." >&2
  exit 1
fi

npx eas-cli build:view "$BUILD_ID" --json >"$BUILD_JSON_FILE"

BUILD_STATUS="$(node -e "
  const build = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));
  console.log(build.status ?? '');
" "$BUILD_JSON_FILE")"

if [[ "$BUILD_STATUS" != "FINISHED" ]]; then
  echo "Error: Build did not finish successfully (status: ${BUILD_STATUS:-unknown})." >&2
  echo "See: https://expo.dev/accounts/nijatm/projects/enzuna/builds/${BUILD_ID}" >&2
  exit 1
fi

AAB_URL="$(node -e "
  const build = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));
  const url = build.artifacts?.buildUrl || build.artifacts?.applicationArchiveUrl;
  if (!url) {
    console.error('No AAB artifact URL in build output');
    process.exit(1);
  }
  console.log(url);
" "$BUILD_JSON_FILE")"

BUILT_VERSION="$(node -e "
  const build = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));
  console.log(build.appVersion ?? '');
" "$BUILD_JSON_FILE")"

NEW_VERSION_CODE="$(node -e "
  const build = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8'));
  console.log(build.appBuildVersion ?? '');
" "$BUILD_JSON_FILE")"

if [[ -z "$NEW_VERSION_CODE" ]]; then
  echo "Error: Could not read versionCode from the finished EAS build." >&2
  exit 1
fi

if [[ -n "$BUILT_VERSION" && "$BUILT_VERSION" != "$NEW_VERSION" ]]; then
  echo "Error: EAS build version ${BUILT_VERSION} does not match app.json ${NEW_VERSION}." >&2
  exit 1
fi

node -e "
  const fs = require('fs');
  const appJson = JSON.parse(fs.readFileSync('app.json', 'utf8'));
  appJson.expo.android.versionCode = Number(process.argv[1]);
  fs.writeFileSync('app.json', JSON.stringify(appJson, null, 2) + '\n');
" "$NEW_VERSION_CODE"

AAB_OUTPUT="$PROJECT_DIR/marketing/downloads/enzuna-${NEW_VERSION}-vc${NEW_VERSION_CODE}-production.aab"
BUILD_PAGE="https://expo.dev/accounts/nijatm/projects/enzuna/builds/${BUILD_ID}"

mkdir -p "$(dirname "$AAB_OUTPUT")"
echo "==> Downloading AAB..."
curl -fsSL "$AAB_URL" -o "$AAB_OUTPUT"

AAB_SIZE="$(du -h "$AAB_OUTPUT" | cut -f1)"

cat <<EOF

Done.

  Version:     ${NEW_VERSION} (versionCode ${NEW_VERSION_CODE})
  AAB:         ${AAB_OUTPUT} (${AAB_SIZE})
  Build page:  ${BUILD_PAGE}
  Artifact:    ${AAB_URL}

Upload ${AAB_OUTPUT} to Google Play Console. Do not upload an APK for Play.
EOF
