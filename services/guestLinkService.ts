/**
 * SpinShot 360 — Guest landing link
 * Guests scan a QR / open a shared link. Instead of the raw video file, they
 * land on a branded page (docs/v.html on GitHub Pages) that plays the video
 * and invites them to get the app — the main organic acquisition loop.
 */

const GUEST_PAGE = 'https://luizproenca.github.io/SpinShot/v.html';

// src tells the page how the guest arrived ('qr' = scanned, 'share' = a link
// someone sent), so the visit tracker can compare the two channels.
export function buildGuestUrl(
  videoUrl: string | undefined | null,
  src: 'qr' | 'share' = 'share',
): string {
  if (!videoUrl || !/^https:\/\//i.test(videoUrl)) return videoUrl ?? '';
  return `${GUEST_PAGE}?u=${encodeURIComponent(videoUrl)}&src=${src}`;
}

// The watermark is a text layer baked into the video URL by process-video
// (buildWatermarkTransformation), so the URL itself says whether this video
// carries it. More reliable than isPro: the free first event and event passes
// render clean without a subscription.
export function hasWatermark(videoUrl: string | undefined | null): boolean {
  return /l_text:[^/]*SpinShot(%20|\s)360/i.test(videoUrl ?? '');
}
