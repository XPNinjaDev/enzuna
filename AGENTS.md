# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

This repo currently depends on Expo SDK 54 (`expo` ~54.0.36). For APIs in this tree, use https://docs.expo.dev/versions/v54.0.0/.

## Cloud agent

- Install dependencies with `npm ci` from the repository root.
- Run the app in the browser with `npx expo start --web --localhost`. `metro.config.js` treats `.wasm` as an asset and sends the SharedArrayBuffer headers `expo-sqlite` needs on web.
- Unit tests are `node:test` files with extensionless TypeScript imports. Run them with `npx tsx --test lib/**/*.test.ts lib/**/**/*.test.ts`.
- `npx tsc --noEmit` currently fails in the unused scaffold files `components/Themed.tsx` and `components/useColorScheme.ts`, and in `components/ExternalLink.tsx`.

# Copywriting: No em dashes

Never use em dashes (`—`) anywhere in user-facing copy, notifications, or marketing text. Use periods, commas, colons, parentheses, or a middle dot (`·`) for metadata separators. See `.cursor/rules/no-em-dashes.mdc`.

# Supabase Data API grants

On 30 Oct 2026, new tables created in the `public` schema no longer receive automatic Data API grants. Existing tables are unaffected and keep their current grants. The new default also applies when a migration recreates the schema: new projects, preview branches, and local `supabase db reset`.

Every migration that creates a table in `public` must also include, in that same migration:

```sql
grant select on public.<table> to anon; -- only if anon should read it, consistent with RLS
grant select, insert, update, delete on public.<table> to authenticated;
grant select, insert, update, delete on public.<table> to service_role;
```

Keep RLS policies as they are. Grants decide whether a role can reach the table. RLS still decides which rows that role can see. Do not edit existing migrations or live tables only to backfill these grants.

See `.cursor/rules/supabase-grants.mdc`.
