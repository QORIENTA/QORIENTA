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
  if (result.variant !== variant || result.limit !== limit || !result.raw || !result.spki) {
    throw new Error("Unexpected QORIENTA sizing response.");
  }
  return result;
}
