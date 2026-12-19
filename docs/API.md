# ML-KEM sizing API v1

[README](../README.md) · [Interactive playground](https://qorienta.com/developers#playground)

Check whether a published example JSON record fits a storage limit. Each record holds a Base64-encoded public key and ciphertext. The `raw` example uses the unwrapped key. The `spki` example wraps the key in SubjectPublicKeyInfo before encoding.

**Use only the two numeric inputs.** Never send keys, ciphertexts or confidential records. These tools calculate byte counts without performing cryptography.

## JavaScript SDK v1.0.0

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

Invalid numbers and numeric strings reject with `RangeError` before any request. The SDK omits credentials, rejects redirects and forwards cancellation to `fetch`. A non-2xx response rejects with an error containing the HTTP status. After parsing JSON, the SDK checks that the variant and limit match and both format objects are present.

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

## Offline check

Keep [check-sizing.mjs](../check-sizing.mjs) and [sizing-counts.json](../sizing-counts.json) together. From the repository root, run

```sh
node check-sizing.mjs 768 3072
```

The script uses zero-filled placeholders, checks the serialized sizes against the bundled counts and prints `variant`, `limit`, `raw` and `spki`. It makes no network requests. The defaults are `768` and `3072`.

Use the offline script for repeated checks. The [public evaluation API](https://qorienta.com/developers#usage) requires no account, token or payment and offers no uptime guarantee. If your field names, formatting or encoding differ, measure your own serialized record locally.
