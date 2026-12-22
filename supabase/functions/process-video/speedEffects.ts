import { buildMirroredEffect, OUTPUT_FPS, PLAIN_BOOMERANG, type RampStep } from './boomerang.ts';

// Output length / recording length. Keep in sync with the app's
// services/videoEffectsService.ts, which decides how long to record.
export const CINEMATIC_MULTIPLIER = 3;
export const HYPE_MULTIPLIER = 1.6;

// Cinematic: the second half of the recording plays in slow motion.
const CINEMATIC_RAMP_SHARE = 0.5;
const CINEMATIC_STEPS: RampStep[] = [
  { share: 0.25, rates: [-25] }, //       0.75x
  { share: 0.65, rates: [-50] }, //       0.5x
  { share: 0.1, rates: [-50, -50] }, //   0.25x, softens the turnaround
];

// Hype: the second half of the recording speeds up into the turnaround.
const HYPE_RAMP_SHARE = 0.51;
const HYPE_STEPS: RampStep[] = [
  { share: 0.2, rates: [25] }, //   1.25x
  { share: 0.3, rates: [50] }, //   1.5x
  { share: 0.5, rates: [100] }, //  2x
];

function build(
  publicId: string,
  duration: number,
  targetSeconds: number,
  steps: RampStep[],
  rampShare: number,
): string {
  if (!Number.isFinite(duration) || duration < 1) return PLAIN_BOOMERANG;
  const targetFrames = Math.round(targetSeconds * OUTPUT_FPS);
  return buildMirroredEffect(publicId, duration, targetFrames, steps, duration * rampShare);
}

export function buildCinematicEffect(publicId: string, duration: number, targetSeconds: number): string {
  return build(publicId, duration, targetSeconds, CINEMATIC_STEPS, CINEMATIC_RAMP_SHARE);
}

export function buildHypeEffect(publicId: string, duration: number, targetSeconds: number): string {
  return build(publicId, duration, targetSeconds, HYPE_STEPS, HYPE_RAMP_SHARE);
}
