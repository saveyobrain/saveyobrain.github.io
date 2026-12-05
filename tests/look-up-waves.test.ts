import { describe, expect, it } from "vitest";
import { shieldLayers } from "../src/games/look-up/shieldLayers";
import { answerMode, hazardSpawnBlocked, shieldSpawnCount, waveConfig } from "../src/games/look-up/waves";

describe("look-up lives and hazard cap", () => {

  it("uses four choices on Easy, Normal, and Hard, and a typed divisor on Hardcore", () => {
    expect(answerMode("easy")).toBe("choices");
    expect(answerMode("normal")).toBe("choices");
    expect(answerMode("hard")).toBe("choices");
    expect(answerMode("custom")).toBe("choices");
    expect(answerMode("hardcore")).toBe("entry");
  });

  it("opens wave 1 wide enough for a clean break and a shard split", () => {
    for (const difficulty of ["easy", "normal", "hard", "hardcore"] as const) {
      const cfg = waveConfig(1, difficulty);
      expect(cfg.maxValue).toBeGreaterThanOrEqual(24);
      expect(cfg.minValue).toBeLessThanOrEqual(8);
    }
  });

  it("stacks shield frames toward the viewer, one per 25%", () => {
    expect(shieldLayers(0)).toEqual([]);
    expect(shieldLayers(-10)).toEqual([]);
    const one = shieldLayers(25);
    expect(one).toHaveLength(1);
    expect(one[0].depth).toBe(0);
    expect(one[0].alpha).toBeLessThan(0.5);
    const two = shieldLayers(50);
    expect(two).toHaveLength(2);
    expect(two[1].depth).toBe(1);
    expect(two[1].alpha).toBeGreaterThan(two[0].alpha);
    expect(two[1].bright).toBeGreaterThan(two[0].bright);
    expect(shieldLayers(1)).toHaveLength(1);
    expect(shieldLayers(26)).toHaveLength(2);
    expect(shieldLayers(150)).toHaveLength(6);
    expect(shieldLayers(400)).toHaveLength(6);
    const full = shieldLayers(150);
    expect(full[0].depth).toBe(0);
    expect(full[5].depth).toBe(5);
    expect(full[5].bright).toBe(1);
    expect(full[5].alpha).toBeGreaterThan(full[0].alpha);
  });

  it("offers more shields as the waves go on", () => {
    expect(shieldSpawnCount(1)).toBe(1);
    expect(shieldSpawnCount(2)).toBe(1);
    expect(shieldSpawnCount(3)).toBe(1);
    expect(shieldSpawnCount(4)).toBe(2);
    expect(shieldSpawnCount(6)).toBe(2);
    expect(shieldSpawnCount(7)).toBe(3);
    expect(shieldSpawnCount(9)).toBe(3);
    expect(shieldSpawnCount(10)).toBe(4);
    expect(shieldSpawnCount(18)).toBe(4);
    expect(shieldSpawnCount(0)).toBe(1);
  });

  it("stops new asteroids once six hazards are in play", () => {
    expect(hazardSpawnBlocked(5)).toBe(false);
    expect(hazardSpawnBlocked(6)).toBe(true);
    expect(hazardSpawnBlocked(7)).toBe(true);
  });
});
