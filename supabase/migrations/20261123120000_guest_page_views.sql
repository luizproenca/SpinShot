-- ===========================================================
-- SpinShot 360 — Guest landing page tracking
-- ===========================================================
-- docs/v.html (GitHub Pages) logs one row per visit and per store-button
-- click, so we can see whether the QR/share-link acquisition loop works.
-- Anonymous visitors may INSERT only; nobody but service_role can read.
-- Values are constrained so the open insert path can't be used to stuff
-- arbitrary data. No user ids, IPs or video URLs are stored.

create table if not exists public.guest_page_views (
  id         bigserial primary key,
  kind       text not null check (kind in ('view', 'store_ios', 'store_android')),
  src        text not null default 'unknown' check (src in ('qr', 'share', 'unknown')),
  lang       text check (lang is null or char_length(lang) <= 5),
  created_at timestamptz not null default now()
);

create index if not exists guest_page_views_created_at_idx on public.guest_page_views(created_at);

alter table public.guest_page_views enable row level security;

drop policy if exists "anon_insert_guest_page_views" on public.guest_page_views;
create policy "anon_insert_guest_page_views"
  on public.guest_page_views for insert to anon, authenticated
  with check (true);

grant insert on public.guest_page_views to anon, authenticated;
grant usage, select on sequence public.guest_page_views_id_seq to anon, authenticated;
