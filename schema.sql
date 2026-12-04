-- MyImus starter schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'MyImus Member',
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) between 0 and 1000),
  created_at timestamptz not null default now()
);
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique(requester_id,addressee_id),
  check(requester_id <> addressee_id)
);
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid references public.conversations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  primary key(conversation_id,user_id)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check(char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.friendships enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "Profiles visible to signed-in users" on public.profiles;
create policy "Profiles visible to signed-in users" on public.profiles for select to authenticated using (true);
drop policy if exists "Users create own profile" on public.profiles;
create policy "Users create own profile" on public.profiles for insert to authenticated with check (auth.uid()=id);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
drop policy if exists "Posts visible to signed-in users" on public.posts;
create policy "Posts visible to signed-in users" on public.posts for select to authenticated using (true);
drop policy if exists "Users create own posts" on public.posts;
create policy "Users create own posts" on public.posts for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Users update own posts" on public.posts;
create policy "Users update own posts" on public.posts for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users delete own posts" on public.posts;
create policy "Users delete own posts" on public.posts for delete to authenticated using (auth.uid()=user_id);
drop policy if exists "Friendship participants can view" on public.friendships;
create policy "Friendship participants can view" on public.friendships for select to authenticated using (auth.uid()=requester_id or auth.uid()=addressee_id);
drop policy if exists "Users send own requests" on public.friendships;
create policy "Users send own requests" on public.friendships for insert to authenticated with check (auth.uid()=requester_id);
drop policy if exists "Recipients can respond" on public.friendships;
create policy "Recipients can respond" on public.friendships for update to authenticated using (auth.uid()=addressee_id) with check (auth.uid()=addressee_id);
drop policy if exists "Members view their conversations" on public.conversations;
create policy "Members view their conversations" on public.conversations for select to authenticated using (exists(select 1 from public.conversation_members m where m.conversation_id=id and m.user_id=auth.uid()));
drop policy if exists "Members view membership" on public.conversation_members;
create policy "Members view membership" on public.conversation_members for select to authenticated using (user_id=auth.uid() or exists(select 1 from public.conversation_members m where m.conversation_id=conversation_id and m.user_id=auth.uid()));
drop policy if exists "Members view messages" on public.messages;
create policy "Members view messages" on public.messages for select to authenticated using (exists(select 1 from public.conversation_members m where m.conversation_id=conversation_id and m.user_id=auth.uid()));
drop policy if exists "Members send own messages" on public.messages;
create policy "Members send own messages" on public.messages for insert to authenticated with check (auth.uid()=sender_id and exists(select 1 from public.conversation_members m where m.conversation_id=conversation_id and m.user_id=auth.uid()));
drop policy if exists "Users view own notifications" on public.notifications;
create policy "Users view own notifications" on public.notifications for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- Create a profile row automatically after signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id,display_name)
  values(new.id,coalesce(new.raw_user_meta_data->>'display_name','MyImus Member'));
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Before production: review policies and add server-side workflows for
-- friend notifications, conversation creation, and push notification delivery.


-- Media posts and rich comments (run this migration after the base schema).
alter table public.posts drop constraint if exists posts_content_check;
alter table public.posts alter column content set default '';
alter table public.posts add constraint posts_content_check check (char_length(content) between 0 and 1000);
alter table public.posts add column if not exists media_url text;
alter table public.posts add column if not exists media_type text check (media_type in ('image','video') or media_type is null);
alter table public.posts add column if not exists live_photo_url text;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 1000),
  sticker text check (sticker is null or char_length(sticker) <= 24),
  media_url text,
  media_type text check (media_type in ('image','video') or media_type is null),
  live_photo_url text,
  created_at timestamptz not null default now(),
  constraint comments_have_content check (
    char_length(content) > 0 or sticker is not null or media_url is not null
  )
);
create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists comments_post_created_idx on public.comments(post_id,created_at);
alter table public.comments enable row level security;

drop policy if exists "Comments visible to signed-in users" on public.comments;
create policy "Comments visible to signed-in users" on public.comments
  for select to authenticated using (true);
drop policy if exists "Users create own comments" on public.comments;
create policy "Users create own comments" on public.comments
  for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Users update own comments" on public.comments;
create policy "Users update own comments" on public.comments
  for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users delete own comments" on public.comments;
create policy "Users delete own comments" on public.comments
  for delete to authenticated using (auth.uid()=user_id);

-- Public read bucket so feed media can render for signed-in members.
-- Uploads are restricted to a folder named with the authenticated user's UUID.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('myimus-media','myimus-media',true,52428800,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/webm','video/quicktime','video/3gpp'])
on conflict (id) do update set public=true,file_size_limit=52428800,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "MyImus members upload to own folder" on storage.objects;
create policy "MyImus members upload to own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id='myimus-media' and (storage.foldername(name))[1]=auth.uid()::text
  );
drop policy if exists "MyImus members update own media" on storage.objects;
create policy "MyImus members update own media" on storage.objects
  for update to authenticated using (
    bucket_id='myimus-media' and (storage.foldername(name))[1]=auth.uid()::text
  ) with check (
    bucket_id='myimus-media' and (storage.foldername(name))[1]=auth.uid()::text
  );
drop policy if exists "MyImus members delete own media" on storage.objects;
create policy "MyImus members delete own media" on storage.objects
  for delete to authenticated using (
    bucket_id='myimus-media' and (storage.foldername(name))[1]=auth.uid()::text
  );

-- Phase 06: editable member profiles, 24-hour stories, and short-lived thoughts.
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists cover_url text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
create unique index if not exists profiles_username_unique on public.profiles(lower(username)) where username is not null;

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null,
  media_type text not null check(media_type in ('image','video')),
  caption text not null default '' check(char_length(caption)<=180),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '24 hours')
);
create index if not exists stories_expiry_idx on public.stories(expires_at desc);
alter table public.stories enable row level security;
drop policy if exists "Active stories visible to signed-in users" on public.stories;
create policy "Active stories visible to signed-in users" on public.stories
  for select to authenticated using (expires_at>now());
drop policy if exists "Members create own stories" on public.stories;
create policy "Members create own stories" on public.stories
  for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Members delete own stories" on public.stories;
create policy "Members delete own stories" on public.stories
  for delete to authenticated using (auth.uid()=user_id);

create table if not exists public.thoughts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check(char_length(content) between 1 and 280),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '24 hours')
);
create index if not exists thoughts_expiry_idx on public.thoughts(expires_at desc);
alter table public.thoughts enable row level security;
drop policy if exists "Active thoughts visible to signed-in users" on public.thoughts;
create policy "Active thoughts visible to signed-in users" on public.thoughts
  for select to authenticated using (expires_at>now());
drop policy if exists "Members create own thoughts" on public.thoughts;
create policy "Members create own thoughts" on public.thoughts
  for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Members delete own thoughts" on public.thoughts;
create policy "Members delete own thoughts" on public.thoughts
  for delete to authenticated using (auth.uid()=user_id);

-- Existing members may already have profile rows; keep profile ownership enforced by RLS.
-- Expired stories/thoughts are hidden by RLS and can be periodically purged with a scheduled job.
