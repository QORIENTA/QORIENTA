import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { measureRecord } from "../qorienta-sizing.mjs";

const cli = fileURLToPath(new URL("../check-sizing.mjs", import.meta.url));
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
