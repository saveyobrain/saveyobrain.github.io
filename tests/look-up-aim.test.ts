import { describe, expect, it } from "vitest";
import { initialTarget, replacementTarget, stickyTarget, type AimBody } from "../src/games/look-up/aim";

function rock(id: string, label: number, dist: number, aimable = true): AimBody {
  return { id, kind: "asteroid", label, dist, aimable };
}

describe("look up aim", () => {
  it("makes the first pick the closest fully visible rock", () => {
    const bodies = [rock("far-big", 48, 9), rock("near-small", 12, 2), rock("incoming", 60, 1, false)];
    expect(initialTarget(bodies)).toBe("near-small");
    expect(stickyTarget(null, bodies, true)).toBe("near-small");
  });

  it("keeps the auto-selected target when a closer or bigger rock appears", () => {
    const held = rock("held", 18, 6);
    const bodies = [held, rock("closer", 12, 1), rock("bigger", 36, 4)];
    expect(stickyTarget("held", bodies, false)).toBe("held");
  });

  it("keeps a manual pick until that body is gone", () => {
    const bodies = [rock("manual", 10, 8), rock("closer", 24, 1)];
    expect(stickyTarget("manual", bodies, false)).toBe("manual");
  });

  it("reselects the biggest aimable asteroid after the held target is destroyed", () => {
    const bodies = [
      rock("gone", 40, 2, false),
      rock("mid", 18, 1),
      rock("biggest", 36, 5),
      rock("incoming-bigger", 48, 3, false),
    ];
    expect(replacementTarget(bodies)).toBe("biggest");
    expect(stickyTarget("gone", bodies, false)).toBe("biggest");
  });

  it("breaks a biggest-number tie toward the closer rock", () => {
    const bodies = [rock("far", 24, 7), rock("near", 24, 2)];
    expect(replacementTarget(bodies)).toBe("near");
  });

  it("after a split, picks the biggest remaining rock and ignores burning shards", () => {
    const bodies = [
      rock("parent", 36, 3, false),
      rock("shard-a", 12, 2.2),
      rock("shard-b", 6, 2.4),
      rock("burn-prime", 3, 2, false),
      rock("other", 20, 8),
    ];
    expect(stickyTarget("parent", bodies, false)).toBe("other");
  });

  it("falls back to a pickup only when no asteroid can be aimed", () => {
    const pickup = { id: "shield", kind: "shield" as const, label: 20, dist: 4, aimable: true };
    const life = { id: "life", kind: "life" as const, label: 12, dist: 1, aimable: true };
    expect(initialTarget([pickup, life])).toBe("life");
    expect(replacementTarget([pickup, life])).toBe("shield");
    expect(initialTarget([pickup, rock("near", 16, 3)])).toBe("near");
  });

  it("lets an auto-selected pickup yield once a rock can be aimed", () => {
    const shield = { id: "shield", kind: "shield" as const, label: 20, dist: 1, aimable: true };
    const bodies = [shield, rock("far-big", 36, 8), rock("near", 12, 2)];
    expect(stickyTarget("shield", bodies, true)).toBe("near");
    expect(stickyTarget("shield", bodies, false)).toBe("far-big");
  });

  it("keeps a pickup the player chose even after a rock appears", () => {
    const shield = { id: "shield", kind: "shield" as const, label: 20, dist: 1, aimable: true };
    expect(stickyTarget("shield", [shield, rock("near", 12, 2)], true, true)).toBe("shield");
  });

  it("does not let a pickup or a closer rock steal a held asteroid", () => {
    const held = rock("held", 18, 6);
    const shield = { id: "shield", kind: "shield" as const, label: 40, dist: 1, aimable: true };
    expect(stickyTarget("held", [held, rock("closer", 12, 1), shield], false)).toBe("held");
  });
});
