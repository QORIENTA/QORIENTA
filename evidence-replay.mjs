// QORIENTA Evidence Replay · public, synthetic examples only. See LICENSE.
import { measureEnvelope } from "./qorienta-sizing.mjs";

export const schema = "qorienta.evidence-replay/v1";
export const versions = Object.freeze({
  engine: "1.0.0", sdk: "1.1.0", sdkRevision: "935278be0b09", fixture: "settlement-1", policy: "review-1"
});
export const products = Object.freeze(["sizing", "envelope-planner", "evidence-clock", "cutover-rehearsal"]);
const samples = { none: {}, ascii: { x: "e" }, accent: { x: "é" }, version: { version: 1 } };
const launches = ["2028-03-01", "2028-03-04", "2028-03-08"];
const names = ["Signing service", "API gateway", "Message queue"];
const budgets = [[4096,4096,4200],[4096,4164,4212],[4096,4292,4340]];
const isClock = p => p === "evidence-clock" || p === "cutover-rehearsal";
const day = date => Date.parse(date + "T00:00:00Z") / 86400000;
function valid(condition, message = "Invalid replay settings.") {
  if (!condition) throw new Error(message);
}
function keys(value, fields) {
  valid(value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every(k => Object.hasOwn(value,k)),
    "Unexpected fields. Open an original QORIENTA Evidence Replay file.");
}
function dateOnly(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(day(value)) && new Date(day(value)*86400000).toISOString().slice(0,10) === value;
}
function expectedFields(p) {
  const fields = ["product","step"];
  if (p !== "evidence-clock") fields.push("variant","limit","format","profile","addedBytes","reserve");
  if (isClock(p)) fields.push("validThrough","reviewDays");
  return fields;
}
export function defaultInput(product, step = 0) {
  const settings = { product, step };
  if (product !== "evidence-clock") Object.assign(settings, {
    variant:768, limit:product === "sizing" ? 3072 : 4096,
    format:"raw", profile:"accent", addedBytes:9, reserve:0
  });
  if (isClock(product)) Object.assign(settings, {validThrough:"2028-03-08", reviewDays:0});
  return normalize(settings);
}
function normalize(input) {
  const p = input?.product;
  valid(products.includes(p), "Unknown example.");
  const fields = expectedFields(p);
  keys(input, fields);
  const v = Object.fromEntries(fields.map(k=>[k,input[k]]));
  valid([0,1,2].includes(v.step) && (p !== "sizing" || v.step === 0));
  if (p !== "evidence-clock") {
    valid([512,768,1024].includes(v.variant) && ["raw","spki"].includes(v.format));
    valid(Number.isInteger(v.limit) && v.limit >= 1 && v.limit <= 1000000000);
    valid(Number.isInteger(v.addedBytes) && v.addedBytes >= 0 && v.addedBytes <= 4095);
    valid([0,128].includes(v.reserve));
    valid(typeof v.profile === "string" && (v.profile === "custom" || Object.hasOwn(samples,v.profile)));
    if (v.profile !== "custom") {
      valid(v.addedBytes === measureEnvelope(v.variant,v.limit,samples[v.profile]).addedBytes,
        "Field size does not match the synthetic example.");
    }
  }
  if (isClock(p)) valid(dateOnly(v.validThrough) && [0,1,7].includes(v.reviewDays), "Use a valid review date and buffer.");
  return v;
}

function sizing(v) {
  const report = measureEnvelope(v.variant,v.limit);
  const rawBytes = report.raw.recordBytes + v.addedBytes;
  const spkiBytes = report.spki.recordBytes + v.addedBytes;
  const used = v.format === "raw" ? rawBytes : spkiBytes;
  const stages = [{name:"Record",used,limit:v.limit,margin:v.limit-used}];
  if (v.product !== "sizing") {
    // Fixed illustrative overheads taken from the public settlement example.
    const step = v.product === "cutover-rehearsal" ? Math.min(v.step,1) : v.step;
    const limits = budgets[step];
    names.forEach((name,i) => {
      const count = used + [128,1091,1139][i];
      stages.push({name,used:count,limit:limits[i],margin:limits[i]-count});
    });
  }
  return { rawBytes,spkiBytes,margin:v.limit-used,stages,
    firstOver:stages.find(s=>s.margin<0)?.name ?? null,
    firstBelowReserve:stages.find(s=>s.margin<v.reserve)?.name ?? null };
}

function clock(v) {
  const launch = launches[v.product === "cutover-rehearsal" && v.step === 1 ? 0 : v.step];
  const days = day(launch) - day("2028-02-24");
  const rules = [
    ["Match records", null, 9], ["Provider approval", null, 4],
    ["Retrieve files","2028-03-03",13], ["Backup channel","2028-03-07",2],
    ["Export statement","2028-03-31",1]
  ];
  const checks = rules.map(([name,end,lead]) => {
    const due = !end || day(end) < day(launch)+v.reviewDays;
    return { name, due, daysShort:due ? Math.max(0,lead-days) : 0 };
  });
  return { launch, checks, openChecks:checks.filter(c=>c.due).length,
    daysShort:Math.max(...checks.map(c=>c.daysShort)),
    expired:day(v.validThrough)<day(launch),
    withinBuffer:day(v.validThrough)<day(launch)+v.reviewDays };
}

export function evaluate(input) {
  const v = normalize(input);
  return {
    ...(v.product !== "evidence-clock" ? sizing(v) : {}),
    ...(isClock(v.product) ? clock(v) : {})
  };
}

async function digest(value, subtle) {
  valid(subtle && typeof subtle.digest === "function","A secure browser context or Node Web Crypto is required.");
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = new Uint8Array(await subtle.digest("SHA-256", bytes));
  return Array.from(hash,b=>b.toString(16).padStart(2,"0")).join("");
}
export async function encode(input, subtle = globalThis.crypto?.subtle) {
  input = normalize(input);
  const record = { schema, versions, input, result:evaluate(input) };
  return JSON.stringify({...record, digest:await digest(record,subtle)},null,2)+"\n";
}

export async function replay(text, currentInput = null, subtle = globalThis.crypto?.subtle) {
  valid(typeof text === "string" && text.length > 0 && text.length <= 16384 &&
    new TextEncoder().encode(text).byteLength <= 16384,"Use a replay JSON file up to 16 KiB.");
  let data;
  try { data=JSON.parse(text); } catch { throw new Error("Invalid JSON. Choose an exported replay file."); }
  keys(data,["schema","versions","input","result","digest"]);
  valid(data.schema===schema, "Unsupported replay file version.");
  keys(data.versions,Object.keys(versions));
  for (const s of Object.values(data.versions)) valid(typeof s==="string" && /^[a-z0-9.-]{1,32}$/i.test(s));
  const savedInput = normalize(data.input);
  const now = normalize(currentInput ?? savedInput);
  valid(now.product === savedInput.product, "This file belongs to a different example. Open it on its original page.");
  const expected = evaluate(savedInput);
  keys(data.result,Object.keys(expected));
  const record = { schema, versions:data.versions, input:savedInput, result:data.result };
  valid(data.digest === await digest(record,subtle), "File checksum mismatch. Open the original export.");
  const reasons = [];
  for (const key of Object.keys(versions)) {
    if (data.versions[key]!==versions[key]) reasons.push(({engine:"Replay engine",sdk:"Sizing SDK",sdkRevision:"SDK source",fixture:"Example data",policy:"Review rules"})[key]+" version changed");
  }
  const reproduce = JSON.stringify(data.result) === JSON.stringify(expected);
  if (!reproduce) reasons.push("Recorded totals could not be reproduced");
  const labels = {step:"Scenario",variant:"Parameter set",limit:"Record limit",profile:"Field profile",
    format:"Key format",addedBytes:"Field byte count",reserve:"Space policy",validThrough:"Validity date",reviewDays:"Review policy"};
  for (const k of Object.keys(labels)) if(now[k]!==savedInput[k]) reasons.push(labels[k]+" changed");
  const current = evaluate(now);
  if (current.expired) reasons.push("Evidence expires before launch");
  else if (current.withinBuffer) reasons.push("Evidence expires inside the review buffer");
  // Only return normalized input and locally recalculated values to display.
  return {status:reasons.length?"review":"match", reasons, reproduce, savedInput, saved:expected,
    current, digest:data.digest, savedVersions:data.versions};
}
