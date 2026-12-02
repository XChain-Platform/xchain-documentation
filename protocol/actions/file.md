<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform Action - FILE
This action uploads a file including file metadata. The action also supports **token-gated cryptographically secure files**, encrypted on-chain such that only holders of a specific token can decrypt them. Gating is enabled by populating the optional `GATE_TICKER`, `ENCRYPTION_METHOD`, and `KEY_HASH` fields, with an optional `GATE_MIN_AMOUNT` to require a minimum holding rather than any holding. See [Token-Gated Content](../token-gated-content.md) for the end-to-end design.

## PARAMS
| Name                | Type   | Description                                                              |
| ------------------- | ------ | ------------------------------------------------------------------------ |
| `VERSION`           | String | Format Version                                                           |
| `FILE_HASH`         | String | (versions 1 and 2) Hash that binds the ordered part digests              |
| `TOTAL_PARTS`       | String | (version 1) Number of parts                                               |
| `TOTAL_BYTES`       | String | (version 1) Total stored bytes across all parts                           |
| `PART_INDEX`        | String | (version 2) Zero-based part position                                      |
| `NAME`              | String | Name of the file                                                         |
| `TYPE`              | String | MIME Type of the file                                                    |
| `TITLE`             | String | Title of the file                                                        |
| `MEMO`              | String | An optional memo to include                                              |
| `GATE_TICKER`       | String | (optional) Token ticker that gates this file. Empty = public file.       |
| `ENCRYPTION_METHOD` | String | (optional) Encryption method code. `1` = AES-256-GCM. Required when gated. |
| `KEY_HASH`          | String | (optional) Hex `sha256(K)` of the symmetric key. Required when gated.    |
| `GATE_MIN_AMOUNT`   | String | (optional) Minimum balance of `GATE_TICKER` at which the content unlocks. Empty = any holder. |
| `COMPRESSION`       | String | (optional) How the stored bytes are compressed. Empty/absent = raw (every historical FILE). `1` = deflate-raw. Other values reserved. |

## Formats

### Version `0`
- `VERSION|NAME|TYPE|TITLE|MEMO|GATE_TICKER|ENCRYPTION_METHOD|KEY_HASH|GATE_MIN_AMOUNT|COMPRESSION`

The gating fields are optional and appended after `MEMO`. The encoder strips trailing empty fields, so a non-gated file serializes to the compact `FILE|0|NAME|TYPE|TITLE|MEMO` form and is wire-compatible with software that predates the gating extension. The same holds for `GATE_MIN_AMOUNT`: an eight-field gated FILE is byte-identical to what it was before the field existed, so every historical FILE reads the same way.

## Multi-part files (versions 1 and 2)

A file that does not fit in one transaction can be represented by one manifest and two or more parts. The *original bytes* are the bytes selected by the publisher. The *stored bytes* are the original bytes after optional deflate-raw compression, when compression is smaller and stays within the 150:1 limit. For a gated file, the compressed or raw result is then AES-256-GCM encrypted as `[nonce][tag][ciphertext]`. Each manifest or part is a *piece*. Each piece is carried by its own Taproot commit and reveal pair, called its *envelope*, or by its own Standard P2SH commit and reveal pair.

The wire formats are:

- Version 1 manifest: `VERSION|FILE_HASH|TOTAL_PARTS|TOTAL_BYTES|NAME|TYPE|TITLE|MEMO|GATE_TICKER|ENCRYPTION_METHOD|KEY_HASH|GATE_MIN_AMOUNT|COMPRESSION`. A manifest carries no `rawData`. Fields from `NAME` through `GATE_MIN_AMOUNT` follow version 0 rules, including all gating rules. `COMPRESSION` has the same presentational, never validated meaning as version 0 and is read from the stored action at serve time.
- Version 2 part: `VERSION|FILE_HASH|PART_INDEX`. Its `rawData` is one non-empty slice of the stored bytes. A part cannot appear in a `BATCH`.

Before `FILE_MULTIPART` activates, versions 1 and 2 follow the unchanged version 0 unknown-version path and are rejected as `invalid: VERSION (unknown)`. The activation is live from genesis on mainnet and regtest, and testnet at the arm listed for `FILE_MULTIPART` in [Flag-Day Values](../flag-days.md). Publishers use the median time of the newest 11 blocks and fail closed with `MULTIPART_NOT_ACTIVE` before the applicable time.

`FILE_HASH` is 64-character lowercase hex `sha256(d_0 || ... || d_(N-1))`, where `d_i` is the raw 32-byte SHA-256 digest of part `i`. It binds every byte and the order of all parts. `TOTAL_PARTS` is a decimal integer in `[2, 65535]`; `PART_INDEX` is a decimal integer in `[0, 65534]`; and `TOTAL_BYTES`, the sum of the stored part lengths, is a decimal integer in `[1, 262140000000]`. None may have a leading zero. A bad spelling of any decimal field receives that field's range refusal. In addition to version 0 refusals, malformed pieces are recorded with these reasons:

- `invalid: FILE_HASH (format)`
- `invalid: TOTAL_PARTS (range)`
- `invalid: TOTAL_BYTES (range)`
- `invalid: PART_INDEX (range)`
- `invalid: RAW_DATA (manifest carries no bytes)`
- `invalid: RAW_DATA (empty part)`
- `invalid: VERSION (batch)` for a part in a `BATCH`
- `invalid: FILE_HASH (batch)` on the manifest itself when another `FILE` shares its `BATCH` and no earlier manifest check failed. A version 0 sibling is not refused by this rule; if two manifests share a `BATCH`, each manifest is refused.
- `invalid: FILE_HASH (duplicate manifest)` when the source already has a valid manifest with that hash

The 65,535-part ceiling bounds completion and serving bookkeeping. At that ceiling, hashing the winning part digests and reading one metadata row per part each involve about 10 MB of data. The byte ceiling is 65,535 parts times the 4,000,000-byte per-part block ceiling, or 262,140,000,000 bytes, so it cannot bind before the part count and per-part carrier limits do. Both values are exactly representable as JavaScript numbers. The practical reach is about 25.5 GB with 389,920-byte envelope parts and 531 MB with 8,114-byte Standard parts. Transaction fees and available block space are therefore the practical limits. After assembly, a reader limits inflation with the streamed cap `min(150 * stored bytes, 262140000000)`.

### Completion and identity

A group is identified by `(source_id, FILE_HASH)` and consists of its valid manifest plus valid parts from the same source. For each position, the lowest action index wins; duplicates are ignored. Positions at or above `TOTAL_PARTS` are also ignored. Nothing expires, and missing pieces leave the group pending without serving partial bytes.

The first valid piece that leaves a group with its manifest and every required position creates one terminal completion under that piece's action index. The result is `complete` only if hashing the ordered part digests equals `FILE_HASH` and the part lengths sum to `TOTAL_BYTES`; otherwise it is `mismatch`. A mismatch must be republished under a new hash. Since the completion index is at or above every piece index, rolling back any orphaned piece also removes the completion and permits replay to complete it again.

The manifest's action index is the file id. It follows the version 0 storage path, including `files`, file mappings, and a `gated_files` row when gated, so `LINK`, `mappings_files`, and token pages continue to use that id. A gated manifest joins its pack at its own index even while incomplete, with null raw data. A part writes only part state, so a `LINK` to a part is invalid, while a `LINK` to an incomplete manifest remains valid. Publishers that need the bytes, including Attach Artwork, wait for completion before signing the `LINK`. Icon downloading skips multi-part files.

The manifest action detail exposes `multipart` as `{file_hash, total_parts, parts_received, total_bytes, status}`. Its status is `pending` until a completion exists, then `complete` or `mismatch` from that terminal row.

### Carriers and sending

Software signers use a Taproot envelope on Bitcoin and Litecoin when the source is native P2WPKH or P2TR. Other source types cannot fund that encoder path. On any chain, the Standard P2SH lane is available. Each envelope part holds at most 389,920 bytes; each Standard part holds at most 8,114 bytes. Hardware signers remain single-transaction because current firmware does not sign tapscript or chunk reveals. Watch-only and another-phone flows also remain single-transaction because they support one unsigned PSBT and no reveal transaction.

Core 31's transaction-cluster policy is smaller than two full reveals, so pieces never spend unconfirmed change from another piece. One approval covers the whole file, including every piece value and every funding fee at the approved rate. The publisher funds pieces in manifest-first order in waves of at most 100. Each wave uses one funding transaction with one `customOutputs` output per piece back to the source. Each output covers its piece's quote from the existing upload-method estimator:

- Envelope: `max(ceil(1.25 * rate * envelopePairVbytes), 2 * outputFloor) + 2 * outputFloor`, plus one more `outputFloor` on Litecoin. The encoder floors both the commit fee and the reveal fee at the dust floor, and on Litecoin it adds a second reveal output to meet the minimum stripped size.
- Standard: `max(ceil(1.25 * rate * standardPairBytes), outputFloor) + (k + 1) * outputFloor`, where `k = ceil(partBytes / 476)`; the encoder floors the commit fee at the dust floor.

Here `rate` is the high fee estimate approved for the whole upload and `outputFloor` is 1,000,000 koinu on Dogecoin or the encoder's `dustThreshold` elsewhere. After a wave's funding transaction confirms, its pieces publish with at most eight encoder calls in flight. The next wave is funded only after every piece in the current wave confirms, and its funding transaction spends the confirmed change from the previous wave's funding. Thus at most one wave, about 10 MB of reveals, is unconfirmed at a time. Software signers sign every wave without another approval, later fee increases only slow confirmation, the upload never spends above the approved quote, and Discard remains available. Pieces use `compress: false` because stored bytes were prepared before slicing, and `feePerKb = rate * 1000`. An envelope piece uses `encoding: 'TAPROOT'`, pins its own funding output with `options.exactInputs: true`, and records envelope recovery data. A Standard piece uses `encoding: 'P2SH'` and pins its output for the commit, then records the signed commit hex and transaction id before broadcasting the reveal using that hex and `p2shHash`; it does not use `exactInputs` for the reveal. Piece publication does not use an indexer dry-run.

A publish needs `ceil((TOTAL_PARTS + 1) / 100) + 2 * (TOTAL_PARTS + 1)` transactions, including one funding transaction per wave, the manifest, and all parts. That is 55 transactions for a 26-part file, while a 300-part file uses four waves and 606 transactions. Publishers wait for `multipart.status` to become `complete`, not for a fixed block count. Crash-safe resume records no file bytes: the user selects the original file again, and the publisher verifies its original SHA-256 and resulting `FILE_HASH` before resuming.

## COMPRESSION

`COMPRESSION` tells a reader how to reconstruct the original file from the bytes that are actually on chain. It is **presentational, never consensus**: FILE validity rules do not inspect `rawData`, so an indexer that has never heard of this field produces identical validity verdicts and identical state. What an old reader gets wrong is only the display, and only for files published after it.

That is also why **no reader may ever validate it**. Shipped indexers silently ignore unknown trailing fields, so a reader that rejected a malformed `COMPRESSION` value while others ignored it would fork validity across the fleet. An unknown or invalid code degrades to serving the stored bytes as-is; it never invalidates an action.

**Readers must derive `COMPRESSION` from the stored action string at serve time**, not from a column parsed at ingest. A compressed FILE mined before a given indexer upgraded would otherwise have been stored marker-less and served as deflated garbage forever, even after that indexer caught up.

**Public files.** The encoder compresses by default and keeps the compressed form only when it is genuinely smaller, so already-compressed media (JPEG, MP4, ZIP) silently rides raw. A reader inflates before serving, with a streamed 150:1 ratio guard, and falls back to the stored bytes with an explicit indicator if inflation fails: the field is sender-asserted and a lying one must never crash a reader or produce partial output.

**Gated files are the exception.** On a gated FILE, `COMPRESSION=1` means **inflate after decrypt**: the field describes the plaintext, which the client compressed before encrypting (see [Token-Gated Content](../token-gated-content.md)). Serving layers MUST NOT attempt to inflate ciphertext, and the encoder never sets the field on a gated FILE - it belongs to whoever performed compress-then-encrypt.

## Examples
```
FILE|0|test.txt|text/plain|Test File|This is a test upload
This example uploads a plain text file named test.txt with the `TITLE` of Test File and a `MEMO`. Trailing gating and compression fields are empty and stripped.
```

```
FILE|0|xchain.jpg|image/jpeg|XChain Logo|This is the official XChain Logo
This example uploads a JPEG file with the `TITLE` of XChain Logo and a `MEMO`.
```

```
FILE|0|stems.zip|application/zip|PEPECREATURE Stems|Audio stems for holders|PEPECREATURE|1|abc123...
This example uploads an encrypted ZIP gated by the PEPECREATURE token. `ENCRYPTION_METHOD` `1` = AES-256-GCM. The raw file data is the ciphertext (format `[12-byte nonce][16-byte GCM authentication tag][ciphertext]`); the `KEY_HASH` lets holders verify they received the correct key.
```

## Rules
- When `GATE_TICKER` is non-empty, the SOURCE address must be the **issuer** of the gated token (i.e. the OWNER of the most recent valid `ISSUE` for `GATE_TICKER`). Otherwise the FILE is invalid. Prevents third parties from gating spam content to popular tickers.
- When `GATE_TICKER` is non-empty, that token's ownership must not be currently escrowed (`ORDER` / `SWAP` / `DISPENSER` with `GIVE_OWNERSHIP=1` is open against this `TICK`) (see [Token Ownership Sales](./order.md#token-ownership-sales)). An issuer who has listed ownership for sale is still the OWNER, so this rejects separately from the rule above.
- When `GATE_TICKER` is non-empty, `ENCRYPTION_METHOD` must be `1` (AES-256-GCM). Other values reserved for future algorithms. Publishers **must** emit the literal `1`, but validity is decided by numeric value: after surrounding whitespace is trimmed, the field is valid exactly when JavaScript `Number(value) === 1`. So `01`, `1.0`, `1.`, `+1`, `1e0`, `10e-1`, `.1e1`, `0x1`, `0b1` and `0o1` are all accepted, while `1.5`, `1e5`, `2`, `0`, `-1`, an empty field and a missing field are invalid. The indexer records the integer `1` whatever spelling was signed, so the stored value can differ from the signed bytes. The same rule applies to a version 1 manifest.
- When `GATE_TICKER` is non-empty, `KEY_HASH` must be a 64-character hex string (32 bytes / 256 bits). Publishers **must** emit it lowercase, which is what `sha256` produces, but validity is case-insensitive: an uppercase hash is accepted and the indexer records the canonical lowercase form, so the stored value then differs in case from the bytes the publisher signed. Pack grouping and holder-side key verification both compare the lowercased form, so neither depends on the emitted case.
- When `GATE_TICKER` is non-empty, `rawData` is the ciphertext: `[12-byte nonce][16-byte GCM authentication tag][ciphertext]`.
- `GATE_MIN_AMOUNT`, when present, must be a decimal amount strictly greater than zero (every zero form is invalid), at most 40 characters, digits with at most one `.`, no leading zeros unless the integer part is exactly `0`, a non-empty fractional part whenever a `.` is present, and no more decimal places than min(the gate token's divisibility, 18). A present-but-invalid value makes the FILE invalid rather than being ignored: a FILE is immutable, so a dropped threshold would leave the publisher believing one was in force while the chain recorded none.
- `GATE_MIN_AMOUNT` is only meaningful with a `GATE_TICKER`; on a non-gated FILE it is invalid, since there is no balance to weigh it against.
- `GATE_TICKER` takes the ticker name; see [Index ID References](../index-id-references.md). **Never compact `GATE_TICKER` to `^<tickid>`: write the ticker in full.** A caret resolves during validation, so the FILE is accepted, but the value is stored verbatim. The `SEND` key-handoff rule matches it against each `SEND`'s `TICK` as written below `SEND_CARET_PACK_KEY_ACTIVATION`, and against the ticker name a caret `TICK` resolves to at or above it, so a compacted gate is missed by a `SEND` that writes the ticker name on every network and by every `SEND` once the gate is active, and the file is in effect not gated. Below that gate (which is genesis-active on mainnet) a `SEND` that writes `TICK` as `^<tickid>` also skips the handoff for a gate written in full; see [Index ID References](../index-id-references.md).

## Cost and storage

**A `FILE` pays no XCHAIN protocol fee.** The gas schedule's only per-byte term is
`VM_DEPLOY_PER_BYTE`, which applies to contract deployment, and the static protocol fee
covers `EXECUTE`/`DEPLOY`; `FILE` appears in neither. What a publisher pays is the **native
miner fee** on the host chain, which scales with the bytes actually written, so choosing a
cheaper carrier or letting `COMPRESSION` shrink the payload lowers the real cost directly.

This is a deliberate position, not an oversight. The Taproot envelope and default
compression together make a stored byte roughly 50x cheaper than the legacy chunk lane, and
those bytes live forever in every decoder, indexer and explorer database. Two limits, not a
fee, are what bound that growth:

- the per-encoding payload ceiling (`ENVELOPE_MAX_PAYLOAD` for envelope-carried actions,
  8,192 compiled bytes for the legacy lanes), enforced identically in the block and mempool
  paths, and
- the serve-time decompression ratio cap, which bounds what a crafted payload can inflate to
  in a reader.

The encoder applies the envelope ceiling to the uncompressed file, so `COMPRESSION` lowers
the cost of a file that fits but does not raise the largest file the envelope accepts; see
[Taproot envelope: Choosing it](../taproot-envelope.md#choosing-it).

If FILE volume ever makes storage growth an operational problem, the ceiling is the lever to
reach for. Anyone sizing indexer or explorer capacity should plan against the ceiling and
expected FILE rate rather than assuming a fee throttles demand, because none does.

## Pack semantics
Two or more gated `FILE` actions by the same **publisher** with the same `GATE_TICKER` **and** the same `KEY_HASH` form a **pack**; they share a symmetric key and unlock together. Pack membership is implicit in that triple; the protocol does not need a separate "pack" concept. A pack's effective unlock threshold is the MINIMUM `GATE_MIN_AMOUNT` across its files, and any file in it without a threshold makes the whole pack unconditional, because one key unlocks all of them. The publisher is part of the key because token ownership transfers: without it, a former issuer's files would keep setting the threshold for a token they no longer control. See [Token-Gated Content](../token-gated-content.md) for details and use cases.

## Notes
- Raw file data is uploaded by specifying it as `rawData` to the XChain encoder.
- `TYPE` can be any MIME type supported at https://www.iana.org/assignments/media-types/media-types.xhtml
- `TYPE` examples :
  - `text/plain` = Text File
  - `text/html`  = HTML File
  - `text/csv` = Comma Separated Values File
  - `image/jpeg` = JPEG File
  - `image/png` = PNG File
  - `image/gif` = GIF File
- A `FILE` may appear inside a `BATCH`, typically paired with a `MESSAGE` v2 (ECIES) so that an issuer publishing a gated file commits the recoverable key in the same transaction as the encrypted file. See [`BATCH`](./batch.md) and [Token-Gated Content](../token-gated-content.md).
- To officially associate an uploaded `FILE` with a `TICK` (e.g. NFT artwork or related content), the token's owner broadcasts a [`LINK`](./link.md) with the `FILE` in `COIN1` and the token's `ISSUE` in `COIN2` (only the `COIN2` side is owner-validated), see the [NFT Standard](../nft-standard.md).

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
