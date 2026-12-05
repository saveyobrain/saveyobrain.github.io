import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/math/rng";
import {
  allDivisors,
  applySplit,
  burnsHarmlessly,
  choiceOptions,
  clearsWithoutShards,
  hasChoiceMix,
  isValidSplit,
  leavesShards,
  HEALTH_MAX,
  SHIELD_MAX,
  applyStationDamage,
  asteroidDamage,
  pickComposite,
  pickupReward,
  splitDivisors,
} from "../src/games/look-up/math";

describe("look-up math", () => {
  it("lists divisors and proper split divisors", () => {
    expect(allDivisors(12)).toEqual([1, 2, 3, 4, 6, 12]);
    expect(splitDivisors(12)).toEqual([2, 3, 4, 6]);
    expect(splitDivisors(9)).toEqual([3]);
    expect(splitDivisors(15)).toEqual([3, 5]);
    expect(splitDivisors(7)).toEqual([]);
    expect(splitDivisors(2)).toEqual([]);
    expect(splitDivisors(4)).toEqual([2]);
  });

  it("burns odd primes and 2 (nothing left but 1 or self)", () => {
    expect(burnsHarmlessly(2)).toBe(true);
    expect(burnsHarmlessly(3)).toBe(true);
    expect(burnsHarmlessly(5)).toBe(true);
    expect(burnsHarmlessly(11)).toBe(true);
    expect(burnsHarmlessly(9)).toBe(false);
    expect(burnsHarmlessly(15)).toBe(false);
    expect(burnsHarmlessly(4)).toBe(false);
    expect(burnsHarmlessly(1)).toBe(false);
  });

  it("accepts valid splits and rejects 1 / self / non-divisors", () => {
    expect(isValidSplit(12, 2)).toBe(true);
    expect(isValidSplit(12, 1)).toBe(false);
    expect(isValidSplit(12, 12)).toBe(false);
    expect(isValidSplit(12, 5)).toBe(false);
    expect(isValidSplit(9, 3)).toBe(true);
  });

  it("splits into D children labeled N/D and never emits 1", () => {
    expect(applySplit(12, 3)).toEqual({ ok: true, children: [4, 4, 4] });
    expect(applySplit(12, 2)).toEqual({ ok: true, children: [6, 6] });
    expect(applySplit(9, 3)).toEqual({ ok: true, children: [3, 3, 3] });
    expect(applySplit(15, 5)).toEqual({ ok: true, children: [3, 3, 3, 3, 3] });
    expect(applySplit(12, 5)).toEqual({ ok: false, reason: "invalid" });
    expect(applySplit(12, 1)).toEqual({ ok: false, reason: "invalid" });
    expect(applySplit(12, 12)).toEqual({ ok: false, reason: "invalid" });

    for (const d of splitDivisors(30)) {
      const result = applySplit(30, d);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.children).toHaveLength(d);
        expect(result.children.every((c) => c === 30 / d && c >= 2)).toBe(true);
      }
    }
  });

  it("builds four choices: one clean break, one or two shard splits, the rest wrong", () => {
    const numbers = [8, 12, 16, 18, 20, 24, 27, 30, 36, 45, 48, 60, 100];
    const shardCounts = new Set<number>();
    for (const n of numbers) {
      expect(hasChoiceMix(n)).toBe(true);
      for (let seed = 1; seed <= 24; seed++) {
        const opts = choiceOptions(n, 4, createRng(seed));
        expect(opts).toHaveLength(4);
        expect(new Set(opts).size).toBe(4);
        expect(opts.includes(1)).toBe(false);
        expect(opts.includes(n)).toBe(false);
        const clean = opts.filter((d) => clearsWithoutShards(n, d));
        const shards = opts.filter((d) => leavesShards(n, d));
        const wrong = opts.filter((d) => !isValidSplit(n, d));
        expect(clean).toHaveLength(1);
        expect(shards.length === 1 || shards.length === 2).toBe(true);
        expect(wrong).toHaveLength(4 - clean.length - shards.length);
        expect(clean.length + shards.length + wrong.length).toBe(4);
        shardCounts.add(shards.length);
      }
    }
    expect(shardCounts.has(1)).toBe(true);
    expect(shardCounts.has(2)).toBe(true);

    const primeOpts = choiceOptions(7, 4, createRng(1));
    expect(primeOpts).toEqual([]);
  });

  it("fills a semiprime with one clean break and wrong answers", () => {
    const opts = choiceOptions(15, 4, createRng(3));
    expect(opts.filter((d) => clearsWithoutShards(15, d))).toHaveLength(1);
    expect(opts.filter((d) => leavesShards(15, d))).toHaveLength(0);
    expect(opts.filter((d) => !isValidSplit(15, d))).toHaveLength(3);
  });

  it("picks numbers that have a clean break and a shard split", () => {
    const rng = createRng(7);
    for (let i = 0; i < 40; i++) {
      const n = pickComposite(rng, 4, 40);
      expect(hasChoiceMix(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(40);
    }
  });

  it("deals a share of the asteroid number, rounded, at least 1%", () => {
    expect(asteroidDamage(20, "easy")).toBe(10);
    expect(asteroidDamage(20, "normal")).toBe(20);
    expect(asteroidDamage(20, "hard")).toBe(30);
    expect(asteroidDamage(20, "hardcore")).toBe(40);
    expect(asteroidDamage(20, "custom")).toBe(20);
    expect(asteroidDamage(3, "easy")).toBe(2);
    expect(asteroidDamage(1, "hardcore")).toBe(2);
    expect(asteroidDamage(0, "normal")).toBe(1);
  });

  it("spends shield percent before health", () => {
    expect(applyStationDamage(100, 40, 25)).toEqual({ health: 100, shield: 15, absorbed: true });
    expect(applyStationDamage(100, 10, 25)).toEqual({ health: 85, shield: 0, absorbed: false });
    expect(applyStationDamage(20, 0, 25)).toEqual({ health: 0, shield: 0, absorbed: false });
    expect(applyStationDamage(100, 150, 150)).toEqual({ health: 100, shield: 0, absorbed: true });
  });

  it("grants 25% shield up to 150% and 25% health up to 100%", () => {
    expect(pickupReward("shield", 100, 0)).toEqual({ health: 100, shield: 25, score: 25 });
    expect(pickupReward("shield", 80, 140)).toEqual({ health: 80, shield: SHIELD_MAX, score: 25 });
    expect(pickupReward("shield", 80, SHIELD_MAX)).toEqual({ health: 80, shield: SHIELD_MAX, score: 0 });
    expect(pickupReward("life", 50, 0)).toEqual({ health: 75, shield: 0, score: 15 });
    expect(pickupReward("life", 90, 25)).toEqual({ health: HEALTH_MAX, shield: 25, score: 15 });
    expect(pickupReward("life", HEALTH_MAX, 0)).toEqual({ health: HEALTH_MAX, shield: 0, score: 0 });
  });

  it("lets odd composites keep splitting until primes burn", () => {
    const first = applySplit(45, 5);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.children).toEqual([9, 9, 9, 9, 9]);
    const second = applySplit(9, 3);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.children.every((c) => c === 3 && burnsHarmlessly(c))).toBe(true);
  });
});
