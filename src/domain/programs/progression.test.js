import { describe, expect, it } from "vitest";

import { calibrationVerdict, e1rm, e1rmRir, nextTarget, ratedSessionCount, rirGap, rirTrusted } from "./progression.js";
import { TRAINING_CONFIG as C } from "./trainingConfig.js";

const ex = { repRange: [8, 12], equipment: "barbell", phase: "bulk", unit: "kg", targetRir: 2, rirTrusted: true };
const set = (reps, load, rir, extra = {}) => ({ reps, load, rir, rirRated: rir !== undefined, ...extra });

describe("RIR-aware progression (G2)", () => {
  it("takes a bigger jump when every set was far easier than planned", () => {
    const t = nextTarget(ex, [set(12, 60, 4), set(12, 60, 5)]);
    expect(t).toMatchObject({ kind: "up", load: 60 + 2.5 * C.progression.rir.bigJump });
    expect(t.reason).toMatch(/bigger jump/);
  });

  it("adds the normal jump when effort was on target", () => {
    expect(nextTarget(ex, [set(12, 60, 2), set(12, 60, 1)])).toMatchObject({ kind: "up", load: 62.5 });
  });

  it("holds the load when the reps were hit far closer to failure than planned", () => {
    const t = nextTarget(ex, [set(12, 60, 0), set(12, 60, 0)]);
    expect(t).toMatchObject({ kind: "hold", load: 60 });
    expect(t.reason).toMatch(/closer to failure/);
  });

  it("uses each set's own target when stored (e.g. a lighter day)", () => {
    expect(rirGap([set(10, 60, 3, { rirTarget: 3 })], 2)).toBe(0);
    expect(nextTarget(ex, [set(12, 60, 3, { rirTarget: 3 }), set(12, 60, 3, { rirTarget: 3 })])).toMatchObject({ load: 62.5 });
  });

  it("never takes the bigger jump in a cut", () => {
    const t = nextTarget({ ...ex, phase: "cut" }, [set(12, 60, 5), set(12, 60, 5)]);
    expect(t.load - 60).toBeLessThanOrEqual(C.progression.cutCap.kg);
  });

  it("ignores pre-filled (unrated) RIR and untrusted ratings", () => {
    expect(nextTarget(ex, [{ reps: 12, load: 60, rir: 5 }, { reps: 12, load: 60, rir: 5 }])).toMatchObject({ load: 62.5 });
    expect(nextTarget({ ...ex, rirTrusted: false }, [set(12, 60, 5), set(12, 60, 5)])).toMatchObject({ load: 62.5 });
    expect(nextTarget({ ...ex, rirTrusted: false }, [set(12, 60, 0), set(12, 60, 0)])).toMatchObject({ kind: "up" });
  });

  it("pushes for more reps when sets short of the top were sandbagged", () => {
    const t = nextTarget(ex, [set(10, 60, 5), set(10, 60, 4)]);
    expect(t.kind).toBe("reps");
    expect(t.reason).toMatch(/more reps in there/);
  });

  it("calls falling reps with harder sets fatigue, not technique", () => {
    const t = nextTarget(ex, [set(9, 60, 0), set(8, 60, 0)], [set(10, 60, 2), set(10, 60, 2)]);
    expect(t.kind).toBe("fatigue");
    expect(t.reason).toMatch(/fatigue/);
  });

  it("keeps the technique cue when reps only held, or without ratings", () => {
    expect(nextTarget(ex, [set(10, 60, 1)], [set(10, 60, 2)])?.kind).toBe("technique");
    expect(nextTarget(ex, [{ reps: 9, load: 60 }], [{ reps: 10, load: 60 }])?.kind).toBe("technique");
  });

  it("gives every target a reason", () => {
    const cases = [
      nextTarget(ex, [{ reps: 12, load: 60 }]),
      nextTarget(ex, [{ reps: 10, load: 60 }]),
      nextTarget(ex, [{ reps: 6, load: 60 }]),
      nextTarget(ex, [{ reps: 10, load: 60 }], [{ reps: 10, load: 60 }]),
    ];
    for (const t of cases) expect(t.reason.length).toBeGreaterThan(5);
  });
});

describe("RIR trust and e1RM", () => {
  const rec = (rated) => ({ exercises: [{ sets: [{ reps: 10, rir: 2, rirRated: rated }] }] });
  it("trusts ratings after enough rated sessions", () => {
    expect(ratedSessionCount([rec(true), rec(false), rec(true)])).toBe(2);
    expect(rirTrusted(Array.from({ length: C.progression.rir.minRatedSessions }, () => rec(true)))).toBe(true);
    expect(rirTrusted([rec(true)])).toBe(false);
  });
  it("adds reps in reserve to the e1RM estimate", () => {
    expect(e1rmRir(100, 8, 2)).toBe(e1rm(100, 10));
    expect(e1rmRir(100, 8)).toBe(e1rm(100, 8));
  });
});

describe("calibration (G1)", () => {
  it("judges an RIR guess against reps done past the usual stop", () => {
    expect(calibrationVerdict(2, 2).verdict).toBe("accurate");
    expect(calibrationVerdict(2, 3).verdict).toBe("accurate");
    expect(calibrationVerdict(2, 5).verdict).toBe("under");
    expect(calibrationVerdict(2, 0).verdict).toBe("over");
  });
});
