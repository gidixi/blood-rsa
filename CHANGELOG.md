# Changelog

Versions follow [Semantic Versioning](https://semver.org). Before 1.0 a minor version may break the API.

## 0.1.0 (2026-12-31)

First version, extracted from `pkg/tls` of Blood at commit `972586c9546a`.

### Added

- Signing and verification with PKCS#1 v1.5 (`RS256`, `RS384`, `RS512`) and PSS (`PS256`, `PS384`, `PS512`).
- Private keys from `PRIVATE KEY` and `RSA PRIVATE KEY`; public keys from `PUBLIC KEY`, `RSA PUBLIC KEY` or their two
  numbers.
- Every Wycheproof vector for PKCS#1 v1.5 signatures with SHA-256, SHA-384 and SHA-512, 2048 to 8192 bits.
- Fuzzing of the PEM and DER readers.
- CI on Linux and Windows.

### Changed from the extracted code

- The DER types and functions are private: they were never meant as API.
- A PEM text over 64 KiB is refused with `BadPem`. Before, one with more than 4 GiB of DER stopped the program.
- The digest, the salt and the PKCS#1 v1.5 block are cleared after signing, as `pkg/tls` does for its own.
