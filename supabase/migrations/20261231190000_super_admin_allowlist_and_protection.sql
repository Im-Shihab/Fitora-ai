-- Configure the exact four authorized Fitora Super Administrators at the
-- database/RBAC layer, protect their accounts from unauthorized role changes
-- or deactivation, and sync verified email into profiles (read-only for users).
-- Apply AFTER 20261231180000_fitora_complete_cms.sql.
-- IMPORTANT: Do not apply to production without explicit review and approval.
begin;

-- ============================================================================
-- 1. PRIVATE ALLOWLIST TABLE (zero grants to anon/authenticated)
-- ============================================================================
create table if not exists public.super_admin_emails (
  email text primary key check (email = lower(trim(email)) and length(email) between 5 and 254),
  created_at timestamptz not null default now()
);

alter table public.super_admin_emails enable row level security;
revoke all on table public.super_admin_emails from public, anon, authenticated;

-- Exact four authorized Super Admin email addresses — remove any unauthorized rows.
delete from public.super_admin_emails
  where email not in (
    'imteazulhoq@gmail.com',
    'mdshihab.cs@gmail.com',
    'uiu71@proton.me',
    'fitora.ai@proton.me'
  );

insert into public.super_admin_emails (email) values
  ('imteazulhoq@gmail.com'),
  ('mdshihab.cs@gmail.com'),
  ('uiu71@proton.me'),
  ('fitora.ai@proton.me')
on conflict (email) do nothing;

-- ============================================================================
-- 2. STORE VERIFIED EMAIL ON PROFILES (never writable by clients)
-- ============================================================================
alter table public.profiles
  add column if not exists email text;

create index if not exists profiles_lower_email_idx
  on public.profiles (lower(email))
  where email is not null;

-- Re-affirm column-level update grants so clients cannot modify email/account_status.
revoke update on table public.profiles from anon, authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;

create or replace function public.fitora_ensure_profile() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid text;
  v_email text;
  v_id uuid;
begin
  if not public.fitora_is_verified_user() then
    raise exception 'Verified authentication required' using errcode = '42501';
  end if;
  v_uid := nullif(auth.jwt()->>'sub', '');
  if v_uid is null or length(v_uid) > 128 then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_email := nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), '');

  insert into public.profiles (firebase_uid, email, full_name)
    values (v_uid, v_email, nullif(left(coalesce(auth.jwt()->>'name', ''), 100), ''))
    on conflict (firebase_uid) do update
      set email = coalesce(excluded.email, public.profiles.email),
          full_name = coalesce(public.profiles.full_name, excluded.full_name)
    returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.fitora_ensure_profile() from public, anon;
grant execute on function public.fitora_ensure_profile() to authenticated;

-- ============================================================================
-- 3. SINGLE SOURCE OF TRUTH FOR SUPER ADMIN RBAC
-- ============================================================================
create or replace function public.fitora_is_super_admin() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_email text;
begin
  if not public.fitora_is_verified_user() then
    return false;
  end if;
  -- Require exact allowlisted verified email OR trusted Firebase superAdmin claim
  -- issued by syncFitoraClaims (which enforces the same four-email allowlist).
  v_email := nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), '');
  if v_email is not null and exists (
    select 1 from public.super_admin_emails sa where sa.email = v_email
  ) then
    return true;
  end if;
  return coalesce((auth.jwt()->>'superAdmin')::boolean, false);
end;
$$;
revoke all on function public.fitora_is_super_admin() from public;
grant execute on function public.fitora_is_super_admin() to anon, authenticated;

create or replace function public.fitora_staff_role() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid text;
  v_role text;
begin
  if not public.fitora_is_verified_user() then
    return null;
  end if;
  if public.fitora_is_super_admin() then
    return 'super_admin';
  end if;
  if coalesce((auth.jwt()->>'admin')::boolean, false) then
    return 'admin';
  end if;
  v_uid := nullif(auth.jwt()->>'sub', '');
  if v_uid is null then
    return null;
  end if;
  select sr.role into v_role
    from public.profiles p
    join public.staff_roles sr on sr.user_id = p.id
    where p.firebase_uid = v_uid;
  return v_role;
end;
$$;
revoke all on function public.fitora_staff_role() from public;
grant execute on function public.fitora_staff_role() to anon, authenticated;

-- ============================================================================
-- 4. PROTECT SUPER ADMIN ACCOUNTS FROM ROLE CHANGES OR DEACTIVATION
-- ============================================================================
create or replace function public.fitora_is_protected_super_admin_profile(p_profile_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.super_admin_emails sa on sa.email = lower(trim(coalesce(p.email, '')))
    where p.id = p_profile_id
  );
$$;
revoke all on function public.fitora_is_protected_super_admin_profile(uuid) from public, anon, authenticated;

-- Prevent any update that attempts to suspend a protected super-admin profile.
create or replace function public.fitora_protect_super_admin_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.account_status <> 'active' and exists (
    select 1 from public.super_admin_emails sa
    where sa.email = lower(trim(coalesce(old.email, '')))
  ) then
    raise exception 'Protected super-admin accounts cannot be deactivated' using errcode = '42501';
  end if;
  if new.email is distinct from old.email and exists (
    select 1 from public.super_admin_emails sa
    where sa.email = lower(trim(coalesce(old.email, '')))
  ) then
    raise exception 'Protected super-admin email cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.fitora_protect_super_admin_profile() from public, anon, authenticated;

drop trigger if exists fitora_protect_super_admin_profile on public.profiles;
create trigger fitora_protect_super_admin_profile
  before update on public.profiles
  for each row execute function public.fitora_protect_super_admin_profile();

create or replace function public.fitora_assign_staff_role(p_firebase_uid text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
begin
  if not public.fitora_is_super_admin() then
    raise exception 'Super-admin access required' using errcode = '42501';
  end if;
  if p_firebase_uid is null or length(trim(p_firebase_uid)) not between 1 and 128 or
     p_role not in ('customer', 'product_manager', 'inventory_manager', 'order_manager', 'customer_support') then
    raise exception 'Choose a valid account and staff role' using errcode = '22023';
  end if;
  select id into v_user_id from public.profiles where firebase_uid = trim(p_firebase_uid);
  if not found then
    raise exception 'The account must sign in once before staff access can be assigned' using errcode = 'P0002';
  end if;
  if public.fitora_is_protected_super_admin_profile(v_user_id) then
    raise exception 'Protected super-admin accounts cannot be modified' using errcode = '42501';
  end if;
  if p_role = 'customer' then
    delete from public.staff_roles where user_id = v_user_id;
  else
    insert into public.staff_roles (user_id, role) values (v_user_id, p_role)
      on conflict (user_id) do update set role = excluded.role;
  end if;
end;
$$;
revoke all on function public.fitora_assign_staff_role(text, text) from public, anon;
grant execute on function public.fitora_assign_staff_role(text, text) to authenticated;

create or replace function public.fitora_set_customer_status(p_profile_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fitora_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid account status' using errcode = '22023';
  end if;
  if p_status <> 'active' and public.fitora_is_protected_super_admin_profile(p_profile_id) then
    raise exception 'Protected super-admin accounts cannot be deactivated' using errcode = '42501';
  end if;
  update public.profiles set account_status = p_status where id = p_profile_id;
  if not found then
    raise exception 'Customer profile not found' using errcode = 'P0002';
  end if;
  perform public.fitora_log_staff_action('customer_status_updated', 'profile', p_profile_id::text, jsonb_build_object('status', p_status));
end;
$$;
revoke all on function public.fitora_set_customer_status(uuid, text) from public, anon;
grant execute on function public.fitora_set_customer_status(uuid, text) to authenticated;

create or replace function public.fitora_list_staff_profiles()
returns table(user_id uuid, firebase_uid text, full_name text, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fitora_is_super_admin() then
    raise exception 'Super-admin access required' using errcode = '42501';
  end if;
  return query
    select
      p.id,
      p.firebase_uid,
      p.full_name,
      case
        when exists (
          select 1 from public.super_admin_emails sa
          where sa.email = lower(trim(coalesce(p.email, '')))
        ) then 'super_admin'
        else coalesce(sr.role, 'customer')
      end
    from public.profiles p
    left join public.staff_roles sr on sr.user_id = p.id
    order by p.created_at desc
    limit 500;
end;
$$;
revoke all on function public.fitora_list_staff_profiles() from public, anon;
grant execute on function public.fitora_list_staff_profiles() to authenticated;

create or replace function public.fitora_list_customers()
returns table(
  id uuid,
  firebase_uid text,
  full_name text,
  phone text,
  account_status text,
  staff_role text,
  order_count bigint,
  total_spent_bdt numeric,
  last_order_at timestamptz,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.fitora_is_admin() or public.fitora_can_manage_orders()) then
    raise exception 'Admin or order manager access required' using errcode = '42501';
  end if;
  return query
    select
      p.id,
      p.firebase_uid,
      p.full_name,
      p.phone,
      p.account_status,
      case
        when exists (
          select 1 from public.super_admin_emails sa
          where sa.email = lower(trim(coalesce(p.email, '')))
        ) then 'super_admin'
        else sr.role
      end as staff_role,
      count(o.id) filter (where o.status <> 'cancelled') as order_count,
      coalesce(sum(o.final_total_bdt) filter (where o.status <> 'cancelled'), 0)::numeric as total_spent_bdt,
      max(o.created_at) as last_order_at,
      p.created_at
    from public.profiles p
    left join public.staff_roles sr on sr.user_id = p.id
    left join public.orders o on o.user_id = p.id
    group by p.id, sr.role
    order by p.created_at desc
    limit 500;
end;
$$;
revoke all on function public.fitora_list_customers() from public, anon;
grant execute on function public.fitora_list_customers() to authenticated;

notify pgrst, 'reload schema';
commit;
