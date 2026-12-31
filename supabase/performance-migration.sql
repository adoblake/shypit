-- Administrator: apply to an existing Shypit project (Supabase SQL editor).
-- Safe to re-run. Fresh projects get the indexes from the main SQL files.
begin;
-- Indexes for foreign keys flagged by the Supabase performance advisor. They
-- keep membership checks, marketplace lookups and deletes fast as data grows.
create index if not exists memberships_workspace_role_index on public.memberships(workspace_id,role);
create index if not exists session_permits_user_index on shypit_private.session_permits(user_id);
create index if not exists preview_invitations_workspace_role_index on shypit_private.preview_invitations(workspace_id,role);
create index if not exists banking_audit_workspace_index on shypit_private.banking_audit(workspace_id);
create index if not exists banking_audit_actor_index on shypit_private.banking_audit(actor);
create index if not exists market_events_listing_index on shypit_private.market_events(listing_id);
create index if not exists market_events_workspace_index on shypit_private.market_events(workspace_id);
create index if not exists market_events_actor_index on shypit_private.market_events(actor);
create index if not exists market_listings_carrier_index on shypit_private.market_listings(carrier_id);
create index if not exists market_offers_carrier_index on shypit_private.market_offers(carrier_id);
-- rls_auto_enable() is Supabase's event-trigger helper that turns on row-level
-- security for new tables. It only needs to run as a trigger, so remove the
-- public API access the security advisor flagged. The trigger keeps working.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
commit;
