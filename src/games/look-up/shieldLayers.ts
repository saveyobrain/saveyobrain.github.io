/** One wireframe shell around the station. Outer shells are added as the count grows. */
export interface ShieldLayer {
  /** The shell added at 3 charges. Later shells stay mint. */
  bright: boolean;
  /** A second, slightly larger stroke of the same shell. */
  thick: boolean;
}

/**
 * How the station wireframe stacks.
 * 1 thin mint, 2 that frame thickens, 3 a thin bright-green shell,
 * then each new shell is added thin and thickened on the next charge.
 */
export function shieldLayers(count: number): ShieldLayer[] {
  const n = Math.max(0, Math.floor(count));
  if (n <= 0) return [];
  const layers: ShieldLayer[] = [{ bright: false, thick: n >= 2 }];
  if (n < 3) return layers;
  layers.push({ bright: true, thick: false });
  let extra = n - 3;
  while (extra > 0) {
    layers.push({ bright: false, thick: false });
    extra -= 1;
    if (extra > 0) {
      layers[layers.length - 1].thick = true;
      extra -= 1;
    }
  }
  return layers;
}
