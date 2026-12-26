import type { Difficulty } from "../../core/difficulty";
import type { Rng } from "../../core/math/rng";
import { GOODS, type GoodId } from "./goods";

/** Warehouse Math uses Easy, Normal, and Hard. Other saved values map onto those. */
export type WarehouseDifficulty = "easy" | "normal" | "hard";

export interface BoxState {
  id: string;
  good: GoodId;
  amount: number;
}

export interface LineState {
  good: GoodId;
  need: number;
  loaded: number;
}

export interface WarehouseOrder {
  lines: LineState[];
  boxes: BoxState[];
}

export type LoadFail = "missing" | "wrong" | "over";

export function warehouseDifficulty(value: Difficulty): WarehouseDifficulty {
  if (value === "easy") return "easy";
  if (value === "hard" || value === "hardcore") return "hard";
  return "normal";
}

export function remainingNeed(line: LineState): number {
  return line.need - line.loaded;
}

export function isOrderComplete(order: WarehouseOrder): boolean {
  return order.lines.every((line) => remainingNeed(line) === 0);
}

export function amountsFor(order: WarehouseOrder, good: GoodId): number[] {
  return order.boxes.filter((b) => b.good === good).map((b) => b.amount);
}

/** True when some subset of amounts adds up to target. Amounts stay small. */
export function canSum(amounts: readonly number[], target: number): boolean {
  if (target < 0) return false;
  if (target === 0) return true;
  const reachable = new Set<number>([0]);
  for (const amount of amounts) {
    if (amount <= 0 || amount > target) continue;
    for (const sum of [...reachable]) {
      const next = sum + amount;
      if (next <= target) reachable.add(next);
    }
  }
  return reachable.has(target);
}

export function orderIsSolvable(order: WarehouseOrder): boolean {
  return order.lines.every((line) => canSum(amountsFor(order, line.good), remainingNeed(line)));
}

export function tryLoad(
  order: WarehouseOrder,
  boxId: string,
): { ok: true; order: WarehouseOrder } | { ok: false; reason: LoadFail } {
  const box = order.boxes.find((b) => b.id === boxId);
  if (!box) return { ok: false, reason: "missing" };
  const line = order.lines.find((l) => l.good === box.good);
  if (!line) return { ok: false, reason: "wrong" };
  if (box.amount > remainingNeed(line)) return { ok: false, reason: "over" };
  const next: WarehouseOrder = {
    lines: order.lines.map((l) =>
      l.good === box.good ? { ...l, loaded: l.loaded + box.amount } : { ...l },
    ),
    boxes: order.boxes.filter((b) => b.id !== boxId),
  };
  return { ok: true, order: next };
}

function pickGoods(rng: Rng, count: number, avoid: readonly GoodId[]): GoodId[] {
  const preferred = GOODS.filter((g) => !avoid.includes(g));
  const pool = preferred.length >= count ? [...preferred] : [...GOODS];
  return rng.shuffle(pool).slice(0, count);
}

function allowedSizes(diff: WarehouseDifficulty, level: number): number[] {
  if (diff === "easy") {
    return level >= 6 ? [5, 10, 15, 20] : [5, 10, 15];
  }
  if (diff === "normal") {
    const max = Math.min(24, 6 + Math.floor(level * 1.4));
    return Array.from({ length: max }, (_, i) => i + 1);
  }
  const min = 8 + Math.min(12, Math.floor(level / 2));
  const max = 28 + Math.min(32, level * 2);
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

function goodCount(diff: WarehouseDifficulty, level: number): number {
  if (diff === "easy") return level >= 4 ? 2 : 1;
  if (diff === "normal") {
    if (level >= 7) return 3;
    if (level >= 3) return 2;
    return 1;
  }
  if (level >= 6) return 4;
  if (level >= 3) return 3;
  return 2;
}

function targetFor(diff: WarehouseDifficulty, level: number, rng: Rng, sizes: readonly number[]): number {
  if (diff === "easy") {
    const min = 2;
    const max = Math.min(8, 3 + Math.floor((level - 1) / 2));
    return rng.int(min, max) * 10;
  }
  const minNeed = sizes[0] * 2;
  if (diff === "normal") {
    const maxNeed = Math.min(60, 12 + level * 3);
    return rng.int(Math.max(minNeed, 8), Math.max(minNeed, maxNeed));
  }
  const maxNeed = Math.min(180, 48 + level * 8);
  return rng.int(Math.max(minNeed, 36), Math.max(minNeed, maxNeed));
}

function partition(target: number, sizes: readonly number[], minParts: number, rng: Rng): number[] {
  for (let attempt = 0; attempt < 80; attempt++) {
    const parts: number[] = [];
    let left = target;
    while (left > 0) {
      const options = sizes.filter((s) => s <= left);
      if (options.length === 0) break;
      const pick = rng.pick(options);
      parts.push(pick);
      left -= pick;
      if (parts.length > 8) break;
    }
    if (left === 0 && parts.length >= minParts && parts.length <= 6) return parts;
  }
  const fallback: number[] = [];
  let left = target;
  const small = sizes[0];
  while (left > 0) {
    const fit = [...sizes].reverse().find((s) => s <= left) ?? small;
    const use = fit <= left ? fit : left;
    fallback.push(use);
    left -= use;
  }
  return fallback;
}

function extraCount(diff: WarehouseDifficulty, level: number): number {
  if (diff === "easy") return 2;
  if (diff === "normal") return Math.min(4, 2 + Math.floor(level / 3));
  return Math.min(6, 3 + Math.floor(level / 2));
}

function decoyCount(diff: WarehouseDifficulty, level: number): number {
  if (diff === "easy") return 2;
  if (diff === "normal") return Math.min(4, 2 + Math.floor((level - 1) / 2));
  return Math.min(6, 3 + Math.floor(level / 2));
}

let boxSeq = 1;

function makeBox(good: GoodId, amount: number): BoxState {
  return { id: `box-${boxSeq++}`, good, amount };
}

export function resetBoxIds(): void {
  boxSeq = 1;
}

/** Add boxes so every unfinished line can still be filled exactly. */
export function ensureSolvable(order: WarehouseOrder, rng: Rng, sizes: readonly number[]): WarehouseOrder {
  const boxes = [...order.boxes];
  for (const line of order.lines) {
    const left = remainingNeed(line);
    if (left <= 0) continue;
    if (canSum(amountsFor({ ...order, boxes }, line.good), left)) continue;
    const parts = partition(left, sizes, left >= sizes[0] * 2 ? 2 : 1, rng);
    for (const amount of parts) boxes.push(makeBox(line.good, amount));
  }
  return { lines: order.lines.map((l) => ({ ...l })), boxes };
}

/** Orders in a level: 2 at the start, then one more every two levels, up to 5. */
export function ordersForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return Math.min(5, 2 + Math.floor((n - 1) / 2));
}

export function generateOrder(
  level: number,
  difficulty: WarehouseDifficulty,
  rng: Rng,
  previousGoods: readonly GoodId[] = [],
): WarehouseOrder {
  const sizes = allowedSizes(difficulty, level);
  const count = goodCount(difficulty, level);
  const goods = pickGoods(rng, count, previousGoods);
  const lines: LineState[] = goods.map((good) => ({
    good,
    need: targetFor(difficulty, level, rng, sizes),
    loaded: 0,
  }));
  const boxes: BoxState[] = [];
  for (const line of lines) {
    const parts = partition(line.need, sizes, 2, rng);
    for (const amount of parts) boxes.push(makeBox(line.good, amount));
    const extras = extraCount(difficulty, level);
    for (let i = 0; i < extras; i++) {
      const fit = sizes.filter((s) => s <= line.need);
      boxes.push(makeBox(line.good, rng.pick(fit.length > 0 ? fit : sizes)));
    }
  }
  const decoyGoods = GOODS.filter((g) => !goods.includes(g));
  const decoys = decoyCount(difficulty, level);
  for (let i = 0; i < decoys && decoyGoods.length > 0; i++) {
    boxes.push(makeBox(rng.pick(decoyGoods), rng.pick(sizes)));
  }
  rng.shuffle(boxes);
  return ensureSolvable({ lines, boxes }, rng, sizes);
}

export function sizesFor(difficulty: WarehouseDifficulty, level: number): number[] {
  return allowedSizes(difficulty, level);
}

/** Pixel edge length. Bigger numbers get bigger boxes, with a readable cap. */
export function boxPixelSize(amount: number, maxAmount: number): number {
  const t = maxAmount <= 1 ? 0 : Math.min(1, (amount - 1) / Math.max(1, maxAmount - 1));
  return Math.round(64 + t * 40);
}
