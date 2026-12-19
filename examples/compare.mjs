// Run from the repository root with Node.js 18 or later.
import { measureRecord } from "../qorienta-sizing.mjs";

const variant = 768;
const limit = 3072;

try {
  const report = await measureRecord(variant, limit, {
    signal: AbortSignal.timeout(10000),
  });
  console.log(`ML-KEM-${variant} · ${limit} byte budget`);
  for (const [label, record] of [["Raw", report.raw], ["SPKI", report.spki]]) {
    const difference = Math.abs(record.remainingBytes);
    const status = record.fits ? "free" : "over budget";
    console.log(`${label}: ${record.recordBytes} bytes, ${difference} bytes ${status}`);
  }
} catch (error) {
  console.error("Could not retrieve the example record sizes.", error.message);
  console.error("For the offline check, run: node check-sizing.mjs 768 3072");
  process.exitCode = 1;
}
