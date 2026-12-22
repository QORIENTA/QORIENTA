// Offline CLI for public QORIENTA Evidence Replay JSON.
import { webcrypto } from "node:crypto";
import { open } from "node:fs/promises";
import { defaultInput, encode, replay } from "./evidence-replay.mjs";

async function readCase(path) {
  const file = await open(path, "r");
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 16384) throw new Error();
    const bytes = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) throw new Error();
      offset += bytesRead;
    }
    if ((await file.stat()).size !== offset) throw new Error();
    return new TextDecoder("utf-8",{ fatal:true }).decode(bytes);
  } finally { await file.close(); }
}

try {
  const args = process.argv.slice(2);
  const subtle = webcrypto.subtle;
  if (args.length > 2) throw new Error();
  if (!args.length) {
    const start = {...defaultInput("sizing"),profile:"ascii",addedBytes:8};
    const original = await encode(start,subtle);
    const comparison = await replay(original,defaultInput("sizing"),subtle);
    console.log("ML-KEM-768 • raw • 3,072-byte limit");
    console.log("ASCII field:",comparison.saved.rawBytes,"bytes. Accented field:",comparison.current.rawBytes,"bytes.");
    console.log("Review:",comparison.reasons.join(", "));
  } else {
    const original = await readCase(args[0]);
    const next = args[1] && await replay(await readCase(args[1]),null,subtle);
    const outcome = await replay(original,next?.savedInput,subtle);
    const reasons = [...new Set([...outcome.reasons,...(next?.reasons || []).map(s=>"Second file: "+s)])];
    console.log(JSON.stringify({status:reasons.length?"review":"match",reasons,
      reproduced:outcome.reproduce && (next?.reproduce ?? true),
      baseline:outcome.saved,current:outcome.current},null,2));
    if (reasons.length) process.exitCode = 2;
  }
} catch {
  console.error("Cannot replay. Use node replay.mjs [original.json] [current.json] with compatible, unchanged public exports up to 16 KiB.");
  process.exitCode = 1;
}
