-- DRAFT ONLY. Read receipts are shared across staff in this model.
begin;
alter table public.messages add column read_at timestamptz;
create index messages_unread_kind_idx on public.messages (sender_kind, created_at)
  where read_at is null;
commit;
