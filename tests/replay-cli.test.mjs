import { test } from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultInput, encode, replay } from "../evidence-replay.mjs";

const { subtle } = webcrypto;
const cli = fileURLToPath(new URL("../replay.mjs", import.meta.url));
const run = (...args) => spawnSync(process.execPath,[cli,...args],{encoding:"utf8"});

test("offline replay CLI separates review, match and invalid input", async t => {
  const folder = await mkdtemp(join(tmpdir(),"qorienta-replay-"));
  const paths = ["before.json","after.json","bad.json"].map(n => join(folder,n));
  t.after(() => rm(folder,{recursive:true,force:true}));
  for (const i of [0,1]) await writeFile(paths[i],await encode(defaultInput("cutover-rehearsal",i),subtle));
  await writeFile(paths[2],"x".repeat(16385));
  assert.equal(run().status,0);
  assert.equal(run(paths[0]).status,0);
  const check = run(paths[0],paths[1]);
  assert.equal(check.status,2);
  const report = JSON.parse(check.stdout);
  assert.equal(report.baseline.firstOver,"API gateway");
  assert.equal(report.current.firstOver,null);
  assert.equal(report.current.stages[2].margin,0);
  assert.equal(run(paths[2]).status,1);
});

test("prior versions and unconfirmed totals are flagged, even with an internally consistent checksum", async () => {
  const { digest, ...record } = JSON.parse(await encode(defaultInput("evidence-clock"),subtle));
  assert.equal(digest.length,64);
  record.versions.fixture = "settlement-0";
  record.result.daysShort = 42;
  const bytes = new TextEncoder().encode(JSON.stringify(record));
  const hash = Buffer.from(await subtle.digest("SHA-256",bytes)).toString("hex");
  const outcome = await replay(JSON.stringify({...record,digest:hash}),null,subtle);
  assert.equal(outcome.status,"review");
  assert.equal(outcome.reproduce,false);
  assert.equal(outcome.saved.daysShort,3);
  assert.equal(outcome.reasons.length,2);
});

test("buffer is separate from calendar expiry, incompatible pages and unexpected fields are rejected", async () => {
  const clock = defaultInput("evidence-clock",2);
  const file = await encode(clock,subtle);
  const changed = await replay(file,{...clock,reviewDays:1},subtle);
  assert.equal(changed.current.expired,false);
  assert.equal(changed.current.withinBuffer,true);
  assert.equal(changed.status,"review");
  await assert.rejects(replay(file,defaultInput("sizing"),subtle));
  await assert.rejects(encode({...clock,validThrough:"2028-02-31"},subtle));
  await assert.rejects(encode({...clock,extra:"forbidden"},subtle));
});
