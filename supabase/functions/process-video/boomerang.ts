/**
 * Boomerang with a soft turnaround.
 *
 * Cloudinary's plain `e_boomerang` flips direction at full speed, which looks
 * like a hard bounce on a spinning 360 shot. Here the end of the forward pass
 * is slowed down in steps before `e_boomerang` mirrors the whole clip, so the
 * way back speeds up along the same curve.
 */

const OUTPUT_FPS = 30;

// Cutting on a constant frame rate keeps the cuts on frame boundaries even when
// the phone recorded with a variable rate. It has to differ from OUTPUT_FPS:
// Cloudinary drops a repeated fps_30, and the final one is essential (below).
const CUTTING_FPS = 60;

// Final stretch of the forward pass, in playback order. `share` is the slice's
// part of the ramp; each `rates` entry becomes one e_accelerate. Cloudinary
// clamps e_accelerate at -50 (half speed), so slower slices chain two of them.
const RAMP_STEPS: { share: number; rates: number[] }[] = [
  { share: 0.35, rates: [-25] }, //        0.75x
  { share: 0.3, rates: [-50] }, //         0.5x
  { share: 0.2, rates: [-50, -25] }, //    0.375x
  { share: 0.15, rates: [-50, -50] }, //   0.25x
];

// Measured on Cloudinary: joining the slices pads the forward pass by this much.
const JOIN_PADDING_FRAMES = 7;

const MAX_RAMP_SECONDS = 1.2;
const MAX_RAMP_SHARE = 0.35;

export const PLAIN_BOOMERANG = 'e_boomerang';

function speedOf(rates: number[]): number {
  return rates.reduce((speed, rate) => speed * (1 + rate / 100), 1);
}

// Cutting between two frames makes Cloudinary hold the slice's first frame for
// the gap, stretched by the slowdown (a visible hiccup). Cut just before one.
function cutAt(frame: number): string {
  return String(Math.max(0, Number((frame / OUTPUT_FPS - 0.003).toFixed(3))));
}

export function buildBoomerangEffect(publicId: string, duration: number): string {
  if (!Number.isFinite(duration) || duration < 1) return PLAIN_BOOMERANG;

  const layerRef = publicId.replace(/\//g, ':');
  const totalFrames = Math.floor(duration * OUTPUT_FPS);
  const rampFrames = Math.round(Math.min(MAX_RAMP_SECONDS, duration * MAX_RAMP_SHARE) * OUTPUT_FPS);

  let start = totalFrames - rampFrames;
  let shareSoFar = 0;
  const slices = RAMP_STEPS.map(({ share, rates }) => {
    shareSoFar += share;
    const end = totalFrames - rampFrames + Math.round(rampFrames * shareSoFar);
    const slice = { start, end, rates };
    start = end;
    return slice;
  });

  // Slowing down makes the clip longer. Skip the same amount at the start so
  // the result still lasts 2x the recording, which the music is cut to.
  const addedFrames = Math.round(
    slices.reduce((sum, s) => sum + (s.end - s.start) * (1 / speedOf(s.rates) - 1), JOIN_PADDING_FRAMES),
  );

  const parts = [
    `fps_${CUTTING_FPS}`,
    `so_${cutAt(addedFrames)},eo_${cutAt(totalFrames - rampFrames)}`,
  ];

  for (const { start, end, rates } of slices) {
    parts.push(
      `fl_splice,l_video:${layerRef}`,
      `fps_${CUTTING_FPS}`,
      `so_${cutAt(start)},eo_${cutAt(end)}`,
      ...rates.map((rate) => `e_accelerate:${rate}`),
      'fl_layer_apply',
    );
  }

  // e_accelerate leaves uneven frame timing, and e_boomerang reverses frames
  // without reversing their timing: without a constant frame rate here, the way
  // back starts at full speed and the slow part lands at the end of the video.
  return [...parts, `fps_${OUTPUT_FPS}`, PLAIN_BOOMERANG].join('/');
}
