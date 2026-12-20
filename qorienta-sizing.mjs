/**
 * QORIENTA sizing SDK v1.0.0 | https://qorienta.com/developers
 * Node.js 18+ and same-origin browser modules. No external dependencies.
 * Uses published ML-KEM example records only. Never supply keys or payloads.
 *
 * @param {512 | 768 | 1024} variant ML-KEM parameter set
 * @param {number} limit Storage limit in bytes
 * @param {{signal?: AbortSignal}} [options]
 */
export async function measureRecord(variant, limit, { signal } = {}) {
  if (![512, 768, 1024].includes(variant)) {
    throw new RangeError("Choose variant 512, 768 or 1024.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 1_000_000_000) {
    throw new RangeError("Choose a whole byte limit from 1 to 1000000000.");
  }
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

// Validate the complete v1 wire format. Additional fields remain forward-compatible.
function validReport(report, variant, limit) {
  if (!report || report.variant !== variant || report.limit !== limit ||
      typeof report.version !== "string" || !/^1\.\d+\.\d+$/.test(report.version)) return false;
  const standard = report.standard;
  const [pk, sk, ct] = {
    512: [800, 1632, 768], 768: [1184, 2400, 1088], 1024: [1568, 3168, 1568]
  }[variant];
  if (!standard || standard.specification !== "FIPS 203 (final, 2024)" ||
      standard.publicKeyBytes !== pk || standard.privateKeyBytes !== sk ||
      standard.ciphertextBytes !== ct || standard.sharedSecretBytes !== 32) return false;

  // The two field names, punctuation and quotes occupy 32 UTF-8 bytes.
  const base64Bytes = n => 4 * Math.ceil(n / 3);
  function matches(format, keyLength) {
    const size = 32 + base64Bytes(keyLength) + base64Bytes(ct);
    return format && format.publicKeyBytes === keyLength && format.recordBytes === size &&
      format.fits === (size <= limit) && format.remainingBytes === limit - size;
  }
  return matches(report.raw, pk) && matches(report.spki, pk + 22);
}
