# Changelog

## JavaScript SDK 1.0.0 · December 2026

- Added `measureRecord(variant, limit, options)` for ML-KEM-512, ML-KEM-768 and ML-KEM-1024.
- Added local input checks, optional cancellation and separate size and fit results for raw and SPKI public keys.
- Included a reproducible offline size check, TypeScript declarations, a runnable example and tests in this repository.
- Validated the complete v1 API response, including the reference sizes and exact-fit arithmetic.
- Published the first GitHub release with SHA-256 checksums and automatic compatibility tests.

## Sizing API v1 · 19 December 2026

The API response includes a `standard` object with the binary lengths for each parameter set. The `raw` and `spki` fields retain their format. This is an API change. The JavaScript module remains at 1.0.0.

[Developer changelog](https://qorienta.com/developers#changelog) · [API reference](docs/API.md)
