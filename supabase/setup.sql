-- Study Library: database setup for sign-in and synced progress (phase 2).
-- Paste all of this into Supabase: SQL Editor > New query > Run.
-- Safe to run again: it only creates what is missing and replaces the functions and rules.
-- Every table has Row Level Security on, so the public (publishable) key can only do what
-- the rules below allow.


-- ------------------------------------------------------------------ people
-- Emails listed here become admins when they first sign in. Fill it from the SQL editor only.
create table if not exists public.admin_emails (
  email text primary key check (email = lower(email))
);
alter table public.admin_emails enable row level security;   -- no rules: hidden from the site

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  role         text not null default 'student'
               check (role in ('student', 'teacher_pending', 'teacher', 'admin')),
  created_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'admin'));
$$;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "rename own profile" on public.profiles;
create policy "rename own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- people may change only their display name; the role is changed by admins in phase 3
revoke update on public.profiles from authenticated, anon;
grant update (display_name) on public.profiles to authenticated;
grant select on public.profiles to authenticated;

-- a new account gets a profile; listed admin emails get the admin role
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''),
                  nullif(new.raw_user_meta_data ->> 'name', ''),
                  split_part(coalesce(new.email, ''), '@', 1)), 60),
    case when exists (select 1 from public.admin_emails a where a.email = lower(new.email))
         then 'admin' else 'student' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------ progress ticks
create table if not exists public.progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  page    text not null check (char_length(page) between 1 and 200),
  part    text not null check (char_length(part) between 1 and 100),
  done_at timestamptz not null default now(),
  primary key (user_id, page, part)
);
alter table public.progress enable row level security;
drop policy if exists "own ticks" on public.progress;
create policy "own ticks" on public.progress
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.progress to authenticated;

-- one person can keep at most 5000 ticks, so nobody can fill the free database
create or replace function public.limit_ticks() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.progress where user_id = new.user_id) >= 5000 then
    raise exception 'tick limit reached';
  end if;
  return new;
end $$;
drop trigger if exists progress_limit on public.progress;
create trigger progress_limit before insert on public.progress
  for each row execute function public.limit_ticks();

-- ------------------------------------------------------------------ the account owner's own data
-- "Delete my account": removes the sign-in, the profile and every tick
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ------------------------------------------------------------------ ready for later phases
-- Courses (the free library's subjects are public courses; a teacher's custom syllabus is
-- a private course), classes with join codes, and assignments. No pages use these yet.
create table if not exists public.courses (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title      text not null check (char_length(title) <= 200),
  owner_id   uuid references auth.users (id) on delete set null,
  visibility text not null default 'private' check (visibility in ('public', 'private')),
  created_at timestamptz not null default now()
);
create table if not exists public.course_items (
  course_id uuid not null references public.courses (id) on delete cascade,
  position  int  not null,
  page      text not null check (char_length(page) <= 300),
  title     text not null default '' check (char_length(title) <= 200),
  primary key (course_id, position)
);
create table if not exists public.classes (
  id         uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) <= 120),
  join_code  text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_at timestamptz not null default now()
);
create table if not exists public.class_members (
  class_id  uuid not null references public.classes (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create table if not exists public.assignments (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id) on delete cascade,
  course_id  uuid not null references public.courses (id) on delete cascade,
  page       text check (char_length(page) <= 300),
  due_on     date,
  created_at timestamptz not null default now()
);
alter table public.courses       enable row level security;
alter table public.course_items  enable row level security;
alter table public.classes       enable row level security;
alter table public.class_members enable row level security;
alter table public.assignments   enable row level security;

-- helpers that read across tables without the rules calling each other in a loop
create or replace function public.teaches_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes where id = c and teacher_id = auth.uid());
$$;
create or replace function public.in_class(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.class_members where class_id = c and user_id = auth.uid());
$$;
create or replace function public.can_see_course(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.courses k
    where k.id = c and (
      k.visibility = 'public' or k.owner_id = auth.uid() or public.is_admin()
      or exists (select 1 from public.assignments a
                 join public.class_members m on m.class_id = a.class_id
                 where a.course_id = k.id and m.user_id = auth.uid())));
$$;

drop policy if exists "see courses" on public.courses;
create policy "see courses" on public.courses for select to anon, authenticated
  using (public.can_see_course(id));
drop policy if exists "manage own courses" on public.courses;
create policy "manage own courses" on public.courses for all to authenticated
  using (public.is_admin() or (owner_id = auth.uid() and public.is_teacher()))
  with check (public.is_admin() or (owner_id = auth.uid() and public.is_teacher()));

drop policy if exists "see course items" on public.course_items;
create policy "see course items" on public.course_items for select to anon, authenticated
  using (public.can_see_course(course_id));
drop policy if exists "manage course items" on public.course_items;
create policy "manage course items" on public.course_items for all to authenticated
  using (public.is_admin() or exists (select 1 from public.courses k where k.id = course_id and k.owner_id = auth.uid() and public.is_teacher()))
  with check (public.is_admin() or exists (select 1 from public.courses k where k.id = course_id and k.owner_id = auth.uid() and public.is_teacher()));

drop policy if exists "see classes" on public.classes;
create policy "see classes" on public.classes for select to authenticated
  using (teacher_id = auth.uid() or public.in_class(id) or public.is_admin());
drop policy if exists "manage own classes" on public.classes;
create policy "manage own classes" on public.classes for all to authenticated
  using (teacher_id = auth.uid() and public.is_teacher())
  with check (teacher_id = auth.uid() and public.is_teacher());

drop policy if exists "see memberships" on public.class_members;
create policy "see memberships" on public.class_members for select to authenticated
  using (user_id = auth.uid() or public.teaches_class(class_id) or public.is_admin());
drop policy if exists "leave or remove" on public.class_members;
create policy "leave or remove" on public.class_members for delete to authenticated
  using (user_id = auth.uid() or public.teaches_class(class_id));

drop policy if exists "see assignments" on public.assignments;
create policy "see assignments" on public.assignments for select to authenticated
  using (public.in_class(class_id) or public.teaches_class(class_id) or public.is_admin());
drop policy if exists "manage assignments" on public.assignments;
create policy "manage assignments" on public.assignments for all to authenticated
  using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));

-- a teacher sees the ticks of students in their own classes (for class progress, later)
drop policy if exists "teacher sees class ticks" on public.progress;
create policy "teacher sees class ticks" on public.progress for select to authenticated
  using (exists (select 1 from public.class_members m
                 where m.user_id = progress.user_id and public.teaches_class(m.class_id)));

-- joining a class by its code (used later)
create or replace function public.join_class(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into c from public.classes where join_code = upper(trim(code));
  if c is null then raise exception 'no class with that code'; end if;
  insert into public.class_members (class_id, user_id) values (c, auth.uid()) on conflict do nothing;
  return c;
end $$;
revoke all on function public.join_class(text) from public, anon;
grant execute on function public.join_class(text) to authenticated;

grant select on public.courses, public.course_items to anon, authenticated;
grant insert, update, delete on public.courses, public.course_items to authenticated;
grant select, insert, update, delete on public.classes, public.assignments to authenticated;
grant select, delete on public.class_members to authenticated;
