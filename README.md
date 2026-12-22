[![QORIENTA — Quantum Security Research & Engineering](https://raw.githubusercontent.com/QORIENTA/.github/main/qorienta.svg)](https://qorienta.com/tools)

# QORIENTA · ML-KEM sizing SDK

[![CI](https://github.com/QORIENTA/QORIENTA/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/QORIENTA/QORIENTA/actions/workflows/ci.yml) · [Releases](https://github.com/QORIENTA/QORIENTA/releases) · [Roadmap](ROADMAP.md)

**JavaScript SDK v1.1.0** · Node.js 18+ · ES modules · No runtime dependencies

Will your ML-KEM record still fit after you add metadata? Measure a synthetic JSON envelope locally, compare raw and SPKI key formats and see how many UTF-8 bytes remain.

[Developer portal](https://qorienta.com/developers) · [API reference](docs/API.md) · [Try the calculator](https://qorienta.com/developers#playground) · [Changelog](CHANGELOG.md)

## Evidence Replay

Save a synthetic case, change a limit or a launch date and see which decision changes. [Replay a record](https://qorienta.com/developers#envelope) or try [Envelope Planner](https://qorienta.com/products/envelope-planner#replay), [Evidence Clock](https://qorienta.com/products/evidence-clock#replay) and [Cutover Rehearsal](https://qorienta.com/products/cutover-rehearsal#replay).

Run `node replay.mjs` for an offline example, or `node replay.mjs case.json` to recheck a downloaded case. [File format, limits and examples](docs/EVIDENCE-REPLAY.md).

## Enterprise Pilot v2.0 · public planning example

Two tasks need five and six days. Can one team finish them in seven? Try the [standalone module](enterprise-pilot.mjs) with Node.js 18+ in this checkout. It has [TypeScript declarations](enterprise-pilot.d.mts) and runs offline with synthetic inputs.

```js
import { defaultPlan, assess, savePlan, loadPlan, comparePlans } from "./enterprise-pilot.mjs";

const baseline = defaultPlan("cutover-rehearsal");
const json = savePlan(baseline);
const plan = loadPlan(json, "cutover-rehearsal");
const result = assess(plan);
console.log(result.parallelDays, result.teamDays, result.daysShort); // 6 11 4
console.log(result.routes.map(route => route.margin)); // [-56, -196, 0] bytes

plan.checks[1].team = "T2";
console.log(assess(plan).daysShort);                 // 0
console.log(comparePlans(baseline, plan).reasons);  // ["C2 team changed"]
```

| Product | What to check |
| --- | --- |
| `envelope-planner` | Every route must retain the chosen reserve. An exact fit fails a positive reserve. Selecting R1 still checks R2 and R3. |
| `evidence-clock` | A check opens if its validity ends before the launch window plus the review buffer. Compare parallel work with one active task per team. |
| `cutover-rehearsal` | Apply both sets of rules. Moving work to another team can close a timing gap while route and evidence issues remain. |

Use synthetic project references P-001 to P-999. Keep three routes R1–R3 and three checks C1–C3 in order. Use whole bytes for `used` and `limit` (1 to 1 billion), and `reserve` (0 to 1 million). Each check takes 1–365 days on T1, T2 or T3. Set `validDays` from 0 to 730 days from today, with 0 for missing evidence. Use a launch window of 1–365 days, a review buffer of 0–365 days and `maxOpen` from 0 to 3.

Both `parallel` and `team` modes honor each check's optional `after` prerequisite. Covered checks need no work. A shared team starts the earliest available check first, breaking ties in table order. This models one possible schedule. A `clear` result means the chosen example thresholds pass. Operational approval stays with the service owner.

**File compatibility.** Save the editable public plan with `savePlan` and reopen it with `loadPlan` for the same product. The plain JSON format `qorienta.public-plan/v2` accepts up to 16 KiB. Review the scope reference and active inputs with `comparePlans`, then recalculate with `assess`. A comparison can match while the plan still needs review. Open older v1 replay files with [Evidence Replay](docs/EVIDENCE-REPLAY.md). Private workshop projects use a separate format. Keep production records and personal data out of the demo.

Run `node --test tests/enterprise-pilot.test.mjs` to reproduce the examples. The pilot version identifies this planning exercise. The sizing SDK remains at v1.1.0.

## Try it in a terminal

Use the repository or a [release archive](https://github.com/QORIENTA/QORIENTA/releases) for [local evaluation](LICENSE). The SDK has no npm release. For production or commercial permissions, contact [developers@qorienta.com](mailto:developers@qorienta.com).

```sh
git clone https://github.com/QORIENTA/QORIENTA.git
cd QORIENTA
node measure-envelope.mjs
```

The [offline example](measure-envelope.mjs) adds `"version":1` to an ML-KEM-768 record. The comma and field take 12 bytes. A raw-key record that had 8 bytes free now exceeds a 3,072-byte limit by 4 bytes.

| Public key format | Fixed record | With version | Budget result |
| --- | ---: | ---: | --- |
| Raw | 3,064 bytes | 3,076 bytes | 4 bytes over |
| SPKI (DER) | 3,092 bytes | 3,104 bytes | 32 bytes over |

## Measure extra fields locally

```js
import { measureEnvelope } from "./qorienta-sizing.mjs";

const report = measureEnvelope(768, 3072, { version: 1 });
console.log(report.addedBytes);         // 12
console.log(report.raw.baseBytes);      // 3064
console.log(report.raw.recordBytes);    // 3076
console.log(report.raw.remainingBytes); // -4
```

Use only synthetic metadata. The synchronous estimator appends fields to the fixed layout and counts compact UTF-8 JSON. It makes no requests and returns no field contents. Try the [local preview](https://qorienta.com/developers#envelope) or see [limits and errors](docs/API.md#local-envelope-estimator).

## Compare the original records over HTTP

Run `node examples/compare.mjs` to call the public API. It accepts only the variant and byte limit. The fixed example does not include the version field.

| Public key format | Key before Base64 | JSON record | Result |
| --- | ---: | ---: | --- |
| Raw | 1,184 bytes | 3,064 bytes | 8 bytes free |
| SPKI (DER) | 1,206 bytes | 3,092 bytes | 20 bytes over budget |

In this example the DER wrapper adds 22 bytes before encoding. The difference becomes 28 bytes in the full record after padded Base64 encoding. Your own field names, formatting and encoding can change the total.

## Call the API from JavaScript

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

The [offline calculator](check-sizing.mjs) builds two example records from [published byte counts](sizing-counts.json) using zero-filled placeholders. Tests use simulated HTTP responses and exercise both offline commands.

### Python and Go

From the repository root, run either example using its standard library. Each program serializes all three variants with both key formats, checks the reference counts and prints the effect of the version field.

```sh
python example.py
go run example.go
```

Both [Python](example.py) and [Go](example.go) print `ML-KEM-768 raw: 3064 -> 3076 bytes` for the raw-key example.

## Evaluate a migration

1. [Explore the tools](https://qorienta.com/tools) or [watch the tour](https://qorienta.com/tools#tour) to choose a test for your team.
2. [Assess your readiness](https://qorienta.com/assessment) and choose a record format and byte limit to evaluate.
3. [Request an SDK pilot](https://qorienta.com/partnerships?project=sdk#proposal) with a synthetic example and a success criterion, such as fitting both key formats within a fixed limit.

The assessment supports planning. A pilot request does not grant production or commercial permissions.

## Version support

GitHub Actions runs the offline tests on Node.js 18 for compatibility and Node.js 22 and 24 for current use. Use a supported Node.js release. Changes to the API contract are tracked in the [changelog](CHANGELOG.md). Report a reproducible issue against the latest release and include your runtime version. The evaluation service has no uptime guarantee.

## Scope and support

The SDK sends only the variant and byte limit as query parameters. It performs no key generation, encryption or security evaluation. Keep keys, personal information and confidential records out of examples and issues.

- [Technical questions and permissions](mailto:developers@qorienta.com)
- [Security reporting](SECURITY.md)
- [Service terms](https://qorienta.com/trust/terms) and [privacy](https://qorienta.com/trust/privacy)
