// Applies the upgrade migrations to a fully provisioned database and checks
// their effect. Runs locally in PGlite; never connects to a real project.
import { PGlite } from "@electric-sql/pglite";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  `create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid(),auth.jwt() to authenticated,anon;`,
);
await db.exec(
  execFileSync(
    process.execPath,
    [
      "scripts/provision-founders.mjs",
      "owner@example.test",
      "carrier@example.test",
      "--fresh",
    ],
    { encoding: "utf8" },
  ),
);
// Stand-in for Supabase's event-trigger helper, callable by API roles as on a real project.
await db.exec(
  `create function public.rls_auto_enable() returns void language sql security definer as $$select$$;grant execute on function public.rls_auto_enable() to anon,authenticated;`,
);
// Recreate an existing project as it is before these migrations: the strict
// non-empty constraint and no foreign-key indexes.
await db.exec(`
alter table public.workspaces drop constraint valid_workspace_data;
alter table public.workspaces add constraint valid_workspace_data check (
  jsonb_typeof(data) = 'object' and data ?& array['shipments','loads','jobs'] and
  jsonb_typeof(data->'shipments') = 'array' and jsonb_array_length(data->'shipments') > 0 and
  jsonb_typeof(data->'loads') = 'array' and jsonb_array_length(data->'loads') > 0 and
  jsonb_typeof(data->'jobs') = 'array' and (not (data ? 'packages') or jsonb_typeof(data->'packages') = 'array'));
drop index public.memberships_workspace_role_index, shypit_private.session_permits_user_index,
  shypit_private.preview_invitations_workspace_role_index, shypit_private.banking_audit_workspace_index,
  shypit_private.banking_audit_actor_index, shypit_private.market_events_listing_index,
  shypit_private.market_events_workspace_index, shypit_private.market_events_actor_index,
  shypit_private.market_listings_carrier_index, shypit_private.market_offers_carrier_index;
`);
await assert.rejects(
  db.exec(
    `insert into public.workspaces(kind,data) values('business','{"shipments":[],"loads":[],"jobs":[]}')`,
  ),
  "old projects reject empty workspaces",
);
for (const file of [
  "supabase/empty-workspace-migration.sql",
  "supabase/performance-migration.sql",
]) {
  const sql = await readFile(file, "utf8");
  await db.exec(sql);
  await db.exec(sql); // re-running must be safe
}
const constraint = (
  await db.query(
    "select pg_get_constraintdef(oid) def from pg_constraint where conname='valid_workspace_data'",
  )
).rows[0].def;
assert.ok(
  !constraint.includes("jsonb_array_length"),
  "workspaces may be empty",
);
await db.exec(
  `insert into public.workspaces(kind,data) values('business','{"shipments":[],"loads":[],"jobs":[],"packages":[]}')`,
);
await assert.rejects(
  db.exec(
    `insert into public.workspaces(kind,data) values('business','{"shipments":[],"loads":[]}')`,
  ),
  "jobs is still required",
);
const indexes = (
  await db.query(
    "select indexname from pg_indexes where schemaname in ('public','shypit_private')",
  )
).rows.map((r) => r.indexname);
for (const name of [
  "memberships_workspace_role_index",
  "session_permits_user_index",
  "preview_invitations_workspace_role_index",
  "banking_audit_workspace_index",
  "banking_audit_actor_index",
  "market_events_listing_index",
  "market_events_workspace_index",
  "market_events_actor_index",
  "market_listings_carrier_index",
  "market_offers_carrier_index",
])
  assert.ok(indexes.includes(name), name);
for (const role of ["anon", "authenticated"]) {
  const allowed = (
    await db.query(
      "select has_function_privilege($1,'public.rls_auto_enable()','execute') ok",
      [role],
    )
  ).rows[0].ok;
  assert.equal(allowed, false, role + " cannot call rls_auto_enable");
}
console.log(
  "PASS migrations: empty workspaces allowed, foreign-key indexes present, rls_auto_enable closed to API roles, re-runnable",
);
