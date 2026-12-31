-- DRAFT ONLY. Apply only as part of a finalized database schema.
-- Existing products retain their category when it is archived.
begin;
alter table public.categories add column is_active boolean not null default true;
commit;
