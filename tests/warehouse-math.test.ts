import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/math/rng";
import {
  canSum,
  generateOrder,
  isOrderComplete,
  ordersForLevel,
  orderIsSolvable,
  remainingNeed,
  resetBoxIds,
  tryLoad,
  warehouseDifficulty,
  type WarehouseDifficulty,
} from "../src/games/warehouse-math/orders";

const DIFFS: WarehouseDifficulty[] = ["easy", "normal", "hard"];

describe("warehouse math orders", () => {
  it("starts a level with 2 orders and rises to 5", () => {
    expect(ordersForLevel(1)).toBe(2);
    expect(ordersForLevel(2)).toBe(2);
    expect(ordersForLevel(3)).toBe(3);
    expect(ordersForLevel(4)).toBe(3);
    expect(ordersForLevel(5)).toBe(4);
    expect(ordersForLevel(6)).toBe(4);
    expect(ordersForLevel(7)).toBe(5);
    expect(ordersForLevel(12)).toBe(5);
  });

  it("maps saved difficulties onto easy, normal, and hard", () => {
    expect(warehouseDifficulty("easy")).toBe("easy");
    expect(warehouseDifficulty("normal")).toBe("normal");
    expect(warehouseDifficulty("custom")).toBe("normal");
    expect(warehouseDifficulty("hard")).toBe("hard");
    expect(warehouseDifficulty("hardcore")).toBe("hard");
  });

  it("detects exact subset sums", () => {
    expect(canSum([5, 10, 15], 20)).toBe(true);
    expect(canSum([5, 10, 15], 25)).toBe(true);
    expect(canSum([5, 10], 7)).toBe(false);
    expect(canSum([], 0)).toBe(true);
  });

  it("keeps easy boxes on multiples and totals divisible by 10", () => {
    resetBoxIds();
    for (let seed = 1; seed <= 20; seed++) {
      for (let level = 1; level <= 8; level++) {
        const order = generateOrder(level, "easy", createRng(seed * 100 + level));
        expect(orderIsSolvable(order)).toBe(true);
        for (const line of order.lines) {
          expect(line.need % 10).toBe(0);
          expect(line.loaded).toBe(0);
        }
        for (const box of order.boxes) {
          expect(box.amount % 5).toBe(0);
        }
      }
    }
  });

  it("always generates a solvable order for each difficulty", () => {
    resetBoxIds();
    for (const difficulty of DIFFS) {
      for (let level = 1; level <= 10; level++) {
        const order = generateOrder(level, difficulty, createRng(level * 17 + difficulty.length));
        expect(order.lines.length).toBeGreaterThan(0);
        expect(orderIsSolvable(order)).toBe(true);
      }
    }
  });

  it("loads a matching box and rejects overfill and wrong goods", () => {
    resetBoxIds();
    const order = generateOrder(1, "easy", createRng(42));
    const line = order.lines[0];
    const fit = order.boxes.find((b) => b.good === line.good && b.amount <= remainingNeed(line));
    expect(fit).toBeTruthy();
    const loaded = tryLoad(order, fit!.id);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.order.lines[0].loaded).toBe(fit!.amount);

    const decoy = order.boxes.find((b) => !order.lines.some((l) => l.good === b.good));
    if (decoy) {
      const wrong = tryLoad(order, decoy.id);
      expect(wrong.ok).toBe(false);
      if (!wrong.ok) expect(wrong.reason).toBe("wrong");
    }

    const oversized = {
      lines: [{ good: line.good, need: 10, loaded: 0 }],
      boxes: [{ id: "big", good: line.good, amount: 15 }],
    };
    const over = tryLoad(oversized, "big");
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.reason).toBe("over");
  });

  it("completes when every line is filled", () => {
    const order = {
      lines: [{ good: "milk" as const, need: 20, loaded: 20 }],
      boxes: [],
    };
    expect(isOrderComplete(order)).toBe(true);
  });
});
