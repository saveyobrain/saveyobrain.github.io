import type { Difficulty } from "../../core/difficulty";
import type { Rng } from "../../core/math/rng";

/** All positive divisors of n, ascending. */
export function allDivisors(n: number): number[] {
  if (!Number.isInteger(n) || n < 1) return [];
  const small: number[] = [];
  const large: number[] = [];
  for (let d = 1; d * d <= n; d++) {
    if (n % d !== 0) continue;
    small.push(d);
    if (d * d !== n) large.push(n / d);
  }
  return small.concat(large.reverse());
}

/**
 * Proper split divisors for Look UP: greater than 1 and less than N.
 * Never includes 1 (trivial) or N (self-divide that would label children 1).
 */
export function splitDivisors(n: number): number[] {
  return allDivisors(n).filter((d) => d > 1 && d < n);
}

/** True when the body cannot be split further and burns with no damage. */
export function burnsHarmlessly(n: number): boolean {
  return Number.isInteger(n) && n >= 2 && splitDivisors(n).length === 0;
}

/** Valid player pick: D divides N, D > 1, D < N. */
export function isValidSplit(n: number, d: number): boolean {
  return Number.isInteger(n) && Number.isInteger(d) && d > 1 && d < n && n % d === 0;
}

export type SplitResult =
  | { ok: false; reason: "invalid" }
  | { ok: true; children: number[] };

/**
 * On a valid hit: split into D children each labeled N/D.
 * Child labels are always ≥ 2 when the split is valid.
 */
export function applySplit(n: number, d: number): SplitResult {
  if (!isValidSplit(n, d)) return { ok: false, reason: "invalid" };
  const label = n / d;
  return { ok: true, children: Array.from({ length: d }, () => label) };
}

/** Score for clearing a fragment that burns harmlessly. */
export function burnScore(n: number): number {
  return Math.max(1, Math.floor(n / 2));
}

/** Score for a successful split (scales with how many pieces you create). */
export function splitScore(n: number, d: number): number {
  return Math.max(1, d + Math.floor(Math.log2(Math.max(2, n))));
}

/** The pieces from this divisor all burn (each label is prime or 2). */
export function clearsWithoutShards(n: number, d: number): boolean {
  return isValidSplit(n, d) && burnsHarmlessly(n / d);
}

/** The pieces from this divisor are still composite, so shards remain. */
export function leavesShards(n: number, d: number): boolean {
  return isValidSplit(n, d) && !burnsHarmlessly(n / d);
}

/**
 * True when N has both a one-shot burn divisor and a divisor that leaves shards.
 * Those are the numbers the choice buttons are built for.
 */
export function hasChoiceMix(n: number): boolean {
  const real = splitDivisors(n);
  return real.some((d) => burnsHarmlessly(n / d)) && real.some((d) => !burnsHarmlessly(n / d));
}

/**
 * Four choices for Easy, Normal, and Hard: exactly one divisor that burns the
 * pieces in one shot, one or two divisors that leave smaller shards, and one
 * or two non-divisors. Never includes 1 or N.
 *
 * A number with no shard-leaving divisor still gets one clean break and the
 * rest wrong, so the panel can fill. Spawns use `hasChoiceMix` and avoid that.
 */
export function choiceOptions(n: number, count: number, rng: Rng): number[] {
  const real = splitDivisors(n);
  const clean = real.filter((d) => burnsHarmlessly(n / d));
  const shards = real.filter((d) => !burnsHarmlessly(n / d));
  if (clean.length === 0 || count < 1) return [];

  const used = new Set<number>([1, n]);
  const options: number[] = [];
  const cleanPick = rng.pick(clean);
  options.push(cleanPick);
  used.add(cleanPick);

  // Leave at least one slot for a wrong answer whenever the set has room.
  const roomForShards = Math.max(0, count - 2);
  let shardTake = 0;
  if (shards.length > 0 && roomForShards > 0) {
    const wantTwo = shards.length >= 2 && roomForShards >= 2 && rng.chance(0.5);
    shardTake = Math.min(shards.length, wantTwo ? 2 : 1, roomForShards);
  }
  for (const d of rng.shuffle([...shards]).slice(0, shardTake)) {
    options.push(d);
    used.add(d);
  }

  const decoyPool: number[] = [];
  for (const d of real) {
    for (const delta of [-2, -1, 1, 2, 3]) {
      const v = d + delta;
      if (v > 1 && v < n && !used.has(v) && n % v !== 0) decoyPool.push(v);
    }
  }
  const root = Math.max(2, Math.floor(Math.sqrt(n)));
  for (let v = root - 3; v <= root + 4; v++) {
    if (v > 1 && v < n && !used.has(v) && n % v !== 0) decoyPool.push(v);
  }
  for (let v = 2; v < n && decoyPool.length < count * 6; v++) {
    if (!used.has(v) && n % v !== 0) decoyPool.push(v);
  }

  rng.shuffle(decoyPool);
  for (const decoy of decoyPool) {
    if (options.length >= count) break;
    if (used.has(decoy)) continue;
    used.add(decoy);
    options.push(decoy);
  }
  for (let v = 2; v < n && options.length < count; v++) {
    if (used.has(v) || n % v === 0) continue;
    used.add(v);
    options.push(v);
  }
  for (let v = n + 1; options.length < count && v < n + 24; v++) {
    if (used.has(v)) continue;
    used.add(v);
    options.push(v);
  }

  return rng.shuffle(options.slice(0, count));
}

/** Station health, full. A repair cannot raise it past this. */
export const HEALTH_MAX = 100;
/** Health at or below this paints the HUD as critical. */
export const HEALTH_CRITICAL = 25;
/** One solved repair pickup. Leftover above the cap is not stored. */
export const HEAL_PERCENT = 25;
/** Score for a repair that actually restored health. Same as the old life pickup. */
export const HEAL_SCORE = 15;
/** One solved shield pickup. */
export const SHIELD_GAIN = 25;
/** Shield percent cannot rise past this. */
export const SHIELD_MAX = 150;
/** Score for a shield that actually added percent. */
export const SHIELD_SCORE = 25;

/**
 * Share of an asteroid's number dealt as health percent.
 * Custom matches Normal. Rounded to the nearest percent, and at least 1.
 */
const DAMAGE_RATE: Record<Difficulty, number> = {
  easy: 0.25,
  normal: 0.5,
  hard: 0.75,
  hardcore: 1,
  custom: 0.5,
};

export function asteroidDamage(label: number, difficulty: Difficulty): number {
  const rate = DAMAGE_RATE[difficulty] ?? DAMAGE_RATE.normal;
  return Math.max(1, Math.round(Math.max(0, label) * rate));
}

/**
 * Station hit. Shield percent is spent first. Leftover damage hits health.
 * `absorbed` means the shield soaked the whole hit. Score does not change here.
 */
export function applyStationDamage(
  health: number,
  shield: number,
  damage: number,
): { health: number; shield: number; absorbed: boolean } {
  const dmg = Math.max(0, damage);
  const soaked = Math.min(Math.max(0, shield), dmg);
  const spill = dmg - soaked;
  return {
    health: Math.max(0, health - spill),
    shield: Math.max(0, shield - soaked),
    absorbed: spill === 0 && dmg > 0,
  };
}

/** True while the station is short of full health, so a repair may spawn. */
export function needsRepair(health: number): boolean {
  return health < HEALTH_MAX;
}

/**
 * Totals after collecting a repair or a shield.
 * A shield adds 25% up to 150%. A repair adds 25% health up to 100%.
 * At the cap the pickup is removed and adds nothing, including no score.
 */
export function pickupReward(
  kind: "life" | "shield",
  health: number,
  shield: number,
): { health: number; shield: number; score: number } {
  if (kind === "shield") {
    if (shield >= SHIELD_MAX) return { health, shield, score: 0 };
    return { health, shield: Math.min(SHIELD_MAX, shield + SHIELD_GAIN), score: SHIELD_SCORE };
  }
  if (health >= HEALTH_MAX) return { health, shield, score: 0 };
  return { health: Math.min(HEALTH_MAX, health + HEAL_PERCENT), shield, score: HEAL_SCORE };
}

/** Spawn values that have a clean break and at least one shard-leaving split. */
export function pickComposite(rng: Rng, min: number, max: number): number {
  const lo = Math.max(4, min);
  const hi = Math.max(lo, max);
  for (let attempt = 0; attempt < 80; attempt++) {
    const n = rng.int(lo, hi);
    if (hasChoiceMix(n)) return n;
  }
  const fallbacks = [8, 12, 16, 18, 20, 24, 27, 28, 30, 32, 36, 40, 42, 44, 45, 48, 50, 54, 56, 60, 63, 64, 72, 75, 80, 81, 84, 90, 96, 100, 108, 120];
  const inRange = fallbacks.filter((n) => n >= lo && n <= hi);
  if (inRange.length > 0) return rng.pick(inRange);
  const above = fallbacks.find((n) => n >= lo);
  return above ?? fallbacks[fallbacks.length - 1];
}
