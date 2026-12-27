-- ============================================================================
-- SocialVerse — Minimal Authenticated-Role SQL Grants (RLS-Safe)
-- File: database/grants.sql
--
-- Purpose:
--   Grants ONLY the `authenticated` PostgreSQL role the table privileges
--   needed for logged-in SocialVerse users. Does NOT grant anonymous (`anon`)
--   access to `profiles`, `posts`, `messages`, or any private table.
--
-- Security:
--   • Row Level Security (RLS) stays ENABLED on all 13 tables.
--   • Every query still requires a valid Supabase Auth JWT (`auth.uid()`).
--   • Private profiles, consent-gated messages, blocks, reports, saved posts,
--     and notifications remain strictly enforced by RLS policies.
--
-- Execute in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- ============================================================================

grant usage on schema public to authenticated;

-- Explicitly ensure anonymous role has NO write or private-table privileges
revoke all on public.profiles, public.messages, public.conversations, public.saved_posts,
  public.notifications, public.blocks, public.reports from anon;

-- Minimal privileges for authenticated users (strictly filtered by RLS policies)
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.posts to authenticated;
grant select, insert, delete on table public.likes to authenticated;
grant select, insert, update, delete on table public.comments to authenticated;
grant select, insert, update, delete on table public.followers to authenticated;
grant select, insert, update, delete on table public.conversations to authenticated;
grant select, insert, update, delete on table public.messages to authenticated;
grant select, insert, delete on table public.stories to authenticated;
grant select, insert on table public.story_views to authenticated;
grant select, insert, delete on table public.saved_posts to authenticated;
grant select, insert, update, delete on table public.notifications to authenticated;
grant select, insert, delete on table public.blocks to authenticated;
grant select, insert on table public.reports to authenticated;
