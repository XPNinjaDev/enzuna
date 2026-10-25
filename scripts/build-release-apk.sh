#!/usr/bin/env bash
# Build a signed Enzuna Android APK via EAS and save it for distribution.
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APK_OUTPUT="$PROJECT_DIR/marketing/downloads/enzuna.apk"
EAS_PROFILE="${EAS_PROFILE:-preview}"

cd "$PROJECT_DIR"

if ! npx eas-cli whoami >/dev/null 2>&1; then
  echo "Error: Not logged in to EAS. Run: npx eas-cli login" >&2
  exit 1
fi

echo "==> Bumping app version..."
node <<'NODE'
const fs = require('fs');
const path = require('path');

const projectDir = process.cwd();
const appJsonPath = path.join(projectDir, 'app.json');
const packageJsonPath = path.join(projectDir, 'package.json');
const settingsPath = path.join(projectDir, 'app/(tabs)/settings.tsx');

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const parts = appJson.expo.version.split('.').map(Number);
if (parts.some((part) => !Number.isInteger(part))) {
  throw new Error(`Unsupported app version: ${appJson.expo.version}`);
}
const newVersion =
  parts.length === 2
    ? `${parts[0]}.${parts[1] + 1}`
    : `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
const newVersionCode = appJson.expo.android.versionCode + 1;

appJson.expo.version = newVersion;
appJson.expo.android.versionCode = newVersionCode;
fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);

const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
packageJson.version = newVersion;
fs.writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);

let settings = fs.readFileSync(settingsPath, 'utf8');
settings = settings.replace(
  /Enzuna · v\d+\.\d+(?:\.\d+)?/,
  `Enzuna · v${newVersion}`,
);
fs.writeFileSync(settingsPath, settings);

console.log(`Version: ${newVersion} (versionCode ${newVersionCode})`);
NODE

NEW_VERSION="$(node -p "JSON.parse(require('fs').readFileSync('app.json','utf8')).expo.version")"
NEW_VERSION_CODE="$(node -p "JSON.parse(require('fs').readFileSync('app.json','utf8')).expo.android.versionCode")"

BUILD_MESSAGE="${BUILD_MESSAGE:-Enzuna v${NEW_VERSION} release build}"
echo "==> Starting EAS build (profile: ${EAS_PROFILE})..."
echo "    This usually takes 10–20 minutes."

BUILD_OUTPUT="$(mktemp)"
trap 'rm -f "$BUILD_OUTPUT"' EXIT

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

BUILD_JSON="$(npx eas-cli build:view "$BUILD_ID" --json --non-interactive)"

BUILD_STATUS="$(node -e "
  const build = JSON.parse(process.argv[1]);
  console.log(build.status ?? '');
" "$BUILD_JSON")"

if [[ "$BUILD_STATUS" != "FINISHED" ]]; then
  echo "Error: Build did not finish successfully (status: ${BUILD_STATUS:-unknown})." >&2
  echo "See: https://expo.dev/accounts/nijatm/projects/enzuna/builds/${BUILD_ID}" >&2
  exit 1
fi

APK_URL="$(node -e "
  const build = JSON.parse(process.argv[1]);
  const url = build.artifacts?.buildUrl || build.artifacts?.applicationArchiveUrl;
  if (!url) {
    console.error('No APK artifact URL in build output');
    process.exit(1);
  }
  console.log(url);
" "$BUILD_JSON")"

BUILD_PAGE="https://expo.dev/accounts/nijatm/projects/enzuna/builds/${BUILD_ID}"

mkdir -p "$(dirname "$APK_OUTPUT")"
echo "==> Downloading APK..."
curl -fsSL "$APK_URL" -o "$APK_OUTPUT"

APK_SIZE="$(du -h "$APK_OUTPUT" | cut -f1)"

cat <<EOF

Done.

  Version:     ${NEW_VERSION} (versionCode ${NEW_VERSION_CODE})
  APK:         ${APK_OUTPUT} (${APK_SIZE})
  Build page:  ${BUILD_PAGE}
  Artifact:    ${APK_URL}

Upload ${APK_OUTPUT} to your Cloudflare bucket when ready.
EOF
