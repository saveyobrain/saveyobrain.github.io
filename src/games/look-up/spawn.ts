/** Pure Look UP playfield geometry (no Babylon), shared by the runtime and tests. */

/** Half-width of the play lane (world X). */
export const PLAYFIELD_HALF = 5.2;
/**
 * World Y where rocks meet the station. The deck billboard is placed so its
 * top metal lip sits on this line and the rest of the hull falls below the view.
 * Lowered so the deck shows about 30% less of the screen than the previous lip.
 */
export const IMPACT_Y = 0.92;
/** Minimum centre distance so one rock's badge does not cover another. */
export const MIN_SEPARATION = 2.55;
/**
 * Wider gap for split shards. 36 ÷ 3, 36 ÷ 4, and 36 ÷ 6 drop 3, 4, or 6
 * full-size rocks; a tighter ring lets those pieces cover each other.
 */
export const SPLIT_SEPARATION = 3.45;
/**
 * Clearance past the frustum edge. Covers the largest rock (≈1.45 world units
 * from centre, plus the selected-scale bump) so a rock is fully hidden at spawn,
 * while keeping it close enough to start showing within about a second.
 */
export const FRUSTUM_MARGIN = 1.6;

export interface ApproachSpawn {
  x: number;
  y: number;
  z: number;
  /** Deck aim point — rock drifts toward (targetX, IMPACT_Y). */
  targetX: number;
}

/** Live frustum half-extents at the play plane (z≈0), from the game camera. */
export interface PlayFrustum {
  halfW: number;
  halfH: number;
  /** World Y of the camera aim / frustum center. */
  centerY: number;
}

/** Frustum at the z=0 plane for a camera `distance` away with vertical `fov` (radians). */
export function frustumAtPlane(distance: number, fov: number, aspect: number, centerY: number): PlayFrustum {
  const halfH = distance * Math.tan(fov * 0.5);
  return { halfW: halfH * Math.max(0.5, aspect), halfH, centerY };
}

export function isInsideFrustum(p: { x: number; y: number }, f: PlayFrustum, pad = 0): boolean {
  return Math.abs(p.x) <= f.halfW + pad && Math.abs(p.y - f.centerY) <= f.halfH + pad;
}

type ApproachKind = "top" | "left" | "right" | "cornerL" | "cornerR";

/**
 * Spawn just outside the live frustum on the top edge, a side, or a top corner,
 * then drift into view toward a deck aim point. Never inside the visible rectangle.
 */
export function pickApproachSpawn(
  rng: { next(): number; pick<T>(items: readonly T[]): T },
  frustum: PlayFrustum,
): ApproachSpawn {
  const top = frustum.centerY + frustum.halfH;
  const edgeX = frustum.halfW + FRUSTUM_MARGIN;
  const spawnTop = top + FRUSTUM_MARGIN;
  // Side entries stay in the upper part of the frame so they cross the sky, not the deck.
  const sideLow = Math.max(IMPACT_Y + 3, frustum.centerY - frustum.halfH * 0.1);
  const sideHigh = top - 1;
  const kind = rng.pick<ApproachKind>(["top", "top", "top", "left", "right", "cornerL", "cornerR"]);
  const targetX = (rng.next() * 2 - 1) * (PLAYFIELD_HALF * 0.55);
  const z = (rng.next() - 0.5) * 0.35;
  switch (kind) {
    case "top":
      return {
        x: (rng.next() * 2 - 1) * frustum.halfW * 0.8,
        y: spawnTop + rng.next() * 0.3,
        z,
        targetX,
      };
    case "left":
      return {
        x: -edgeX - rng.next() * 0.3,
        y: sideLow + rng.next() * Math.max(0, sideHigh - sideLow),
        z,
        targetX: Math.min(targetX, 0.9),
      };
    case "right":
      return {
        x: edgeX + rng.next() * 0.3,
        y: sideLow + rng.next() * Math.max(0, sideHigh - sideLow),
        z,
        targetX: Math.max(targetX, -0.9),
      };
    case "cornerL":
      return {
        x: -edgeX - rng.next() * 0.3,
        y: spawnTop + rng.next() * 0.3,
        z,
        targetX: Math.min(targetX, 0.2),
      };
    case "cornerR":
      return {
        x: edgeX + rng.next() * 0.3,
        y: spawnTop + rng.next() * 0.3,
        z,
        targetX: Math.max(targetX, -0.2),
      };
  }
}

export interface OccupiedSpot {
  x: number;
  y: number;
  targetX?: number;
}

/** True when `p` sits on top of an existing rock. */
export function tooClose(
  p: { x: number; y: number },
  others: readonly { x: number; y: number }[],
  min = MIN_SEPARATION,
): boolean {
  return others.some((o) => Math.hypot(p.x - o.x, p.y - o.y) < min);
}

/**
 * Like `pickApproachSpawn`, but retry so a new rock does not cover one already in play
 * and does not share its deck lane.
 */
export function pickSeparatedApproach(
  rng: { next(): number; pick<T>(items: readonly T[]): T },
  frustum: PlayFrustum,
  occupied: readonly OccupiedSpot[],
): ApproachSpawn {
  let fallback = pickApproachSpawn(rng, frustum);
  for (let i = 0; i < 14; i++) {
    const p = i === 0 ? fallback : pickApproachSpawn(rng, frustum);
    const clear = occupied.every((o) => {
      const apart = Math.hypot(p.x - o.x, p.y - o.y) >= MIN_SEPARATION;
      const lane = o.targetX === undefined || Math.abs(p.targetX - o.targetX) >= 1.15;
      return apart && lane;
    });
    if (clear) return p;
    fallback = p;
  }
  return fallback;
}

/** Clamp a split shard's lane X to the play column. */
export function spawnAbove(laneX: number, height: number, depth = 0): { x: number; y: number; z: number } {
  return {
    x: Math.max(-PLAYFIELD_HALF, Math.min(PLAYFIELD_HALF, laneX)),
    y: height,
    z: depth,
  };
}

/**
 * Place split shards on an arc above the break. `dy` is never negative, so a
 * child does not appear closer to the station than the rock that just split.
 */
export function splitRingOffsets(
  count: number,
  rng: { next(): number },
  radius?: number,
): { dx: number; dy: number; dz: number }[] {
  const n = Math.max(1, count);
  const span = Math.PI * 0.76;
  const step = n <= 1 ? Math.PI : span / (n - 1);
  const needed = n <= 1 ? 1.5 : SPLIT_SEPARATION / (2 * Math.sin(step / 2));
  const r0 = radius ?? Math.max(2.35, needed + 0.2);
  const jitter = (rng.next() - 0.5) * 0.18;
  const start = Math.PI * 0.12;
  const end = Math.PI * 0.88;
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const ang = Math.min(Math.PI - 0.08, Math.max(0.08, start + (end - start) * t + jitter + (rng.next() - 0.5) * 0.1));
    const rad = r0 * (0.94 + rng.next() * 0.12);
    return {
      dx: Math.cos(ang) * rad,
      dy: Math.sin(ang) * rad,
      dz: (rng.next() - 0.5) * 0.2,
    };
  });
}

/**
 * Drop a shard around the parent. Overlaps are pushed sideways or upward, never
 * down toward the station, and the result stays at or above the break.
 */
export function placeAroundBreak(
  parent: { x: number; y: number; z: number },
  offset: { dx: number; dy: number; dz: number },
  others: readonly { x: number; y: number }[],
  min = SPLIT_SEPARATION,
): { x: number; y: number; z: number } {
  let x = parent.x + offset.dx;
  let y = parent.y + Math.max(0, offset.dy);
  const limit = PLAYFIELD_HALF * 2.2;
  for (let pass = 0; pass < 8; pass++) {
    x = Math.max(-limit, Math.min(limit, x));
    for (const o of others) {
      const dx = x - o.x;
      const dy = y - o.y;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < 1e-4) {
        y += min;
        continue;
      }
      const push = min - d;
      const nx = dx / d;
      const ny = dy / d;
      let nextX = x + nx * push;
      let nextY = y + (ny > 0 ? ny * push : 0);
      const clampedX = Math.max(-limit, Math.min(limit, nextX));
      // A side wall ate the sideways push, so lift the shard instead of stacking it.
      if (ny <= 0 && Math.abs(clampedX - x) < push * 0.55) nextY += push;
      x = clampedX;
      y = Math.max(parent.y, nextY);
      const left = Math.hypot(x - o.x, y - o.y);
      if (left < min) y += min - left;
    }
  }
  if (y < parent.y) y = parent.y;
  x = Math.max(-limit, Math.min(limit, x));
  return { x, y, z: parent.z + offset.dz };
}

/**
 * Fall-speed multiplier by distance to the station.
 * Off-screen and just entering is a bit faster so a rock shows up;
 * the pace eases down as it nears the deck.
 */
export const APPROACH_FAST = 1.55;
export const APPROACH_SLOW = 0.68;
/** Distance (world units) where the fast pace is fully on. */
export const APPROACH_FAST_DIST = 11;
/** Distance where the slow pace is fully on. */
export const APPROACH_SLOW_DIST = 3.4;

export function approachSpeedScale(distToImpact: number): number {
  const dist = Math.max(0, distToImpact);
  if (dist >= APPROACH_FAST_DIST) return APPROACH_FAST;
  if (dist <= APPROACH_SLOW_DIST) return APPROACH_SLOW;
  const t = (dist - APPROACH_SLOW_DIST) / (APPROACH_FAST_DIST - APPROACH_SLOW_DIST);
  const s = t * t * (3 - 2 * t);
  return APPROACH_SLOW + (APPROACH_FAST - APPROACH_SLOW) * s;
}

/**
 * Local Z pitch so a barrel aims at world offset (dx, dy).
 * The painted barrel rests up-right. `flip` is -1 on the mirrored left mount,
 * so dx is converted into that mount's local frame.
 * Positive Z rotation decreases atan2(localX, localY), so pitch is rest − want.
 */
export function barrelPitch(
  muzzleLocalX: number,
  muzzleLocalY: number,
  dx: number,
  dy: number,
  flip: number,
): number {
  const rest = Math.atan2(muzzleLocalX, Math.max(0.05, muzzleLocalY));
  const want = Math.atan2(dx * flip, Math.max(0.2, dy));
  return Math.max(-1.2, Math.min(1.2, rest - want));
}

/**
 * Centre-to-edge of the largest asteroid, including its number badge.
 * Spawn clearance uses this so a rock starts fully hidden.
 */
export const VISIBLE_RADIUS = 1.45;

/**
 * Outer radius of the numbered circle on an asteroid, including the stroke
 * and the selected-scale bump. A rock can be hit once this circle is fully
 * inside the viewport, even if the rock body still crosses the edge.
 */
export const BADGE_RADIUS = 0.68;

/**
 * Outer radius of the numbered life heart, including stroke and selected scale.
 * The icon can be hit once this circle sits inside the viewport.
 */
export const LIFE_ICON_RADIUS = 1.22;

/**
 * Outer radius of the numbered shield icon, including stroke and selected scale.
 * The icon can be hit once this circle sits inside the viewport.
 */
export const SHIELD_ICON_RADIUS = 0.84;

export function aimRadius(kind: "asteroid" | "shield" | "life"): number {
  if (kind === "life") return LIFE_ICON_RADIUS;
  if (kind === "shield") return SHIELD_ICON_RADIUS;
  return BADGE_RADIUS;
}

export function isFullyVisible(p: { x: number; y: number }, f: PlayFrustum, radius = VISIBLE_RADIUS): boolean {
  return (
    Math.abs(p.x) + radius <= f.halfW + 1e-6 &&
    Math.abs(p.y - f.centerY) + radius <= f.halfH + 1e-6
  );
}

export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** World radius to CSS pixels at depth `z`. Matches `projectToScreen`. */
export function screenRadius(worldRadius: number, z: number, camera: CameraPose, height: number): number {
  const relZ = z - camera.z;
  const tan = Math.tan(camera.fov * 0.5);
  if (relZ <= 0.05 || tan <= 0 || height <= 0) return 0;
  return (worldRadius / relZ / tan) * (height * 0.5);
}

/** True when a screen circle overlaps a HUD pill, including `pad` pixels of gap. */
export function circleOverlapsRect(
  cx: number,
  cy: number,
  radius: number,
  rect: ScreenRect,
  pad = 0,
): boolean {
  const left = rect.left - pad;
  const top = rect.top - pad;
  const right = rect.right + pad;
  const bottom = rect.bottom + pad;
  const nearestX = Math.max(left, Math.min(cx, right));
  const nearestY = Math.max(top, Math.min(cy, bottom));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  fov: number;
}

/** Playfield point to CSS pixels. The camera looks along +Z, Y up, origin at the top-left. */
export function projectToScreen(
  p: { x: number; y: number; z: number },
  camera: CameraPose,
  width: number,
  height: number,
): { x: number; y: number } {
  const relZ = p.z - camera.z;
  const tan = Math.tan(camera.fov * 0.5);
  if (relZ <= 0.05 || tan <= 0) return { x: width / 2, y: -height };
  const aspect = width / Math.max(1, height);
  const ndcX = (p.x - camera.x) / relZ / tan / aspect;
  const ndcY = (p.y - camera.y) / relZ / tan;
  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (0.5 - ndcY * 0.5) * height,
  };
}

export type ScreenEdge = "top" | "bottom" | "left" | "right";

export interface IncomingMarker {
  x: number;
  y: number;
  /** Degrees clockwise from up, toward the rock. */
  angle: number;
  edge: ScreenEdge;
}

/** Pin a not-yet-visible rock to the viewport edge, arrow pointing at it. */
export function incomingMarker(
  screen: { x: number; y: number },
  width: number,
  height: number,
  inset = 72,
): IncomingMarker {
  const left = inset;
  const right = Math.max(left, width - inset);
  const top = inset;
  const bottom = Math.max(top, height - inset);
  const cx = width / 2;
  const cy = height / 2;
  const inside = screen.x >= left && screen.x <= right && screen.y >= top && screen.y <= bottom;
  if (inside) {
    const dLeft = screen.x - left;
    const dRight = right - screen.x;
    const dTop = screen.y - top;
    const dBottom = bottom - screen.y;
    const min = Math.min(dLeft, dRight, dTop, dBottom);
    if (min === dTop) return { x: screen.x, y: top, angle: 0, edge: "top" };
    if (min === dBottom) return { x: screen.x, y: bottom, angle: 180, edge: "bottom" };
    if (min === dLeft) return { x: left, y: screen.y, angle: -90, edge: "left" };
    return { x: right, y: screen.y, angle: 90, edge: "right" };
  }
  let dx = screen.x - cx;
  let dy = screen.y - cy;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) dy = -1;
  let t = Infinity;
  let edge: ScreenEdge = "top";
  if (dx > 0) {
    const hit = (right - cx) / dx;
    if (hit < t) {
      t = hit;
      edge = "right";
    }
  } else if (dx < 0) {
    const hit = (left - cx) / dx;
    if (hit < t) {
      t = hit;
      edge = "left";
    }
  }
  if (dy > 0) {
    const hit = (bottom - cy) / dy;
    if (hit < t) {
      t = hit;
      edge = "bottom";
    }
  } else if (dy < 0) {
    const hit = (top - cy) / dy;
    if (hit < t) {
      t = hit;
      edge = "top";
    }
  }
  if (!Number.isFinite(t) || t < 0) t = 0;
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return {
    x: Math.min(right, Math.max(left, cx + dx * t)),
    y: Math.min(bottom, Math.max(top, cy + dy * t)),
    angle,
    edge,
  };
}
