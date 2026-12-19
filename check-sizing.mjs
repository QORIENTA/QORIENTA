// QORIENTA · Reproduce the storage calculation using public byte counts.
// Save sizing-counts.json next to this script. Run: node check-sizing.mjs 768 3072
// The zero-filled placeholders have the specified lengths only. No cryptography runs.
import { readFileSync } from "node:fs";
import { Buffer } from "node:buffer";

const args = process.argv.slice(2);
const [variant = "768", budget = "3072"] = args;
if (args.length > 2 || !["512", "768", "1024"].includes(variant) ||
    !/^[1-9][0-9]{0,9}$/.test(budget) || Number(budget) > 1_000_000_000) {
  throw new Error("Usage: node check-sizing.mjs [512|768|1024] [byte limit from 1 to 1000000000]");
}
const limit = Number(budget);
const data = JSON.parse(readFileSync(new URL("./sizing-counts.json", import.meta.url), "utf8"));
const row = data.variants[variant];

function placeholder(bytes) {
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > 4096) {
    throw new Error("Unexpected size in sizing-counts.json");
  }
  return Buffer.alloc(bytes).toString("base64");
}

function check(publicKeyBytes, expected) {
  const publicKey = placeholder(publicKeyBytes);
  const ciphertext = placeholder(row.ciphertext);
  const recordBytes = Buffer.byteLength(JSON.stringify({ publicKey, ciphertext }), "utf8");
  if (recordBytes !== expected) throw new Error("Record size differs from the published count");
  return { publicKeyBytes, recordBytes, fits: recordBytes <= limit, remainingBytes: limit - recordBytes };
}

console.log(JSON.stringify({
  variant: Number(variant),
  limit,
  raw: check(row.publicKey, row.rawRecord),
  spki: check(row.spki, row.spkiRecord),
}, null, 2));
