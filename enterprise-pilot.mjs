// QORIENTA Enterprise Pilot v2.0 · public synthetic planning examples. See LICENSE.
export const schema = "qorienta.public-plan/v2";
const products = ["envelope-planner", "evidence-clock", "cutover-rehearsal"];
const routeIds = ["R1", "R2", "R3"];
const checkIds = ["C1", "C2", "C3"];

function requireValid(condition, message = "Invalid public plan settings.") {
  if (!condition) throw new Error(message);
}

function fields(obj, names) {
  requireValid(obj && typeof obj === "object" && !Array.isArray(obj) &&
    Object.keys(obj).length === names.length && names.every(name => Object.hasOwn(obj, name)),
    "Unexpected fields. Use a public plan v2 file.");
}

const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function defaultPlan(product) {
  requireValid(products.includes(product), "Unknown product.");
  return {
    product, scope: "P-001", selected: "R1", reserve: 128,
    windowDays: 7, reviewDays: 1, maxOpen: 0, mode: "team",
    routes: [
      { id: "R1", used: 8248, limit: 8192 },
      { id: "R2", used: 8388, limit: 8192 },
      { id: "R3", used: 4096, limit: 4096 }
    ],
    checks: [
      { id: "C1", team: "T1", days: 5, validDays: 0, after: null },
      { id: "C2", team: "T1", days: 6, validDays: 0, after: null },
      { id: "C3", team: "T2", days: 2, validDays: 30, after: null }
    ]
  };
}

function validate(plan) {
  fields(plan, ["product", "scope", "selected", "reserve", "windowDays", "reviewDays", "maxOpen", "mode", "routes", "checks"]);
  requireValid(products.includes(plan.product), "Unknown product.");
  requireValid(typeof plan.scope === "string" && /^P-\d{3}$/.test(plan.scope) && plan.scope !== "P-000",
    "Use a synthetic reference from P-001 to P-999.");
  requireValid(routeIds.includes(plan.selected) && integer(plan.reserve, 0, 1000000),
    "Choose a listed route and a reserve of 0 to 1,000,000 bytes.");
  requireValid(integer(plan.windowDays, 1, 365) && integer(plan.reviewDays, 0, 365) &&
    integer(plan.maxOpen, 0, 3) && ["parallel", "team"].includes(plan.mode),
    "Check the launch window, review buffer, open check limit and scheduling mode.");
  requireValid(Array.isArray(plan.routes) && plan.routes.length === 3 &&
    Array.isArray(plan.checks) && plan.checks.length === 3, "Use three routes and three checks.");
  for (const [i, route] of plan.routes.entries()) {
    fields(route, ["id", "used", "limit"]);
    requireValid(route.id === routeIds[i] && integer(route.used, 1, 1e9) && integer(route.limit, 1, 1e9),
      "Use R1 to R3 in order with whole byte counts from 1 to 1,000,000,000.");
  }
  for (const [i, check] of plan.checks.entries()) {
    fields(check, ["id", "team", "days", "validDays", "after"]);
    requireValid(check.id === checkIds[i] && ["T1", "T2", "T3"].includes(check.team) &&
      integer(check.days, 1, 365) && integer(check.validDays, 0, 730) &&
      (check.after === null || checkIds.includes(check.after)),
      "Check the team, duration, validity and prerequisite for " + checkIds[i] + ".");
  }
  for (const check of plan.checks) {
    const seen = new Set();
    for (let c = check; c; c = plan.checks.find(row => row.id === c.after)) {
      requireValid(!seen.has(c.id), "Check dependencies must not form a cycle.");
      seen.add(c.id);
    }
  }
}

// A covered prerequisite is already satisfied. Pick the earliest available job,
// using table order to break ties. This illustrates one feasible ordering.
function schedule(plan, shareTeams) {
  const rows = plan.checks.map(check => {
    const due = check.validDays < plan.windowDays + plan.reviewDays;
    return { ...check, due, start: 0, end: due ? null : 0 };
  });
  const available = new Map();
  while (rows.some(row => row.end === null)) {
    let next;
    let start = Infinity;
    for (const row of rows) {
      if (row.end !== null) continue;
      const prior = row.after === null ? 0 : rows.find(c => c.id === row.after).end;
      if (prior === null) continue;
      const earliest = Math.max(prior, available.get(row.team) ?? 0);
      if (earliest < start) {
        start = earliest;
        next = row;
      }
    }
    next.start = start;
    next.end = start + next.days;
    if (shareTeams) available.set(next.team, next.end);
  }
  return { rows, days: Math.max(...rows.map(row => row.end)) };
}

export function assess(plan) {
  validate(plan);
  const routes = plan.product === "evidence-clock" ? [] : plan.routes.map(route => {
    const margin = route.limit - route.used;
    return { ...route, margin, over: margin < 0, belowReserve: margin < plan.reserve };
  });
  const blockedRoutes = routes.filter(row => row.belowReserve).map(row => row.id);
  const empty = { rows: [], days: 0 };
  const withClock = plan.product !== "envelope-planner";
  const parallel = withClock ? schedule(plan, false) : empty;
  const team = withClock ? schedule(plan, true) : empty;
  const active = plan.mode === "team" ? team : parallel;
  const openChecks = active.rows.filter(row => row.due).length;
  const daysShort = Math.max(0, active.days - plan.windowDays);
  const reasons = [];
  for (const route of routes) {
    if (route.over) reasons.push(route.id + " exceeds its limit by " + -route.margin + " B");
    else if (route.belowReserve) reasons.push(route.id + " is below the required reserve");
  }
  if (daysShort) reasons.push("Additional calendar days needed: " + daysShort);
  if (openChecks > plan.maxOpen) reasons.push("Open checks exceed the policy limit of " + plan.maxOpen);
  return {
    routes, blockedRoutes, checks: active.rows, parallelDays: parallel.days, teamDays: team.days,
    daysShort, openChecks, reasons, status: reasons.length ? "review" : "clear"
  };
}

export function savePlan(plan) {
  validate(plan);
  return JSON.stringify({ schema, plan }, null, 2) + "\n";
}

export function loadPlan(text, expectedProduct) {
  requireValid(typeof text === "string" && text.length <= 16384 && new TextEncoder().encode(text).length <= 16384,
    "Choose a public plan JSON file up to 16 KiB.");
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error("Invalid JSON. Choose an exported public plan."); }
  requireValid(data?.schema === schema, "Use a public plan v2 file. Open a replay in Evidence Replay.");
  fields(data, ["schema", "plan"]);
  validate(data.plan);
  requireValid(data.plan.product === expectedProduct, "This plan belongs to another product.");
  return data.plan;
}

export function comparePlans(saved, current) {
  validate(saved);
  validate(current);
  requireValid(saved.product === current.product, "Compare plans for the same product.");
  const reasons = [];
  const changed = (a, b, label) => { if (a !== b) reasons.push(label + " changed"); };
  changed(saved.scope, current.scope, "Project reference");
  if (saved.product !== "evidence-clock") {
    changed(saved.selected, current.selected, "Selected route");
    changed(saved.reserve, current.reserve, "Reserve policy");
    saved.routes.forEach((route, i) => {
      changed(route.used, current.routes[i].used, route.id + " byte count");
      changed(route.limit, current.routes[i].limit, route.id + " limit");
    });
  }
  if (saved.product !== "envelope-planner") {
    changed(saved.mode, current.mode, "Team scheduling");
    changed(saved.windowDays, current.windowDays, "Launch window");
    changed(saved.reviewDays, current.reviewDays, "Review buffer");
    changed(saved.maxOpen, current.maxOpen, "Open check limit");
    saved.checks.forEach((check, i) => {
      changed(check.team, current.checks[i].team, check.id + " team");
      changed(check.days, current.checks[i].days, check.id + " duration");
      changed(check.validDays, current.checks[i].validDays, check.id + " validity");
      changed(check.after, current.checks[i].after, check.id + " prerequisite");
    });
  }
  return { status: reasons.length ? "review" : "match", reasons };
}
