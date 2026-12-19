<p align="center">
  <img src="assets/qorienta.png" width="64" height="64" alt="QORIENTA">
</p>

# QORIENTA · ML-KEM sizing SDK

**JavaScript SDK v1.0.0** · Node.js 18+ · ES modules · No runtime dependencies

How much space does an ML-KEM public key and ciphertext take in a JSON record? Compare two public key formats against a byte budget before you choose a storage limit.

[Developer portal](https://qorienta.com/developers) · [API reference](docs/API.md) · [Try the calculator](https://qorienta.com/developers#playground) · [Changelog](CHANGELOG.md)

## Try it in a terminal

```sh
git clone https://github.com/khaledalkamel1996-dot/QORIENTA.git
cd QORIENTA
node examples/compare.mjs
```

The [example](examples/compare.mjs) calls the public API with ML-KEM-768 and a 3,072-byte limit. No API key or package installation is required.

| Public key format | Key before Base64 | JSON record | Result |
| --- | ---: | ---: | --- |
| Raw | 1,184 bytes | 3,064 bytes | 8 bytes free |
| SPKI (DER) | 1,206 bytes | 3,092 bytes | 20 bytes over budget |

In this example the DER wrapper adds 22 bytes before encoding. The difference becomes 28 bytes in the full record after padded Base64 encoding. Your own field names, formatting and encoding can change the total.

## Use the SDK

Save this example as `demo.mjs` beside [qorienta-sizing.mjs](qorienta-sizing.mjs) and run `node demo.mjs`.

```js
import { measureRecord } from "./qorienta-sizing.mjs";

const report = await measureRecord(768, 3072);
console.log(report.raw.fits);            // true
console.log(report.spki.remainingBytes); // -20
```

Choose `512`, `768` or `1024` and an integer limit from 1 to 1,000,000,000 bytes. The [API guide](docs/API.md) covers cancellation, response fields, HTTP examples and errors. [TypeScript declarations](qorienta-sizing.d.mts) are included.

## Work offline

```sh
node check-sizing.mjs 768 3072
node --test tests/sizing.test.mjs
```

The [offline calculator](check-sizing.mjs) builds two example records from [published byte counts](sizing-counts.json) using zero-filled placeholders. The tests use simulated HTTP responses and exercise the offline command directly.

## Scope and support

The SDK sends only the variant and byte limit as query parameters. It performs no key generation, encryption or security evaluation. Keep keys, personal information and confidential records out of examples and issues.

- [Technical questions and permissions](mailto:developers@qorienta.com)
- [Security reporting](SECURITY.md)
- [Service terms](https://qorienta.com/trust/terms) and [privacy](https://qorienta.com/trust/privacy)
