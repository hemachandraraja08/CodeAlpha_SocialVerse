-- ============================================================================
-- SocialVerse — Complete Supabase PostgreSQL Database Schema
-- File: database/schema.sql
--
-- Features:
--   • Supabase Auth integration (auto-profile trigger on auth.users signup)
--   • Private-by-default profiles (is_private = true)
--   • Follow requests for private profiles
--   • Posts, Likes, Comments, Saved Posts (Bookmarks)
--   • Stories & Story Views (24-hour expiration support)
--   • Consent-based Private Messaging (conversations + messages)
--   • Notifications, User Blocks & Reports
--   • Primary keys, Foreign keys, Constraints, Timestamps & Performance Indexes
--   • Strict Row Level Security (RLS) policies on all tables
--   • Supabase Storage bucket & RLS policies (`socialverse-media`)
--
-- Execute this script in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 Profiles (linked 1:1 with Supabase Auth `auth.users`)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  handle text not null unique check (handle ~ '^[a-z0-9._]{3,32}$'),
  avatar_url text,
  cover_url text,
  bio text not null default '' check (char_length(bio) <= 240),
  location text not null default '' check (char_length(location) <= 60),
  website text not null default '' check (char_length(website) <= 100),
  verified boolean not null default false,
  is_private boolean not null default true, -- Privacy-first default
  interests text[] not null default array['Technology', 'Travel', 'Food'],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.2 Posts
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category text not null default 'Lifestyle'
    check (category in ('Technology', 'Travel', 'Food', 'Nature', 'Sports', 'Lifestyle')),
  image_url text not null check (char_length(trim(image_url)) > 0),
  caption text not null default '' check (char_length(caption) <= 600),
  hashtags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.3 Likes
create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- 1.4 Comments
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1.5 Followers (supports pending requests for private profiles)
create table if not exists public.followers (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint chk_no_self_follow check (follower_id <> following_id)
);

-- 1.6 Conversations (consent-based message requests between 2 users)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  participant_a uuid not null references public.profiles(id) on delete cascade,
  participant_b uuid not null references public.profiles(id) on delete cascade,
  initiator_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_distinct_participants check (participant_a <> participant_b),
  constraint chk_ordered_participants check (participant_a < participant_b),
  constraint chk_initiator_is_participant check (initiator_id in (participant_a, participant_b)),
  constraint uq_conversation_pair unique (participant_a, participant_b)
);

-- 1.7 Messages (strictly private to conversation participants)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  text text not null default '' check (char_length(text) <= 1000),
  image_url text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chk_message_not_empty check (char_length(trim(text)) > 0 or image_url is not null)
);

-- 1.8 Stories (24-hour expiring photo stories)
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null check (char_length(trim(image_url)) > 0),
  caption text not null default '' check (char_length(caption) <= 200),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

-- 1.9 Story Views (tracks which authenticated user has seen a story)
create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

-- 1.10 Saved Posts (Bookmarks)
create table if not exists public.saved_posts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- 1.11 Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null
    check (type in ('like', 'comment', 'follow', 'follow_request', 'message_request', 'message')),
  post_id uuid references public.posts(id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 240),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 1.12 Blocks
create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint chk_no_self_block check (blocker_id <> blocked_id)
);

-- 1.13 Reports (user moderation queue)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null
    check (reason in ('spam', 'harassment', 'impersonation', 'inappropriate', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  constraint chk_no_self_report check (reporter_id <> target_user_id)
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_profiles_handle on public.profiles (handle);
create index if not exists idx_profiles_name_lower on public.profiles (lower(name));

create index if not exists idx_posts_author_created on public.posts (author_id, created_at desc);
create index if not exists idx_posts_category_created on public.posts (category, created_at desc);
create index if not exists idx_posts_created_desc on public.posts (created_at desc);
create index if not exists idx_posts_hashtags_gin on public.posts using gin (hashtags);

create index if not exists idx_likes_user on public.likes (user_id);
create index if not exists idx_comments_post_created on public.comments (post_id, created_at asc);
create index if not exists idx_comments_user on public.comments (user_id);

create index if not exists idx_followers_following_status on public.followers (following_id, status);
create index if not exists idx_followers_follower_status on public.followers (follower_id, status);

create index if not exists idx_conversations_a on public.conversations (participant_a, updated_at desc);
create index if not exists idx_conversations_b on public.conversations (participant_b, updated_at desc);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at asc);
create index if not exists idx_messages_sender on public.messages (sender_id);

create index if not exists idx_stories_user_expires on public.stories (user_id, expires_at desc);
create index if not exists idx_saved_posts_user_created on public.saved_posts (user_id, created_at desc);
create index if not exists idx_notifications_recipient_created on public.notifications (recipient_id, is_read, created_at desc);
create index if not exists idx_blocks_blocked on public.blocks (blocked_id);
create index if not exists idx_reports_status_created on public.reports (status, created_at desc);

-- ============================================================================
-- 3. HELPER FUNCTIONS & TRIGGERS
-- ============================================================================

-- 3.1 Automatic updated_at timestamp trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at before update on public.posts
  for each row execute function public.set_updated_at();

drop trigger if exists trg_comments_updated_at on public.comments;
create trigger trg_comments_updated_at before update on public.comments
  for each row execute function public.set_updated_at();

drop trigger if exists trg_followers_updated_at on public.followers;
create trigger trg_followers_updated_at before update on public.followers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at before update on public.conversations
  for each row execute function public.set_updated_at();

-- 3.2 Bump conversation.updated_at when a new message arrives
create or replace function public.bump_conversation_timestamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
    set updated_at = now()
    where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_messages_bump_conv on public.messages;
create trigger trg_messages_bump_conv after insert on public.messages
  for each row execute function public.bump_conversation_timestamp();

-- 3.3 Security helper: check if a block exists in either direction
create or replace function public.is_blocked_between(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = user_a and b.blocked_id = user_b)
       or (b.blocker_id = user_b and b.blocked_id = user_a)
  );
$$;

-- 3.4 Security helper: check if viewer can view target's private content
create or replace function public.can_view_user_content(viewer_id uuid, target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when viewer_id is not null and public.is_blocked_between(viewer_id, target_id) then false
    when viewer_id = target_id then true
    when exists (select 1 from public.profiles p where p.id = target_id and p.is_private = false) then true
    when viewer_id is not null and exists (
      select 1 from public.followers f
      where f.follower_id = viewer_id
        and f.following_id = target_id
        and f.status = 'accepted'
    ) then true
    else false
  end;
$$;

-- 3.5 Security helper: verify conversation participant membership
create or replace function public.is_conversation_participant(conv_id uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = conv_id
      and (c.participant_a = uid or c.participant_b = uid)
  );
$$;

-- 3.6 Supabase Auth trigger: auto-create a private-by-default profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  raw_handle text;
  clean_handle text;
begin
  raw_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1), 'SocialVerse User');
  raw_handle := lower(coalesce(nullif(trim(new.raw_user_meta_data ->> 'handle'), ''), split_part(new.email, '@', 1)));
  clean_handle := regexp_replace(raw_handle, '[^a-z0-9._]', '', 'g');
  if char_length(clean_handle) < 3 then
    clean_handle := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  -- Ensure uniqueness if handle already exists
  if exists (select 1 from public.profiles where handle = clean_handle) then
    clean_handle := substr(clean_handle, 1, 24) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  insert into public.profiles (id, name, handle, avatar_url, is_private)
  values (
    new.id,
    substr(raw_name, 1, 60),
    clean_handle,
    new.raw_user_meta_data ->> 'avatar_url',
    true -- Private by default
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.followers enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.saved_posts enable row level security;
alter table public.notifications enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

-- 4.1 PROFILES
-- Basic profile card is discoverable to authenticated users unless blocked.
create policy "profiles_select_visible"
  on public.profiles for select
  using (
    auth.uid() = id
    or (
      is_private = false
      and not public.is_blocked_between(auth.uid(), id)
    )
    or (
      auth.uid() is not null
      and not public.is_blocked_between(auth.uid(), id)
    )
  );

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

-- 4.2 POSTS (respects private-by-default profiles & blocks)
create policy "posts_select_authorized"
  on public.posts for select
  using (public.can_view_user_content(auth.uid(), author_id));

create policy "posts_insert_own"
  on public.posts for insert
  with check (auth.uid() = author_id);

create policy "posts_update_own"
  on public.posts for update
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

create policy "posts_delete_own"
  on public.posts for delete
  using (auth.uid() = author_id);

-- 4.3 LIKES
create policy "likes_select_visible_posts"
  on public.likes for select
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and public.can_view_user_content(auth.uid(), p.author_id)
    )
  );

create policy "likes_insert_own"
  on public.likes for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and public.can_view_user_content(auth.uid(), p.author_id)
    )
  );

create policy "likes_delete_own"
  on public.likes for delete
  using (auth.uid() = user_id);

-- 4.4 COMMENTS
create policy "comments_select_visible_posts"
  on public.comments for select
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id
        and public.can_view_user_content(auth.uid(), p.author_id)
    )
  );

create policy "comments_insert_own"
  on public.comments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and public.can_view_user_content(auth.uid(), p.author_id)
    )
  );

create policy "comments_update_own"
  on public.comments for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "comments_delete_own_or_post_author"
  on public.comments for delete
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = auth.uid()
    )
  );

-- 4.5 FOLLOWERS (private profile follow requests require target approval)
create policy "followers_select_involved_or_public"
  on public.followers for select
  using (
    auth.uid() = follower_id
    or auth.uid() = following_id
    or (status = 'accepted' and public.can_view_user_content(auth.uid(), following_id))
  );

create policy "followers_insert_request"
  on public.followers for insert
  with check (
    auth.uid() = follower_id
    and follower_id <> following_id
    and not public.is_blocked_between(auth.uid(), following_id)
    and (
      -- Public profile allows immediate accepted follow; private profile MUST be pending
      (status = 'pending')
      or (
        status = 'accepted'
        and exists (select 1 from public.profiles p where p.id = following_id and p.is_private = false)
      )
    )
  );

create policy "followers_update_target_approve"
  on public.followers for update
  using (auth.uid() = following_id)
  with check (auth.uid() = following_id);

create policy "followers_delete_either_party"
  on public.followers for delete
  using (auth.uid() = follower_id or auth.uid() = following_id);

-- 4.6 CONVERSATIONS (strictly participant-only, consent-first)
create policy "conversations_select_participants"
  on public.conversations for select
  using (auth.uid() in (participant_a, participant_b));

create policy "conversations_insert_participant"
  on public.conversations for insert
  with check (
    auth.uid() = initiator_id
    and auth.uid() in (participant_a, participant_b)
    and status = 'pending'
    and not public.is_blocked_between(participant_a, participant_b)
  );

create policy "conversations_update_recipient_consent"
  on public.conversations for update
  using (
    auth.uid() in (participant_a, participant_b)
    and auth.uid() <> initiator_id
  )
  with check (
    auth.uid() in (participant_a, participant_b)
    and status in ('accepted', 'declined')
  );

create policy "conversations_delete_participant"
  on public.conversations for delete
  using (auth.uid() in (participant_a, participant_b));

-- 4.7 MESSAGES (strictly participant-only + block check + consent check)
create policy "messages_select_participants_only"
  on public.messages for select
  using (public.is_conversation_participant(conversation_id, auth.uid()));

create policy "messages_insert_authorized_participant"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and auth.uid() in (c.participant_a, c.participant_b)
        and not public.is_blocked_between(c.participant_a, c.participant_b)
        and (
          c.status = 'accepted'
          or (c.status = 'pending' and c.initiator_id = auth.uid())
        )
    )
  );

create policy "messages_update_read_receipt_participant"
  on public.messages for update
  using (
    public.is_conversation_participant(conversation_id, auth.uid())
    and sender_id <> auth.uid()
  )
  with check (public.is_conversation_participant(conversation_id, auth.uid()));

create policy "messages_delete_sender_only"
  on public.messages for delete
  using (auth.uid() = sender_id);

-- 4.8 STORIES & STORY VIEWS
create policy "stories_select_authorized"
  on public.stories for select
  using (
    expires_at > now()
    and public.can_view_user_content(auth.uid(), user_id)
  );

create policy "stories_insert_own"
  on public.stories for insert
  with check (auth.uid() = user_id);

create policy "stories_delete_own"
  on public.stories for delete
  using (auth.uid() = user_id);

create policy "story_views_select_owner_or_viewer"
  on public.story_views for select
  using (
    auth.uid() = viewer_id
    or exists (select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid())
  );

create policy "story_views_insert_own"
  on public.story_views for insert
  with check (
    auth.uid() = viewer_id
    and exists (
      select 1 from public.stories s
      where s.id = story_id
        and public.can_view_user_content(auth.uid(), s.user_id)
    )
  );

-- 4.9 SAVED POSTS (private strictly to the user who bookmarked)
create policy "saved_posts_select_own"
  on public.saved_posts for select
  using (auth.uid() = user_id);

create policy "saved_posts_insert_own"
  on public.saved_posts for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id
        and public.can_view_user_content(auth.uid(), p.author_id)
    )
  );

create policy "saved_posts_delete_own"
  on public.saved_posts for delete
  using (auth.uid() = user_id);

-- 4.10 NOTIFICATIONS (strictly private to recipient)
create policy "notifications_select_own"
  on public.notifications for select
  using (auth.uid() = recipient_id);

create policy "notifications_insert_actor"
  on public.notifications for insert
  with check (auth.uid() = actor_id);

create policy "notifications_update_own"
  on public.notifications for update
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

create policy "notifications_delete_own"
  on public.notifications for delete
  using (auth.uid() = recipient_id);

-- 4.11 BLOCKS (strictly private to blocker)
create policy "blocks_select_own"
  on public.blocks for select
  using (auth.uid() = blocker_id);

create policy "blocks_insert_own"
  on public.blocks for insert
  with check (auth.uid() = blocker_id and blocker_id <> blocked_id);

create policy "blocks_delete_own"
  on public.blocks for delete
  using (auth.uid() = blocker_id);

-- 4.12 REPORTS (users can submit and view only their own reports)
create policy "reports_select_own"
  on public.reports for select
  using (auth.uid() = reporter_id);

create policy "reports_insert_own"
  on public.reports for insert
  with check (auth.uid() = reporter_id and reporter_id <> target_user_id);

-- ============================================================================
-- 5. SUPABASE STORAGE INTEGRATION (`socialverse-media` bucket)
-- ============================================================================

-- Create private-by-default bucket (use signed URLs or flip public=true if desired)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'socialverse-media',
  'socialverse-media',
  false,
  5242880, -- 5 MB max file size
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

-- Users can upload images only inside their own folder: `<auth.uid()>/<filename>`
create policy "media_insert_own_folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'socialverse-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Authenticated users can read their own files (serve others via signed URLs from Express backend)
create policy "media_select_own_folder"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'socialverse-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own uploaded images
create policy "media_delete_own_folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'socialverse-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- End of SocialVerse Supabase Schema
-- ============================================================================
