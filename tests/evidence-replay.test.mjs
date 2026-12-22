import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { defaultInput, encode, evaluate, replay } from "../evidence-replay.mjs";

const { subtle } = webcrypto;
const { variants } = JSON.parse(readFileSync(new URL("../sizing-counts.json", import.meta.url), "utf8"));
const sizing = { product: "sizing", step: 0, variant: 768, limit: 3072, format: "raw", profile: "accent", addedBytes: 9, reserve: 0 };

test("94 distinct sizing cases agree with direct UTF-8 serialization", () => {
  const profiles = { none: {}, ascii: { x: "e" }, accent: { x: "\u00e9" }, version: { version: 1 } };
  const cases = new Set();
  for (const variant of [512, 768, 1024]) {
    const counts = variants[variant];
    const ciphertext = Buffer.alloc(counts.ciphertext).toString("base64");
    const size = (length, fields) => {
      const publicKey = Buffer.alloc(length).toString("base64");
      return Buffer.byteLength(JSON.stringify({ publicKey, ciphertext, ...fields }), "utf8");
    };
    for (const [profile, fields] of Object.entries(profiles)) {
      const raw = size(counts.publicKey, fields);
      const spki = size(counts.spki, fields);
      const addedBytes = raw - counts.rawRecord;
      for (const [format, bytes] of Object.entries({ raw, spki })) {
        for (const limit of new Set([3072, bytes - 1, bytes, bytes + 1])) {
          const input = { ...sizing, variant, profile, addedBytes, format, limit };
          const result = evaluate(input);
          const label = JSON.stringify(input);
          cases.add(label);
          assert.deepEqual([result.rawBytes, result.spkiBytes, result.margin], [raw, spki, limit - bytes], label);
        }
      }
    }
  }
  assert.equal(cases.size, 94);
});

test("launch plans preserve the check backlog, shortfall and expiry across all three steps", () => {
  for (const [product, checks, days] of [
    ["evidence-clock", [2, 3, 4], [3, 4, 0]],
    ["cutover-rehearsal", [2, 2, 4], [3, 3, 0]],
  ]) {
    for (const step of [0, 1, 2]) {
      const input = defaultInput(product, step);
      const result = evaluate(input);
      assert.deepEqual([result.openChecks, result.daysShort], [checks[step], days[step]], product);
      assert.equal(result.expired, result.launch > input.validThrough);
    }
  }
});

test("all products replay locally with or without an explicit current case", async () => {
  const fetch = globalThis.fetch;
  globalThis.fetch = () => assert.fail("Replay must stay offline");
  try {
    for (const product of ["sizing", "envelope-planner", "evidence-clock", "cutover-rehearsal"]) {
      const input = defaultInput(product);
      const text = await encode(input, subtle);
      const record = JSON.parse(text);
      assert.deepEqual(Object.keys(record).sort(), ["digest", "input", "result", "schema", "versions"]);
      assert.deepEqual(record.input, input);
      assert.deepEqual(record.result, evaluate(input));
      for (const current of [null, input]) {
        const result = await replay(text, current, subtle);
        assert.equal(result.status, "match", product);
        assert.deepEqual(result.reasons, []);
      }
    }
  } finally {
    globalThis.fetch = fetch;
  }
});

test("changing a field profile or policy requires review even when byte totals stay the same", async () => {
  const text = await encode(sizing, subtle);
  for (const change of [{ profile: "ascii", addedBytes: 8 }, { reserve: 128 }, { profile: "custom" }]) {
    const result = await replay(text, { ...sizing, ...change }, subtle);
    assert.equal(result.status, "review");
    assert.ok(result.reasons.length > 0);
  }
});

test("custom profiles store counts only and reject out-of-range overhead", async () => {
  const input = { ...sizing, profile: "custom", addedBytes: 4095 };
  const record = JSON.parse(await encode(input, subtle));
  assert.deepEqual(record.input, input);
  assert.equal(record.result.rawBytes, 3064 + 4095);
  for (const addedBytes of [-1, 1.5, 4096]) {
    await assert.rejects(async () => encode({ ...input, addedBytes }, subtle));
  }
});

test("malformed files, a changed digest and edited data cannot produce a match", async () => {
  const file = JSON.parse(await encode(sizing, subtle));
  const digest = (file.digest[0] === "0" ? "1" : "0") + file.digest.slice(1);
  for (const text of [
    "{", "null", "[]", "{}", JSON.stringify({ ...file, digest }),
    JSON.stringify({ ...file, input: { ...file.input, limit: 4000 } }),
    JSON.stringify({ ...file, result: { ...file.result, margin: 42 } }),
  ]) {
    await assert.rejects(async () => replay(text, null, subtle));
  }
});
