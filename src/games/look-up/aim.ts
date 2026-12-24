export interface AimBody {
  id: string;
  kind: "asteroid" | "shield" | "life";
  label: number;
  /** Distance to the station. Smaller is closer. */
  dist: number;
  /** False for a burning body or an asteroid that is not fully in view. */
  aimable: boolean;
}

function byClosest(a: AimBody, b: AimBody): number {
  return a.dist - b.dist;
}

function byBiggest(a: AimBody, b: AimBody): number {
  return b.label - a.label || a.dist - b.dist;
}

/**
 * First pick of a wave: the fully visible rock closest to the station.
 * A pickup is used only when no rock can be aimed.
 */
export function initialTarget(bodies: readonly AimBody[]): string | null {
  const asteroids = bodies.filter((b) => b.aimable && b.kind === "asteroid");
  const pool = asteroids.length > 0 ? asteroids : bodies.filter((b) => b.aimable);
  if (pool.length === 0) return null;
  return [...pool].sort(byClosest)[0].id;
}

/**
 * Next pick after the held target is gone: the biggest fully visible asteroid.
 * Equal numbers go to the one closer to the station. A pickup is used only
 * when no asteroid can be aimed, and then the biggest number wins.
 */
export function replacementTarget(bodies: readonly AimBody[]): string | null {
  const asteroids = bodies.filter((b) => b.aimable && b.kind === "asteroid");
  const pool = asteroids.length > 0 ? asteroids : bodies.filter((b) => b.aimable);
  if (pool.length === 0) return null;
  return [...pool].sort(byBiggest)[0].id;
}

/**
 * Keep `currentId` while that body can still be aimed.
 * A rock stays even if a closer rock or a pickup appears.
 * An auto-selected pickup yields as soon as a fully visible rock can be aimed.
 * A pickup the player chose stays until it is gone.
 * Otherwise take the first-wave pick, or the biggest-number replacement.
 */
export function stickyTarget(
  currentId: string | null,
  bodies: readonly AimBody[],
  firstPick: boolean,
  manual = false,
): string | null {
  const current = currentId ? bodies.find((b) => b.id === currentId && b.aimable) : undefined;
  const asteroidReady = bodies.some((b) => b.aimable && b.kind === "asteroid");
  if (current && (manual || current.kind === "asteroid" || !asteroidReady)) return current.id;
  return firstPick ? initialTarget(bodies) : replacementTarget(bodies);
}
