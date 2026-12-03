create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null default 'application/pdf' check (mime_type = 'application/pdf'),
  byte_size bigint not null check (byte_size between 1 and 536870912),
  sha256 text check (sha256 is null or sha256 ~ '^[a-f0-9]{64}$'),
  storage_path text not null unique,
  is_encrypted boolean not null default true check (is_encrypted = true),
  encryption_version smallint not null default 1 check (encryption_version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_storage_path_owner check (storage_path like owner_id::text || '/%')
);

alter table public.profiles enable row level security;
alter table public.documents enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "documents_select_own" on public.documents
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "documents_insert_own" on public.documents
  for insert to authenticated
  with check ((select auth.uid()) = owner_id and is_encrypted = true);
create policy "documents_update_own" on public.documents
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id and is_encrypted = true);
create policy "documents_delete_own" on public.documents
  for delete to authenticated using ((select auth.uid()) = owner_id);

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.documents to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger documents_set_updated_at
before update on public.documents
for each row execute function private.set_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('orvex-vault', 'orvex-vault', false, 536870912, array['application/octet-stream'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "orvex_vault_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'orvex-vault' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "orvex_vault_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'orvex-vault' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "orvex_vault_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'orvex-vault' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'orvex-vault' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "orvex_vault_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'orvex-vault' and (storage.foldername(name))[1] = (select auth.uid())::text);
