import test from "node:test";
import assert from "node:assert/strict";
import { assess, comparePlans, defaultPlan, loadPlan, savePlan } from "../enterprise-pilot.mjs";

const planner = "envelope-planner", clock = "evidence-clock", rehearsal = "cutover-rehearsal";

for (const product of [planner, clock, rehearsal]) {
  test(product + " reopens a separate editable plan and compares the full active scope", () => {
    const saved = defaultPlan(product);
    saved.scope = "P-927";
    saved.selected = "R3";
    saved.checks[2].after = "C1";
    const text = savePlan(saved);
    const current = loadPlan(text, product);
    assert.deepEqual(current, saved);
    assert.deepEqual(assess(current), assess(saved));
    assert.equal(comparePlans(saved, current).status, "match");
    current.scope = "P-102";
    current.routes[1].limit++;
    current.checks[0].team = "T3";
    const { status, reasons } = comparePlans(saved, current);
    assert.equal(status, "review");
    assert.equal(reasons.includes("Project reference changed"), true);
    assert.equal(reasons.includes("R2 limit changed"), product !== clock);
    assert.equal(reasons.includes("C1 team changed"), product !== planner);
    assert.equal(savePlan(saved), text);
  });
}

test("a second route can block the plan even when the selected route meets its reserve", () => {
  const plan = defaultPlan(planner);
  assert.deepEqual(assess(plan).routes.map(r => r.margin), [-56, -196, 0]);
  assert.deepEqual(assess(plan).checks, []);
  for (const route of plan.routes) route.limit = route.used + plan.reserve;
  assert.equal(assess(plan).status, "clear");
  plan.routes[1].limit--;
  assert.deepEqual(assess(plan).blockedRoutes, ["R2"]);
  plan.reserve = 0;
  plan.routes[1].limit = plan.routes[1].used;
  assert.equal(assess(plan).status, "clear");
  plan.routes[1].used++;
  assert.equal(assess(plan).status, "review");
});

test("parallel checks take six days, one shared team takes eleven", () => {
  const plan = defaultPlan(clock);
  const result = assess(plan);
  assert.deepEqual(result.routes, []);
  assert.deepEqual([result.parallelDays, result.teamDays, result.daysShort, result.openChecks], [6, 11, 4, 2]);
  assert.deepEqual(result.checks.map(row => [row.start, row.end]), [[0,5], [5,11], [0,0]]);
  plan.mode = "parallel";
  assert.equal(assess(plan).daysShort, 0);
  assert.equal(assess(plan).status, "review");
  plan.maxOpen = 2;
  assert.equal(assess(plan).status, "clear");
  plan.checks[1].after = "C1";
  assert.equal(assess(plan).daysShort, 4);
});

test("a covered prerequisite is satisfied and a larger review buffer reopens it", () => {
  const plan = defaultPlan(clock);
  plan.checks[0].after = "C3";
  plan.checks[2].validDays = 8;
  assert.equal(assess(plan).checks[2].due, false);
  plan.reviewDays++;
  assert.equal(assess(plan).checks[2].due, true);
  assert.deepEqual(assess(plan).checks.map(row => row.start), [6, 0, 0]);
  assert.equal(assess(plan).parallelDays, 7);
  plan.checks[2].after = "C2";
  plan.checks[1].after = "C1";
  assert.throws(() => assess(plan), /cycle/);
});

test("public plans reject invalid data, wrong products and other file families", () => {
  const plan = defaultPlan(rehearsal);
  const before = savePlan(plan);
  const value = JSON.parse(before);
  assert.throws(() => loadPlan(before, clock), /another product/);
  assert.throws(() => comparePlans(plan, defaultPlan(clock)), /same product/);
  assert.throws(() => loadPlan("{", rehearsal), /Invalid JSON/);
  assert.throws(() => loadPlan("é".repeat(8193), rehearsal), /16 KiB/);
  for (const schema of ["qorienta.evidence-replay/v1", "qorienta.public-plan/v3"]) {
    assert.throws(() => loadPlan(JSON.stringify({ ...value, schema }), rehearsal), /public plan v2/);
  }
  for (const edit of [
    { scope: "P-000" }, { label: "extra" }, { mode: "default" }, { reserve: -1 },
    { reviewDays: 0.5 }, { windowDays: 0 }, { maxOpen: 4 }, { selected: "R4" }
  ]) {
    assert.throws(() => loadPlan(JSON.stringify({ ...value, plan: { ...plan, ...edit } }), rehearsal));
  }
  assert.equal(savePlan(plan), before);
});
