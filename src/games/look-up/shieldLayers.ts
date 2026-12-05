/** One station wireframe. Higher depth sits closer to the viewer, in front of the first layer. */
export interface ShieldLayer {
  /** 0 is the first layer. Later layers are in front of it. */
  depth: number;
  /** Drawn more transparent on the first layer, then brighter. */
  alpha: number;
  /** 0 is mint. 1 is bright green. */
  bright: number;
}

/** Each shield pickup. Six of these fill the 150% cap. */
export const SHIELD_STEP = 25;
export const SHIELD_MAX = 150;

const LOOK: { alpha: number; bright: number }[] = [
  { alpha: 0.32, bright: 0 },
  { alpha: 0.5, bright: 0.28 },
  { alpha: 0.64, bright: 0.48 },
  { alpha: 0.76, bright: 0.66 },
  { alpha: 0.88, bright: 0.84 },
  { alpha: 0.97, bright: 1 },
];

/**
 * Wireframe layers for a shield percent.
 * 1–25% is one transparent mint frame. Each further 25% adds a brighter frame
 * in front of that one, up to six layers at 150%.
 */
export function shieldLayers(percent: number): ShieldLayer[] {
  if (!(percent > 0)) return [];
  const count = Math.min(LOOK.length, Math.ceil(percent / SHIELD_STEP));
  return LOOK.slice(0, count).map((look, depth) => ({ depth, alpha: look.alpha, bright: look.bright }));
}
