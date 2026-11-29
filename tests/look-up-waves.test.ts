import { describe, expect, it } from "vitest";
import { shieldLayers } from "../src/games/look-up/shieldLayers";
import { answerMode, hazardSpawnBlocked, lifeCap, shieldSpawnCount, waveConfig } from "../src/games/look-up/waves";

describe("look-up lives and hazard cap", () => {
  it("caps lives by wave", () => {
    expect(lifeCap(1)).toBe(3);
    expect(lifeCap(3)).toBe(3);
    expect(lifeCap(4)).toBe(4);
    expect(lifeCap(6)).toBe(4);
    expect(lifeCap(7)).toBe(5);
    expect(lifeCap(9)).toBe(5);
    expect(lifeCap(10)).toBe(5);
    expect(lifeCap(11)).toBe(6);
    expect(lifeCap(12)).toBe(6);
    expect(lifeCap(0)).toBe(3);
  });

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

  it("stacks the station wireframe as the shield count grows", () => {
    expect(shieldLayers(0)).toEqual([]);
    expect(shieldLayers(1)).toEqual([{ bright: false, thick: false }]);
    expect(shieldLayers(2)).toEqual([{ bright: false, thick: true }]);
    expect(shieldLayers(3)).toEqual([
      { bright: false, thick: true },
      { bright: true, thick: false },
    ]);
    expect(shieldLayers(4)).toEqual([
      { bright: false, thick: true },
      { bright: true, thick: false },
      { bright: false, thick: false },
    ]);
    expect(shieldLayers(5)).toEqual([
      { bright: false, thick: true },
      { bright: true, thick: false },
      { bright: false, thick: true },
    ]);
    expect(shieldLayers(6)).toEqual([
      { bright: false, thick: true },
      { bright: true, thick: false },
      { bright: false, thick: true },
      { bright: false, thick: false },
    ]);
    expect(shieldLayers(7)[3]).toEqual({ bright: false, thick: true });
    expect(shieldLayers(8)).toHaveLength(5);
    expect(shieldLayers(8)[4]).toEqual({ bright: false, thick: false });
    expect(shieldLayers(9)[4]).toEqual({ bright: false, thick: true });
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
