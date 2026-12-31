# rsa

RSA signatures for [Blood](https://github.com/anomalyco/blood): `RS256` and its relatives, in pure Blood, with no
dependency and no capability.

> **Early and unaudited.** Nobody independent has reviewed this code. Do not protect anything of value with it.
> Developed with AI assistance.

| Scheme | JWT names | Sign | Verify |
|---|---|---|---|
| PKCS#1 v1.5 | `RS256`, `RS384`, `RS512` | yes | yes |
| PSS, salt as long as the digest | `PS256`, `PS384`, `PS512` | yes | yes |

## Install

```sh
blood pkg add github:gidixi/blood-rsa@v0.1.0 --name rsa
```

Tested with Blood 0.0.27 on Linux and Windows, x86-64. Blood is pre-alpha: another version may need changes here.

## Use

```blood
let key = rsa.PrivateKey.from_pem(pem)?          // PRIVATE KEY or RSA PRIVATE KEY
defer key.wipe()                                 // required: clears the key from memory
let sig = key.sign_pkcs1(.Sha256, message)?      // RS256

let public = rsa.PublicKey.from_pem(public_pem)? // PUBLIC KEY or RSA PUBLIC KEY
public.verify_pkcs1(.Sha256, message, sig.view_of())?  // fails with BadSignature
```

The signature of a JSON Web Token, over `header.payload` already in base64url:

```blood
let sig = key.sign_pkcs1(.Sha256, signing_input)?
let token = "$signing_input.${std.enc.base64_str(sig.view_of(), .UrlNoPad)}"
```

PSS needs 32 fresh random bytes for each signature:

```blood
let random = std.sys.Random.bytes(32)?
let seed: [u8; 32] = [0; 32]
for i: u64 in 0..32 { seed[i] = random[i] }
let sig = key.sign_pss(.Sha256, message, seed)?  // PS256
```

- `PublicKey.from_parts(n, e)` takes the two numbers of a JWK, decoded from base64url.
- `from_pem` for a private key checks everything, the two primes included, and is much slower than a signature. Read
  the key once and keep it.
- `wipe` clears the package's copy of the key. The PEM text is yours: clear it too, for example with
  `std.crypto.Wipe.wipe_in_place`.
- When you check a token, choose the algorithm yourself. Never take it from the token's header.

## Limits

- Private keys of 2048 to 4096 bits, public keys up to 8192, public exponent from 65537.
- **No encryption and no key generation.** Make keys with `openssl genrsa -out key.pem 2048`.
- Password-protected keys are refused with `EncryptedKey`; certificates are not read.
- PSS with another salt length, or another hash for the mask, is refused.
- PEM is read strictly: one block, no text around it, at most 64 KiB. DER must be canonical.

[SECURITY.md](SECURITY.md) says what is protected, what is not, and how it was checked.

## Who wrote what

**Written for this package**, copyright (c) 2026 gidixi <g.desolda@gmail.com>:

- the public API and the key types (most of `key`), and the public key formats;
- PKCS#1 v1.5 signing (in `sign`);
- the tests of keys and signatures, the fuzzing, the Wycheproof runner and the comparison with Node;
- the CI and the documentation.

**Taken from Blood**, copyright (c) 2026 Anomaly: `pkg/tls` at commit `972586c9546a`, where it is private and serves
only TLS. The arithmetic (`mont`, `verify`, most of `sign`), the DER and PEM readers and their tests are copied with
small changes. The reading of private keys in `key` is adapted from its server configuration.

Both parts are under the MIT license in [LICENSE](LICENSE). The test vectors of Project Wycheproof have their own: see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Tests

```sh
blood test                                                   # units, OpenSSL's answers, damaged keys, short fuzzing
blood test src/fuzz_tests.blood --fuzz 60s                   # longer fuzzing of PEM and DER, 60 s for each test
blood run rsa_wycheproof.main -- wycheproof/vectors          # all of Wycheproof for RS256, RS384 and RS512
blood build rsa_cross.main -o cross/rsa-cross.exe            # then random keys and messages against Node
node cross/run.mjs cross/rsa-cross.exe 18
```
