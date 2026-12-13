export function rms(buf: Float32Array, start = 0, end = buf.length): number {
  let sum = 0;
  for (let i = start; i < end; i++) sum += buf[i]! * buf[i]!;
  return Math.sqrt(sum / Math.max(1, end - start));
}

export const toDb = (linear: number): number => 20 * Math.log10(Math.max(linear, 1e-10));

/** Default gate sits this far above the room's noise floor when the user hasn't calibrated. */
export const DEFAULT_GATE_MARGIN_DB = 12;
/** Never gate below this — guards against a digitally silent input reading as -200 dB. */
const MIN_FLOOR_DB = -80;
const FLOOR_RISE_DB_PER_SEC = 2;

/**
 * Adaptive noise floor: drops instantly to quieter levels; rises slowly, and only while the
 * input sounds like noise (near the floor). Loud input is playing and never lifts the floor,
 * so a long strumming exercise can't gate itself out.
 */
export function nextNoiseFloor(prevFloorDb: number, levelDb: number, dtSec: number, secSinceOnset = 0): number {
  if (levelDb <= DIGITAL_SILENCE_DB) return prevFloorDb; // startup zeros / muted input aren't the room
  if (levelDb < prevFloorDb) return Math.max(MIN_FLOOR_DB, levelDb);
  // Loud but no strums for a while: the room got noisier (fan, TV), not the learner playing.
  const steadyNoise = secSinceOnset > STEADY_NOISE_SEC;
  if (levelDb > prevFloorDb + DEFAULT_GATE_MARGIN_DB && !steadyNoise) return prevFloorDb;
  return Math.min(levelDb, prevFloorDb + FLOOR_RISE_DB_PER_SEC * dtSec);
}

/** Exact zeros (or near) come from muted/initialising inputs; a live mic in a real room never reads this low. */
export const DIGITAL_SILENCE_DB = -100;
const STEADY_NOISE_SEC = 3;

export function gateDb(floorDb: number, calibratedGateDb?: number): number {
  return calibratedGateDb ?? floorDb + DEFAULT_GATE_MARGIN_DB;
}
