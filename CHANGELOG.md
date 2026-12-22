# Changelog

## Enterprise Pilot v2.0 · public companion · December 2026

- Added [three local planning examples](README.md#enterprise-pilot-v20--public-planning-example) covering route reserves, shared teams, prerequisites, review windows and open checks.
- Added editable public plan JSON, product and version validation, comparisons across routes and teams, TypeScript declarations and offline regression tests.
- Kept the sizing SDK at v1.1.0, the HTTP API at v1 and the existing Evidence Replay v1 reader unchanged.

## Evidence Replay 1.0.0 · December 2026

- Added local JSON export, replay and comparisons for the sizing calculator and three synthetic pilot examples.
- Added the offline replay CLI, a versioned data format and tests for byte boundaries, dates, changes and file integrity.
- Preserved the SDK v1.1.0 entry point, API v1 and the existing download files.

## JavaScript SDK 1.1.0 · December 2026

- Added synchronous `measureEnvelope` and TypeScript declarations for sizing synthetic JSON metadata locally.
- Added an [offline CLI](measure-envelope.mjs) and [Python](example.py) and [Go](example.go) examples that reproduce the byte counts.
- Added tests for UTF-8, nested fields, reserved names, input bounds, exact fits and local-only execution.
- Kept `measureRecord`, the original offline CLI and the API v1 request and response formats unchanged.

## JavaScript SDK 1.0.0 · December 2026

- Added `measureRecord(variant, limit, options)` for ML-KEM-512, ML-KEM-768 and ML-KEM-1024.
- Added local input checks, optional cancellation and separate size and fit results for raw and SPKI public keys.
- Included a reproducible offline size check, TypeScript declarations, a runnable example and tests in this repository.
- Validated the complete v1 API response, including the reference sizes and exact-fit arithmetic.
- Published the first GitHub release with SHA-256 checksums and automatic compatibility tests.

## Sizing API v1 · 19 December 2026

The API response includes a `standard` object with the binary lengths for each parameter set. The `raw` and `spki` fields retain their format. This is an API change. The JavaScript module remains at 1.0.0.

[Developer changelog](https://qorienta.com/developers#changelog) · [API reference](docs/API.md)
