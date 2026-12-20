// Offline CLI and runnable SDK example. Use synthetic fields only.
import { measureEnvelope } from "./qorienta-sizing.mjs";

const args = process.argv.slice(2);
const [variant = "768", limit = "3072", text = '{"version":1}'] = args;

try {
  if (args.length > 3 || !["512", "768", "1024"].includes(variant) || !/^[1-9][0-9]{0,9}$/.test(limit)) {
    throw new RangeError("Usage: node measure-envelope.mjs [variant] [byte-limit] [synthetic-json-object]");
  }
  if (text.length > 4096) throw new RangeError("Enter at most 4,096 characters.");
  const report = measureEnvelope(Number(variant), Number(limit), JSON.parse(text));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? "Enter valid JSON with double-quoted field names." : error.message);
  process.exitCode = 1;
}
