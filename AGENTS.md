# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v56.0.0/ before writing any code.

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
