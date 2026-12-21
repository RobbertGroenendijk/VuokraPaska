-- VuokraPaska database setup.
-- Paste all of this into Supabase → SQL Editor → New query, then press Run.
-- It is safe to run again later (for example after an update).

-------------------------------------------------------------------------------
-- Reports
-------------------------------------------------------------------------------
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  lat         double precision not null check (lat between 60.0 and 60.45),
  lng         double precision not null check (lng between 24.5 and 25.5),
  address     text not null default '' check (char_length(address) <= 200),
  unit        text not null default '' check (char_length(unit) <= 40),
  via_agency  boolean not null default false,
  agency      text not null default '' check (char_length(agency) <= 80),
  category    text not null check (category in ('mould', 'pests', 'heating', 'water', 'noise', 'landlord', 'repairs', 'other')),
  title       text not null check (char_length(title) between 1 and 90),
  happened_on text check (happened_on ~ '^\d{4}-\d{2}$'),
  story       text not null check (char_length(story) between 20 and 5000),
  media       jsonb not null default '[]'::jsonb check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 3),
  hidden      boolean not null default false
);
create index if not exists reports_created_at_idx on public.reports (created_at desc);

-- A report can be about several problems. `category` stays the main one (the first in the list).
alter table public.reports add column if not exists categories text[] not null default '{}';
alter table public.reports drop constraint if exists reports_categories_check;
alter table public.reports add constraint reports_categories_check check (
  cardinality(categories) between 1 and 8
  and categories <@ array['mould', 'pests', 'heating', 'water', 'noise', 'landlord', 'repairs', 'other']::text[]
  and category = categories[1]
);

-- At most 3 photos/videos/sound clips per report (keeps storage small).
alter table public.reports drop constraint if exists reports_media_check;
alter table public.reports add constraint reports_media_check check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 3);

-- Complaint filed with the Consumer Disputes Board (Kuluttajariitalautakunta), with an optional link to the case.
alter table public.reports add column if not exists dispute_filed boolean not null default false;
alter table public.reports add column if not exists dispute_url text check (dispute_url ~* '^https?://' and char_length(dispute_url) <= 300);

-- When it happened: one month (happened_on), a period (happened_on – happened_until), or ongoing since happened_on.
alter table public.reports add column if not exists happened_until text check (happened_until ~ '^\d{4}-\d{2}$');
alter table public.reports add column if not exists ongoing boolean not null default false;
alter table public.reports drop constraint if exists reports_period_check;
alter table public.reports add constraint reports_period_check check (
  happened_until is null or (happened_on is not null and happened_until >= happened_on and not ongoing)
);

-------------------------------------------------------------------------------
-- Admins (you). Add yourself after your first sign-in, see the bottom of this file.
-------------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-------------------------------------------------------------------------------
-- Flags: "Report this post"
-------------------------------------------------------------------------------
create table if not exists public.report_flags (
  id         bigint generated always as identity primary key,
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason     text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  unique (report_id, user_id)
);

-------------------------------------------------------------------------------
-- Anti-spam: at most 5 new reports per person per 24 hours.
-------------------------------------------------------------------------------
create or replace function public.limit_reports_per_day()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if (select count(*) from public.reports
      where user_id = new.user_id and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You can post at most 5 reports per day.';
  end if;
  return new;
end;
$$;

drop trigger if exists reports_daily_limit on public.reports;
create trigger reports_daily_limit before insert on public.reports
  for each row execute function public.limit_reports_per_day();

-------------------------------------------------------------------------------
-- Let the website reach these tables (the access rules below decide what each visitor may do).
-------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.reports to anon, authenticated;
grant insert, update, delete on public.reports to authenticated;
grant select on public.admins to authenticated;
grant select, insert, delete on public.report_flags to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-------------------------------------------------------------------------------
-- Access rules (Row Level Security)
-------------------------------------------------------------------------------
alter table public.reports enable row level security;
alter table public.admins enable row level security;
alter table public.report_flags enable row level security;

drop policy if exists "Anyone can read visible reports" on public.reports;
create policy "Anyone can read visible reports" on public.reports
  for select using (not hidden or user_id = auth.uid() or public.is_admin());

drop policy if exists "Signed-in users can post" on public.reports;
create policy "Signed-in users can post" on public.reports
  for insert to authenticated with check (user_id = auth.uid() and hidden = false);

drop policy if exists "Admins can hide reports" on public.reports;
create policy "Admins can hide reports" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authors and admins can delete" on public.reports;
create policy "Authors and admins can delete" on public.reports
  for delete to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users can see if they are admin" on public.admins;
create policy "Users can see if they are admin" on public.admins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Signed-in users can flag" on public.report_flags;
create policy "Signed-in users can flag" on public.report_flags
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Admins can read flags" on public.report_flags;
create policy "Admins can read flags" on public.report_flags
  for select to authenticated using (public.is_admin());

drop policy if exists "Admins can clear flags" on public.report_flags;
create policy "Admins can clear flags" on public.report_flags
  for delete to authenticated using (public.is_admin());

-------------------------------------------------------------------------------
-- Photo, video and sound storage. Files go in a folder named after the user's id.
-------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-media', 'report-media', true, 15728640, array['image/*', 'video/*', 'audio/*'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view report media" on storage.objects;
create policy "Anyone can view report media" on storage.objects
  for select using (bucket_id = 'report-media');

drop policy if exists "Users upload to their own folder" on storage.objects;
create policy "Users upload to their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'report-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Owners and admins delete media" on storage.objects;
create policy "Owners and admins delete media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'report-media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-------------------------------------------------------------------------------
-- Make yourself admin: sign in on the site once with Google, then run this line
-- on its own with your Gmail address filled in:
--
--   insert into public.admins (user_id) select id from auth.users where email = 'YOUR-EMAIL@gmail.com';
-------------------------------------------------------------------------------
