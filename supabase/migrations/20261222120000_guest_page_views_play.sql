-- ===========================================================
-- SpinShot 360 — Guest landing page: count video plays
-- ===========================================================
-- docs/v.html now logs one 'play' row the first time a guest starts the
-- video, so we can compare visits with real playback (view -> play -> store).
alter table public.guest_page_views drop constraint if exists guest_page_views_kind_check;
alter table public.guest_page_views add constraint guest_page_views_kind_check
  check (kind in ('view', 'play', 'store_ios', 'store_android'));
