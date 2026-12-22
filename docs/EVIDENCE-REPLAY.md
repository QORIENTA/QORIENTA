# QORIENTA Evidence Replay

A local comparison for synthetic cases. The same JavaScript module runs in the website and the CLI. Download a JSON example on a product page, change one setting, then replay the saved case to explain the difference. Keep both files to compare them later.

## Run offline

Node.js 18 or newer is sufficient. No installation, API key or internet connection is required after downloading the repository.

```sh
node replay.mjs
node replay.mjs original.json
node replay.mjs original.json changed.json
node --test
```

The first command compares two ML-KEM-768 examples. With a raw key and a 3,072-byte budget, the field `{"x":"e"}` fits exactly. The field `{"x":"é"}` brings the record to 3,073 bytes. The example uses compact UTF-8 JSON with no extra whitespace or Unicode escaping.

For file checks, exit code 0 means the record reproduced with no review flags. Code 2 means review is needed. Code 1 means the file, parameters or invocation could not be used. Reproducing an overrun is a successful replay. A match does not grant launch approval or certify security.

## Use the module

```js
import { webcrypto } from "node:crypto";
import { defaultInput, encode, replay } from "./evidence-replay.mjs";

const before = defaultInput("cutover-rehearsal", 0);
const file = await encode(before, webcrypto.subtle);
const after = defaultInput("cutover-rehearsal", 2);
const comparison = await replay(file, after, webcrypto.subtle);
console.log(comparison.reasons, comparison.saved, comparison.current);
```

Browsers on HTTPS can omit the final Web Crypto argument. Pass null as the second argument to recheck the saved inputs alone. The returned baseline and current values are calculated locally. When `reproduce` is false, the stored numbers could not be confirmed.

## What each example measures

| Example | Inputs and interpretation |
| --- | --- |
| [Developer calculator](https://qorienta.com/developers#envelope) | Compare raw and SPKI record sizes. A custom field profile stores the number of extra bytes only. Different custom content with the same byte length is indistinguishable. |
| [Envelope Planner](https://qorienta.com/products/envelope-planner#replay) | Compare the record budget with the signing, gateway and queue limits. Display the first overrun separately from a shortfall in the requested spare space. |
| [Evidence Clock](https://qorienta.com/products/evidence-clock#replay) | Compare 1, 4 and 8 March 2028 from a fixed review on 24 February. The last valid UTC day is included. A buffer brings reviews forward. The record's own validity is separate from the five example checks. |
| [Cutover Rehearsal](https://qorienta.com/products/cutover-rehearsal#replay) | Compare the original plan, increased gateway and queue limits, and a later launch. Time available assumes parallel work. Open checks still need to be completed. |

The public settlement example uses fixed, independent size increments of 128, 1,091 and 1,139 bytes over its example record. These are illustrative inputs. The raw and SPKI example lengths come from the [sizing SDK](API.md). No live service is measured.

## File contract

`qorienta.evidence-replay/v1` is UTF-8 JSON up to 16 KiB. Preserve the exported order and values. These public files are separate from offline enterprise workspaces.

- `versions` identifies the engine, SDK, SDK source revision, fixture and review rules.
- `input` contains the example, scenario index and applicable size or date settings. Profiles are none, ascii, accent, version or custom. Space reserve is 0 or 128 bytes. The date buffer is 0, 1 or 7 days.
- `result` contains expected counts, margins and applicable schedule decisions. The module recalculates them using the installed version and reports any difference.
- `digest` is the SHA-256 checksum of the compact export before adding the digest. It detects accidental changes. Anyone can create a new checksum. It does not authenticate the author.

The comparison flags changed versions, input counts, profiles, policies, dates and expired evidence. A mismatched checksum, unsupported schema, incompatible product or invalid settings stop the replay. The tool accepts no credentials or real messages. It makes no network requests. Share exported scenario details only with authorized recipients.

## Measurement references

- [NIST FIPS 203, Table 3](https://csrc.nist.gov/pubs/fips/203/final) for raw lengths.
- [RFC 9935 §4](https://www.rfc-editor.org/rfc/rfc9935.html#section-4) for the SPKI representation.
- [RFC 4648 §4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4) for padded Base64.

The [tests](../tests/evidence-replay.test.mjs) compare 94 distinct size cases to compact JSON serialization using length-only placeholders. They cover exact fits and neighboring limits, file validation and schedule changes. No cryptographic key generation or private research data is involved. See the [evaluation license](../LICENSE).
