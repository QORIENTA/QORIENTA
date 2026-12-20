# Engineering roadmap

This roadmap describes priorities for public tools. Future items are proposals with no committed release dates.

## Available for evaluation

- [ML-KEM sizing SDK](https://github.com/QORIENTA/QORIENTA) compares two JSON formats and measures extra fields locally. The [Python](example.py) and [Go](example.go) examples reproduce the fixed and versioned byte counts.
- [Quantum Lab](https://qorienta.com/lab) includes browser experiments with temporary keys.
- [Inside a quantum computer](https://qorienta.com/lab/quantum-computer) demonstrates a superconducting system as an interactive 3D cutaway.
- [SatoshiQuantum simulator](https://qorienta.com/lab/simulator) illustrates how an approval quorum interacts with expiry.

## Proposed next steps

| Area | User benefit | How to check it |
| --- | --- | --- |
| SDK examples | Compare how serializers encode non-ASCII metadata | Check UTF-8 and escaped field lengths against compact JSON fixtures. |
| Lab accessibility | Run each demonstration without a pointing device | Complete a keyboard walkthrough with clear focus and labels. |
| Simulator | Compare expiry and approval policies | Replay a synthetic event list under two policies and compare outcomes. |

Send technical feedback to [developers@qorienta.com](mailto:developers@qorienta.com). Public project updates appear on the [engineering page](https://qorienta.com/engineering).
