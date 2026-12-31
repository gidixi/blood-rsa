# Security

> **Early and unaudited.** No independent expert has reviewed this code, and Blood itself is pre-alpha. Do not protect
> anything of value with it.

## Report a vulnerability

Use **Report a vulnerability** in the Security tab of this repository. Please do not open a public issue. Include the
version or commit, the output of `blood --version`, your system, and the smallest example that shows the problem.
Only the latest version gets fixes.

## What it is meant to resist

- **Forged signatures.** The whole padded block is compared, byte for byte. There is no parser to confuse.
- **Hostile keys and PEM texts.** One strict reading or an error. Sizes are bounded. A private key is accepted only if
  its numbers agree with each other and its two primes pass a primality test.
- **Someone who measures how long a signature takes.** While signing, neither branches nor memory addresses depend on
  the private numbers. Each signature also blinds its base and its exponents.
- **A computing fault.** Each signature is verified before it is given out; a wrong one could reveal the primes.
- **A key left in memory.** `wipe` clears the package's copy, and the compiler refuses a program that forgets it.

## What it does not resist

- **Physical measurement of repeated PKCS#1 v1.5 signatures.** `sign_pkcs1` takes no random bytes, so its blinding comes
  from the key and the message: signing one message again repeats the same computation. Someone who measures power or
  radiation can average many such runs. `sign_pss` with a fresh seed does not have this problem.
- **Timing while a key is read.** `PrivateKey.from_pem` is not constant-time as a whole. The sizes of the numbers show,
  and the last few bytes of the PEM text go through a lookup table. Do not let others make you read a key again and
  again while they measure.
- **Your copy of the PEM text**, which the package cannot clear, and copies in registers, swap or a crash dump.
- **A reused PSS seed.** Use 32 fresh random bytes each time.
- **The wrong algorithm.** Choose it yourself, never from the token's header.

## How it was checked

On 31 December 2026, with Blood 0.0.27 on x86-64, by the authors' tools and not by an independent auditor:

| What | How | Result |
|---|---|---|
| Timing, Linux | Valgrind, with the private numbers marked as undefined; PKCS#1 v1.5 with 2048, 3072 and 4096 bits, PSS with 2048 | While signing, 4 branches depend on them: one on whether the key and the result are sound, three on the finished signature |
| Division | Disassembly of the same program | No division instruction in this package's functions |
| Timing, Windows | Every instruction of an RSA-2048 PKCS#1 v1.5 signature recorded, for 4 keys | The same 32.65 million instructions. PSS, for 2 keys: the same but for 5 that touch a new stack page. Memory addresses were not compared |
| `wipe` | Search of the process memory for pieces of the key | 12 found before, none after |

Linux builds with other optimization settings gave the same 4 branches just before the last changes, which did not touch
the arithmetic. ARM64 was not checked. A new compiler version can change all of this, and these checks are not part of
CI: repeat them when you change the compiler.
