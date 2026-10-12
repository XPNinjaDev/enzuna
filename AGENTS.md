# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

This repo currently depends on Expo SDK 54 (`expo` ~54.0.36). For APIs in this tree, use https://docs.expo.dev/versions/v54.0.0/.

## Cloud agent

- Install dependencies with `npm ci` from the repository root.
- Run the app in the browser with `npx expo start --web --localhost`. `metro.config.js` treats `.wasm` as an asset and sends the SharedArrayBuffer headers `expo-sqlite` needs on web.
- Unit tests are `node:test` files with extensionless TypeScript imports. Run them with `npx tsx --test lib/**/*.test.ts lib/**/**/*.test.ts`.
- `npx tsc --noEmit` currently fails in the unused scaffold files `components/Themed.tsx` and `components/useColorScheme.ts`.
