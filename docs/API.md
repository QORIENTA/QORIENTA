# ML-KEM sizing API v1

[README](../README.md) · [Interactive playground](https://qorienta.com/developers#playground)

Check whether a published example JSON record fits a storage limit. Each record holds a Base64-encoded public key and ciphertext. The `raw` example uses the unwrapped key. The `spki` example wraps the key in SubjectPublicKeyInfo before encoding.

**The HTTP endpoint accepts only two numeric inputs.** Use the [local estimator](#local-envelope-estimator) for additional synthetic JSON fields. Never supply actual key material, ciphertexts or confidential records.

## Local envelope estimator

SDK v1.1.0 adds `measureEnvelope(variant, limit, metadata = {})`. It runs synchronously in the calling process without HTTP or file access. Pass the same numeric inputs as `measureRecord` plus one plain JSON object. The object supplies **additional top-level fields**, keeping the reference key and ciphertext unchanged.

```js
import { measureEnvelope } from "./qorienta-sizing.mjs";

const report = measureEnvelope(768, 3072, { version: 1 });
console.log(report.raw.baseBytes);      // 3064
console.log(report.addedBytes);         // 12
console.log(report.raw.recordBytes);    // 3076
console.log(report.raw.remainingBytes); // -4
```

The result contains `variant`, `limit`, `addedBytes`, `raw` and `spki`. Each format includes the original `baseBytes` plus `publicKeyBytes`, `recordBytes`, `fits` and `remainingBytes` for the extended record. An empty object adds zero bytes. A nonempty object adds the compact UTF-8 size of `JSON.stringify(metadata)` minus one byte because a comma replaces both outer braces. The estimator returns no input fields.

| Input rule | Behavior |
| --- | --- |
| Metadata | Plain objects, dense arrays, strings, booleans, finite JSON numbers with safe integers, and null. The root must be a plain object. |
| Reserved names at any depth | `publicKey`, `ciphertext`, `privateKey`, `secretKey`, `sharedSecret`, `__proto__`, `constructor`, `prototype`, `toJSON`. Matches ignore case. |
| Bounds | At most 4,096 compact UTF-8 bytes, 256 values and eight container levels. Both counts include the root. |
| Errors | `TypeError` for non-JSON values, accessors or reserved names. `RangeError` for invalid variant, limit, size, depth or value count. |

Use synthetic fields only. A name check cannot recognize secrets in arbitrary strings. Use unique property names. JavaScript JSON parsing keeps the last duplicate name and normalizes number formatting. Other serializers may escape Unicode differently or add whitespace. Always check your final application encoding.

### Run the offline example

Save [measure-envelope.mjs](../measure-envelope.mjs) beside [qorienta-sizing.mjs](../qorienta-sizing.mjs). With no arguments the CLI uses 768, 3072 and `{"version":1}`. It accepts up to 4,096 UTF-16 code units of JSON text before parsing. The following examples use POSIX shell quoting.

```sh
node measure-envelope.mjs
node measure-envelope.mjs 512 2200 '{"version":1,"labels":["demo"]}'
```

The CLI writes JSON to standard output. Invalid input produces a message on standard error and a nonzero exit code. For independent serialization checks, run `python example.py` or `go run example.go` from the repository root beside `sizing-counts.json`.

## JavaScript SDK v1.1.0 · HTTP client

Run this example as an ES module beside [qorienta-sizing.mjs](../qorienta-sizing.mjs) in Node.js 18 or later. The SDK also supports same-origin browser modules on `https://qorienta.com`.

```js
import { measureRecord } from "./qorienta-sizing.mjs";

const result = await measureRecord(768, 3072, {
  signal: AbortSignal.timeout(5000),
});
console.log(result.raw.fits);            // true
console.log(result.spki.remainingBytes); // -20
```

`measureRecord(variant, limit, options?)` returns a promise for the parsed API response.

| Argument | Accepted value |
| --- | --- |
| `variant` | Number `512`, `768` or `1024` |
| `limit` | Integer from `1` through `1000000000` bytes, inclusive |
| `options.signal` | Optional `AbortSignal`. The example sets a five-second timeout. |

Invalid numbers and numeric strings reject with `RangeError` before any request. The SDK omits credentials, rejects redirects and forwards cancellation to `fetch`. A non-2xx response rejects with an error containing the HTTP status. After parsing JSON, the SDK checks the request parameters, v1 version, standard byte counts and both records. Missing or inconsistent sizes, fit decisions and remaining byte counts reject with an unexpected response error.

## HTTP request

```sh
curl "https://qorienta.com/api/v1/sizes?variant=768&limit=3072"
```

Supply each parameter once as decimal digits without separators or leading zeros. Send no request body. Missing, repeated, unknown or invalid parameters return HTTP 400 with a JSON `error` message.

## HTTP 200 response

```json
{
  "version": "1.0.0",
  "variant": 768,
  "limit": 3072,
  "standard": {
    "specification": "FIPS 203 (final, 2024)",
    "publicKeyBytes": 1184,
    "privateKeyBytes": 2400,
    "ciphertextBytes": 1088,
    "sharedSecretBytes": 32
  },
  "raw": {
    "publicKeyBytes": 1184,
    "recordBytes": 3064,
    "fits": true,
    "remainingBytes": 8
  },
  "spki": {
    "publicKeyBytes": 1206,
    "recordBytes": 3092,
    "fits": false,
    "remainingBytes": -20
  }
}
```

`standard` gives binary lengths only. Each format reports the key size before Base64 encoding and the full serialized size in `recordBytes`. The raw-key record leaves 8 bytes free. The SPKI record exceeds the limit by 20 bytes. An exact fit returns `fits: true` and `remainingBytes: 0`.

## Reproduce the byte count

Use compact UTF-8 JSON with no whitespace or trailing newline. The empty template is exactly 32 bytes.

```json
{"publicKey":"","ciphertext":""}
```

Fill each string separately with padded Base64. For a binary field of length `n`, the encoded length is `4 × ceil(n / 3)`. The ML-KEM-768 example uses 1,088 ciphertext bytes, which encode to 1,452 characters.

| Key format | Key bytes | Base64 characters | Full example record |
| --- | ---: | ---: | ---: |
| Raw | 1,184 | 1,580 | 32 + 1,580 + 1,452 = 3,064 bytes |
| SPKI (DER) | 1,206 | 1,608 | 32 + 1,608 + 1,452 = 3,092 bytes |

The 28-byte difference applies to this encoding and these examples. The binary lengths come from [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final). The SPKI wrapper and JSON layout are separate formatting choices.

## Offline check

Keep [check-sizing.mjs](../check-sizing.mjs) and [sizing-counts.json](../sizing-counts.json) together. From the repository root, run

```sh
node check-sizing.mjs 768 3072
```

The script uses zero-filled placeholders, checks the serialized sizes against the bundled counts and prints `variant`, `limit`, `raw` and `spki`. It makes no network requests. The defaults are `768` and `3072`.

Use the offline script for repeated checks. The [public evaluation API](https://qorienta.com/developers#usage) requires no account, token or payment and offers no uptime guarantee. If your field names, formatting or encoding differ, measure your own serialized record locally.
