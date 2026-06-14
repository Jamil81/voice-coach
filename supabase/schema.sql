-- Voice Coach — Supabase Schema
-- Run this in the Supabase SQL editor after creating your project

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- Profiles (extends Supabase auth.users)
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text unique not null,
  first_name  text,
  background  text,
  role        text not null default 'coachee' check (role in ('coachee', 'coach', 'admin')),
  coach_id    uuid references public.profiles(id),
  intake_complete boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Coach profiles (additional info for coach users)
create table public.coach_profiles (
  coach_id      uuid primary key references public.profiles(id) on delete cascade,
  display_name  text not null,
  style         text,
  focus_areas   text[],
  framing_text  text,
  voice_id      text,
  created_at    timestamptz not null default now()
);

-- Goals
create table public.goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  description text,
  status      text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at  timestamptz not null default now()
);

-- Sessions
create table public.sessions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  coach_id       uuid not null references public.profiles(id),
  session_number integer not null,
  started_at     timestamptz not null default now(),
  ended_at       timestamptz,
  crisis_flagged boolean not null default false,
  vapi_call_id   text,
  system_prompt  text
);

-- Session summaries
create table public.session_summaries (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.sessions(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  summary_text text not null,
  action_items jsonb not null default '[]',
  mood_signal  text check (mood_signal in ('positive', 'neutral', 'difficult', 'crisis')),
  key_themes   text[],
  created_at   timestamptz not null default now()
);

-- Action items (for tracking carry-over)
create table public.action_items (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  description text not null,
  status      text not null default 'pending' check (status in ('pending', 'completed', 'carried_over')),
  due_session integer,
  created_at  timestamptz not null default now()
);

-- Indexes
create index on public.sessions (user_id);
create index on public.session_summaries (user_id);
create index on public.session_summaries (created_at desc);
create index on public.action_items (user_id, status);
create index on public.goals (user_id, status);

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.coach_profiles enable row level security;
alter table public.goals enable row level security;
alter table public.sessions enable row level security;
alter table public.session_summaries enable row level security;
alter table public.action_items enable row level security;

-- Profiles: users see their own
create policy "profiles_own" on public.profiles
  for all using (auth.uid() = id);

-- Coach profiles: coaches manage their own; coachees can read their coach's
create policy "coach_profiles_own" on public.coach_profiles
  for all using (auth.uid() = coach_id);

create policy "coach_profiles_read_assigned" on public.coach_profiles
  for select using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and coach_id = coach_profiles.coach_id
    )
  );

-- Goals: coachees manage their own
create policy "goals_own" on public.goals
  for all using (auth.uid() = user_id);

-- Sessions: coachees see their own; coaches see their coachees'
create policy "sessions_own" on public.sessions
  for all using (auth.uid() = user_id);

create policy "sessions_coach_read" on public.sessions
  for select using (auth.uid() = coach_id);

-- Session summaries: coachees see their own; coaches see summaries only
create policy "summaries_own" on public.session_summaries
  for all using (auth.uid() = user_id);

create policy "summaries_coach_read" on public.session_summaries
  for select using (
    exists (
      select 1 from public.sessions s
      where s.id = session_summaries.session_id
        and s.coach_id = auth.uid()
    )
  );

-- Action items: coachees manage their own
create policy "action_items_own" on public.action_items
  for all using (auth.uid() = user_id);

-- Trigger: auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
