# ML-KEM sizing SDK roadmap

This roadmap covers the SDK and related [public tools](https://qorienta.com/tools). Future items are proposals with no committed release dates.

## Available for evaluation

- [SDK v1.1.0](https://github.com/QORIENTA/QORIENTA/releases/tag/v1.1.0) compares raw and SPKI public keys in compact JSON records and measures extra fields locally. The [Python](example.py) and [Go](example.go) examples reproduce the fixed and versioned byte counts.
- [Record size benchmarks](https://github.com/QORIENTA/quantum-security-benchmarks) cover both formats across all three ML-KEM variants.
- [Quantum Security Toolkit](https://qorienta.com/toolkit) helps teams compare migration priorities, byte limits and approval timing using synthetic examples.
- [Quantum Lab](https://qorienta.com/lab) includes browser experiments with temporary keys.
- [Inside a quantum computer](https://qorienta.com/lab/quantum-computer) demonstrates a superconducting system as an interactive 3D cutaway.
- [SatoshiQuantum simulator](https://qorienta.com/lab/simulator) replays one event timeline under two approval policies to compare decisions before and after expiry.

Use the [readiness assessment](https://qorienta.com/assessment) to plan an evaluation or [request an SDK pilot](https://qorienta.com/partnerships?project=sdk#proposal) with a synthetic record and a target byte limit.

## Proposed next steps

| Area | User benefit | How to check it |
| --- | --- | --- |
| SDK examples | Compare how serializers encode non-ASCII metadata | Check UTF-8 and escaped field lengths against compact JSON fixtures. |
| Lab accessibility | Run each demonstration without a pointing device | Complete a keyboard walkthrough with clear focus and labels. |
| Simulator | Compare more than two timelines | Preserve the event order across comparisons and verify that replaying the same input produces the same decisions. |

Send technical feedback to [developers@qorienta.com](mailto:developers@qorienta.com). Public project updates appear on the [engineering page](https://qorienta.com/engineering).
