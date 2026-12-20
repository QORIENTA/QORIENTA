import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { measureRecord, measureEnvelope } from "../qorienta-sizing.mjs";

const cli = fileURLToPath(new URL("../check-sizing.mjs", import.meta.url));
const envelopeCli = fileURLToPath(new URL("../measure-envelope.mjs", import.meta.url));
const counts = JSON.parse(readFileSync(new URL("../sizing-counts.json", import.meta.url), "utf8"));
const published = {
  512:  { publicKey: 800,  spki: 822,  ciphertext: 768,  rawRecord: 2124, spkiRecord: 2152 },
  768:  { publicKey: 1184, spki: 1206, ciphertext: 1088, rawRecord: 3064, spkiRecord: 3092 },
  1024: { publicKey: 1568, spki: 1590, ciphertext: 1568, rawRecord: 4216, spkiRecord: 4244 },
};

function expected(variant, limit) {
  const row = published[variant];
  const format = (publicKeyBytes, recordBytes) => ({
    publicKeyBytes, recordBytes, fits: recordBytes <= limit, remainingBytes: limit - recordBytes,
  });
  return {
    variant, limit,
    raw: format(row.publicKey, row.rawRecord),
    spki: format(row.spki, row.spkiRecord),
  };
}

function apiReport(variant, limit) {
  const row = published[variant];
  return {
    version: "1.0.0", ...expected(variant, limit),
    standard: {
      specification: "FIPS 203 (final, 2024)",
      publicKeyBytes: row.publicKey,
      privateKeyBytes: {512: 1632, 768: 2400, 1024: 3168}[variant],
      ciphertextBytes: row.ciphertext, sharedSecretBytes: 32,
    },
  };
}

async function withFetch(mock, run) {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test("Published byte counts cover all three variants", () => {
  assert.equal(counts.unit, "bytes");
  assert.deepEqual(counts.variants, published);
});

test("Invalid variants and limits fail before any request", async () => {
  let calls = 0;
  await withFetch(() => { calls++; }, async () => {
    for (const variant of [undefined, null, "768", 256, 768.1, NaN, Infinity]) {
      await assert.rejects(measureRecord(variant, 3072), RangeError);
    }
    for (const limit of [undefined, null, "3072", 0, -1, 1.5, NaN, Infinity, 1_000_000_001]) {
      await assert.rejects(measureRecord(768, limit), RangeError);
    }
  });
  assert.equal(calls, 0);
});

test("SDK forwards each variant, both limit boundaries, the abort signal and the full response", async () => {
  const { signal } = new AbortController();
  const calls = [];
  await withFetch(async (url, options) => {
    calls.push({ url: String(url), options });
    const params = new URL(url).searchParams;
    const data = apiReport(Number(params.get("variant")), Number(params.get("limit")));
    return { ok: true, json: async () => data };
  }, async () => {
    for (const [variant, limit] of [[512, 1], [768, 3072], [1024, 1_000_000_000]]) {
      const result = await measureRecord(variant, limit, { signal });
      assert.deepEqual(result, apiReport(variant, limit));
      assert.equal(calls.length, 1);
      const { url, options } = calls.pop();
      assert.equal(url, "https://qorienta.com/api/v1/sizes?variant=" + variant + "&limit=" + limit);
      assert.equal(options.method ?? "GET", "GET");
      assert.equal(options.body, undefined);
      assert.equal(options.headers.Accept, "application/json");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.signal, signal);
    }
  });
});

test("SDK reports HTTP failures and propagates transport and JSON errors", async () => {
  await withFetch(async () => ({ ok: false, status: 503 }), async () => {
    await assert.rejects(measureRecord(768, 3072), /HTTP 503/);
  });
  const offline = new Error("Offline");
  await withFetch(async () => { throw offline; }, async () => {
    await assert.rejects(measureRecord(768, 3072), error => error === offline);
  });
  await withFetch(async () => ({ ok: true, json: async () => JSON.parse("{") }), async () => {
    await assert.rejects(measureRecord(768, 3072), SyntaxError);
  });
});

test("SDK rejects mismatched request parameters and missing record formats", async () => {
  for (const change of [{ variant: 512 }, { limit: 4096 }, { raw: null }, { spki: undefined }]) {
    const response = { ...apiReport(768, 3072), ...change };
    await withFetch(async () => ({ ok: true, json: async () => response }), async () => {
      await assert.rejects(measureRecord(768, 3072), /Unexpected QORIENTA sizing response/);
    });
  }
});

test("SDK validates field types, standard sizes and byte arithmetic", async () => {
  const fixtures = [
    null, { version: undefined }, { standard: undefined }, { version: 1 }, { version: "2.0.0" }, { version: "1." },
    { raw: { fits: true } }, { spki: "SPKI" },
  ];
  for (const [key, fields] of Object.entries({
    standard: ["specification","publicKeyBytes","privateKeyBytes","ciphertextBytes","sharedSecretBytes"],
    raw: ["publicKeyBytes","recordBytes","fits","remainingBytes"],
    spki: ["publicKeyBytes","recordBytes","fits","remainingBytes"],
  })) {
    for (const field of fields) {
      const row = apiReport(768, 3072)[key];
      for (const bad of [null, String(row[field]) + "!", typeof row[field] === "number" ? row[field] + 1 : !row[field]]) {
        if (bad !== row[field]) fixtures.push({ [key]: { ...row, [field]: bad } });
      }
    }
  }
  for (const change of fixtures) {
    const response = change === null ? null : { ...apiReport(768, 3072), ...change };
    await withFetch(async () => ({ ok: true, json: async () => response }), async () => {
      await assert.rejects(measureRecord(768, 3072), /Unexpected QORIENTA sizing response/);
    });
  }
});

test("SDK accepts exact fits and preserves new response fields", async () => {
  for (const variant of [512,768,1024]) {
    for (const limit of [published[variant].rawRecord, published[variant].spkiRecord]) {
      const response = { ...apiReport(variant, limit), extra: "example" };
      await withFetch(async () => ({ok: true, json: async () => response}), async () => {
        assert.deepEqual(await measureRecord(variant, limit), response);
      });
    }
  }
});

test("local metadata adds 12 bytes and reverses the raw-key fit without a request", async () => {
  await withFetch(() => assert.fail("Unexpected network call"), async () => {
    const measured = measureEnvelope(768, 3072, {version: 1});
    assert.equal(measured.addedBytes, 12);
    assert.equal(measured.raw.baseBytes, 3064);
    assert.equal(measured.raw.recordBytes, 3076);
    assert.equal(measured.raw.remainingBytes, -4);
    assert.equal(measured.raw.fits, false);
    assert.equal(measured.spki.recordBytes, 3104);
    assert.equal(measureEnvelope(768, 3076, {version: 1}).raw.fits, true);
    assert.equal(measureEnvelope(768, 3104, {version: 1}).spki.remainingBytes, 0);
  });
});

test("local sizes match independently serialized compact UTF-8 JSON", () => {
  const label = 'München 🌎 "demo"\n';
  for (const variant of [512, 768, 1024]) {
    const row = published[variant];
    for (const fields of [{}, { label, nested: [true, null, 4.125, { "β": [] }] }, { "01": "\\t", "2": false }]) {
      const added = measureEnvelope(variant, 1_000_000_000, fields);
      assert.equal(added.addedBytes, Object.keys(fields).length ? Buffer.byteLength(JSON.stringify(fields)) - 1 : 0);
      assert.ok(!JSON.stringify(added).includes("München"));
      const ciphertext = Buffer.alloc(row.ciphertext).toString("base64");
      for (const [format, keyBytes] of [["raw", row.publicKey], ["spki", row.spki]]) {
        const publicKey = Buffer.alloc(keyBytes).toString("base64");
        const bytes = Buffer.byteLength(JSON.stringify({publicKey, ciphertext, ...fields}));
        assert.equal(added[format].baseBytes, row[format + "Record"]);
        assert.equal(added[format].recordBytes, bytes);
        assert.equal(added[format].remainingBytes, added.limit - bytes);
      }
    }
  }
});

test("invalid numeric inputs and reserved fields fail locally at any depth", () => {
  for (const args of [["768", 3072], [256, 3072], [768, 0], [768, "7"], [768, Infinity]]) {
    assert.throws(() => measureEnvelope(...args), RangeError);
  }
  for (const name of ["publicKey", "CIPHERTEXT", "privateKey", "secretKey", "sharedSecret",
      "__proto__", "constructor", "prototype", "toJSON"]) {
    assert.throws(() => measureEnvelope(768, 3072, {nested: [{[name]: "demo"}]}), /reserved/);
  }
});

test("rejects non-JSON values and never calls a metadata getter", () => {
  for (const field of [undefined, Symbol(), 5n, NaN, Infinity, Number.MAX_SAFE_INTEGER+1, new Date(),
    /x/, new Array(2), () => null, { [Symbol()]: 1 }, { get value() { assert.fail("getter ran"); } }]) {
    assert.throws(() => measureEnvelope(768, 3072, {field}), TypeError);
  }
  for (const fields of [null, "{}", [], 1, false]) {
    assert.throws(() => measureEnvelope(768, 3072, fields), TypeError);
  }
});

test("enforces compact bytes, value count and container depth at boundaries", () => {
  const check = metadata => measureEnvelope(512, 1, metadata);
  assert.equal(check({x: "é".repeat(2044)}).addedBytes, 4095);
  assert.throws(() => check({x: "é".repeat(2044) + "a"}), RangeError);
  assert.doesNotThrow(() => check({x: Array(254).fill(0)}));
  assert.throws(() => check({x: Array(255).fill(0)}), RangeError);
  let metadata = {x: 0};
  for (let i = 0; i < 7; i++) metadata = {metadata};
  assert.doesNotThrow(() => check(metadata));
  assert.throws(() => check({metadata}), RangeError);
  const cycle = {};
  cycle.x = cycle;
  assert.throws(() => check(cycle), RangeError);
});

test("offline envelope CLI accepts synthetic JSON and hides malformed input", () => {
  const run = (...args) => spawnSync(process.execPath, [envelopeCli, ...args], { encoding: "utf8", timeout: 10_000 });
  assert.deepEqual(JSON.parse(run().stdout), measureEnvelope(768, 3072, {version:1}));
  assert.deepEqual(JSON.parse(run("512","3000",'{"test":true}').stdout), measureEnvelope(512, 3000, {test:true}));
  for (const args of [["512","1","demo-marker"], ["512","1",'{"ciphertext":"demo-marker"}'], ["768","0"]]) {
    const failure = run(...args);
    assert.equal(failure.status, 1);
    assert.equal(failure.stdout, "");
    assert.doesNotMatch(failure.stderr, /demo-marker/);
  }
});

function runCLI(...args) {
  const result = spawnSync(process.execPath, [cli, ...args.map(String)], {
    encoding: "utf8", timeout: 10_000,
  });
  if (result.error) throw result.error;
  assert.equal(result.signal, null);
  return result;
}

test("Offline CLI reproduces the default example and exact-fit boundaries", () => {
  const cases = [
    [[], 768, 3072],
    [[512], 512, 3072],
    [[512, 1], 512, 1],
    [[1024, 1_000_000_000], 1024, 1_000_000_000],
  ];
  for (const variant of [512, 768, 1024]) {
    for (const limit of [published[variant].rawRecord, published[variant].spkiRecord]) {
      cases.push([[variant, limit], variant, limit]);
    }
  }
  for (const [args, variant, limit] of cases) {
    const result = runCLI(...args);
    assert.equal(result.status, 0);
    assert.deepEqual(JSON.parse(result.stdout), expected(variant, limit));
  }
});

test("Offline CLI rejects invalid arguments without printing results", () => {
  for (const args of [[256], [768, 0], [512, "01"], [768, "3.5"], [1024, 1_000_000_001], [512, 1, 2]]) {
    const result = runCLI(...args);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Usage: node check-sizing\.mjs/);
  }
});
