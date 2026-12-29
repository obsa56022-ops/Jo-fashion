-- HUCCUU-BRAND Customer Reception migration. Run in Supabase SQL Editor.
create table if not exists public.customer_messages (
 id uuid primary key default gen_random_uuid(),
 customer_name text not null check (char_length(customer_name) between 1 and 80),
 phone text not null check (char_length(phone) between 7 and 24),
 message_type text not null default 'Question',
 message text not null check (char_length(message) between 1 and 1500),
 admin_reply text,
 replied_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.customer_messages enable row level security;
drop policy if exists "Public send customer messages" on public.customer_messages;
create policy "Public send customer messages" on public.customer_messages for insert to anon,authenticated with check (admin_reply is null and replied_at is null);
drop policy if exists "Admins read customer messages" on public.customer_messages;
create policy "Admins read customer messages" on public.customer_messages for select to authenticated using (public.is_jo_admin());
drop policy if exists "Admins reply to customer messages" on public.customer_messages;
create policy "Admins reply to customer messages" on public.customer_messages for update to authenticated using (public.is_jo_admin()) with check (public.is_jo_admin());
