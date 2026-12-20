/**
 * QORIENTA sizing SDK v1.1.0 | https://qorienta.com/developers
 * Node.js 18+ and same-origin browser modules. No external dependencies.
 * Uses published ML-KEM example records only. Never supply keys or payloads.
 *
 * @param {512 | 768 | 1024} variant ML-KEM parameter set
 * @param {number} limit Storage limit in bytes
 * @param {{signal?: AbortSignal}} [options]
 */
export async function measureRecord(variant, limit, { signal } = {}) {
  validateInputs(variant, limit);
  const url = new URL("/api/v1/sizes", "https://qorienta.com");
  url.searchParams.set("variant", String(variant));
  url.searchParams.set("limit", String(limit));
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    redirect: "error",
    signal,
  });
  if (!response.ok) throw new Error("QORIENTA sizing request failed (HTTP " + response.status + ").");
  const result = await response.json();
  if (!validReport(result, variant, limit)) {
    throw new Error("Unexpected QORIENTA sizing response.");
  }
  return result;
}

const standardSizes = {
  512: [800, 1632, 768], 768: [1184, 2400, 1088], 1024: [1568, 3168, 1568]
};
const base64Bytes = n => 4 * Math.ceil(n / 3);

function validateInputs(variant, limit) {
  if (![512, 768, 1024].includes(variant)) {
    throw new RangeError("Choose variant 512, 768 or 1024.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 1_000_000_000) {
    throw new RangeError("Choose a whole byte limit from 1 to 1000000000.");
  }
}

// Accept only bounded, ordinary JSON data. Rebuild a clean tree without
// invoking accessors or user-defined serialization hooks.
function metadataOverhead(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("Enter a JSON object with synthetic fields.");
  }
  const reserved = /^(?:publicKey|ciphertext|privateKey|secretKey|sharedSecret|__proto__|constructor|prototype|toJSON)$/i;
  const tooLarge = () => { throw new RangeError("Use at most 4,096 bytes of compact UTF-8 metadata."); };
  const invalid = () => { throw new TypeError("Use plain JSON values, finite numbers and safe integers."); };
  let count = 0;
  let characters = 0;
  function visit(value, depth) {
    if (++count > 256) throw new RangeError("Use at most 256 values, including the outer object.");
    if (typeof value === "string") {
      characters += value.length;
      if (characters > 4096) tooLarge();
      return value;
    }
    if (value === null || typeof value === "boolean") return value;
    if (typeof value === "number" && Number.isFinite(value) &&
        (!Number.isInteger(value) || Number.isSafeInteger(value))) return value;
    if (typeof value !== "object") invalid();
    if (depth > 8) throw new RangeError("Use at most 8 nested containers, including the outer object.");
    const array = Array.isArray(value);
    const proto = Object.getPrototypeOf(value);
    if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) invalid();
    const keys = Reflect.ownKeys(value);
    if (keys.length > 257) throw new RangeError("Use at most 256 values, including the outer object.");
    if (array && keys.length !== value.length + 1) invalid();
    const copy = array ? [] : Object.create(null);
    for (const key of keys) {
      if (array && key === "length") continue;
      if (typeof key !== "string" || (array && key !== String(copy.length))) invalid();
      characters += key.length;
      if (characters > 4096) tooLarge();
      if (reserved.test(key)) throw new TypeError("Remove reserved key, ciphertext or object fields.");
      const entry = Object.getOwnPropertyDescriptor(value, key);
      if (!entry?.enumerable || !("value" in entry)) invalid();
      copy[key] = visit(entry.value, depth + 1);
    }
    return copy;
  }
  const bytes = new TextEncoder().encode(JSON.stringify(visit(metadata, 1))).length;
  if (bytes > 4096) tooLarge();
  // Replace the object's two braces with one comma when there are extra fields.
  return bytes === 2 ? 0 : bytes - 1;
}

/**
 * Size extra synthetic fields appended to the fixed record. No network calls,
 * key material or record contents in the result. Uses compact UTF-8 JSON.
 */
export function measureEnvelope(variant, limit, metadata = {}) {
  validateInputs(variant, limit);
  const addedBytes = metadataOverhead(metadata);
  const [pk, , ct] = standardSizes[variant];
  function format(publicKeyBytes) {
    const baseBytes = 32 + base64Bytes(publicKeyBytes) + base64Bytes(ct);
    const recordBytes = baseBytes + addedBytes;
    return { publicKeyBytes, baseBytes, recordBytes, fits: recordBytes <= limit, remainingBytes: limit - recordBytes };
  }
  return { variant, limit, addedBytes, raw: format(pk), spki: format(pk + 22) };
}

// Validate the complete v1 wire format. Additional fields remain forward-compatible.
function validReport(report, variant, limit) {
  if (!report || report.variant !== variant || report.limit !== limit ||
      typeof report.version !== "string" || !/^1\.\d+\.\d+$/.test(report.version)) return false;
  const standard = report.standard;
  const [pk, sk, ct] = standardSizes[variant];
  if (!standard || standard.specification !== "FIPS 203 (final, 2024)" ||
      standard.publicKeyBytes !== pk || standard.privateKeyBytes !== sk ||
      standard.ciphertextBytes !== ct || standard.sharedSecretBytes !== 32) return false;

  // The two field names, punctuation and quotes occupy 32 UTF-8 bytes.
  // Encoding uses padded Base64 for each field separately.
  function matches(format, keyLength) {
    const size = 32 + base64Bytes(keyLength) + base64Bytes(ct);
    return format && format.publicKeyBytes === keyLength && format.recordBytes === size &&
      format.fits === (size <= limit) && format.remainingBytes === limit - size;
  }
  return matches(report.raw, pk) && matches(report.spki, pk + 22);
}
