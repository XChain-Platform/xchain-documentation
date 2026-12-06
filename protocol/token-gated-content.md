<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Token-Gated Content

Token-gated content is XChain's protocol-native mechanism for publishing files that are readable only by holders of a specific token. Files are encrypted on-chain with a symmetric key, and the key is delivered to each holder through standard ECIES messaging. Owning the token cryptographically grants the ability to decrypt, without an on-chain unlock transaction, without third-party infrastructure, and without storing the content off-chain.

This is the platform's first cryptographically secure publishing capability. It composes three existing primitives, the [`FILE`](./actions/file.md) ACTION, the [`MESSAGE`](./actions/message.md) ACTION (ECIES mode), and the [`BATCH`](./actions/batch.md) ACTION, by appending four optional fields (`GATE_TICKER`, `ENCRYPTION_METHOD`, `KEY_HASH`, `GATE_MIN_AMOUNT`) to `FILE` metadata and adding one indexer rule on `SEND`. FILE format 0 carries a single-transaction file, while formats 1 and 2 carry a multi-part file. No new ACTIONs or external infrastructure are needed.

---

## What it lets a creator do

- **Publish a single encrypted file** that anyone running an XChain node can see on-chain but only token holders can decrypt and read.
- **Publish a multi-file pack** that unlocks atomically, owning the token decrypts every file in the pack with a single key.
- **Set a minimum holding** with `GATE_MIN_AMOUNT`, so content unlocks at a balance rather than at the first satoshi of the token. Holders below the threshold receive no key until a transfer takes them over it.
- **Sell the token freely** on the built-in DEX. The automatic key handoff is enforced on the direct `SEND` path only (and, below `SEND_CARET_PACK_KEY_ACTIVATION`, only for a `SEND` that writes `TICK` as the ticker name): `send.js` requires a `MESSAGE` v2 to the recipient in the same transaction when the post-send balance reaches a pack's threshold. DEX settlement (ORDER match, SWAP, DISPENSE) and every other credit path (`AIRDROP`, `DIVIDEND`, ownership transfer) run no such check, so a buyer acquires the token there without the key and needs it delivered afterwards in a direct send.
- **Walk away after publishing.** No server to keep running, no key escrow service to maintain. The encrypted content and the key handoff machinery live entirely on the blockchain.

---

## Trust model

- **What it guarantees.** Until a holder unlocks, no party (including miners, indexer operators, and explorer hosts) can read the plaintext. The encryption is AES-256-GCM with a 256-bit random key. The key is delivered only via ECIES envelopes encrypted to the receiver's address public key.
- **What it does not guarantee.** Once a holder decrypts, they have the bytes. Token gating is a *first-access* lock, not DRM; a holder can rehost the plaintext anywhere. Loss of the address private key means loss of access (same custody model as the token itself). And a malicious sender could refuse to attach the key handoff at transfer time; the protocol prevents the OMISSION by rejecting any gated `SEND` that owes a handoff and is not paired with a `MESSAGE` to the recipient (below `SEND_CARET_PACK_KEY_ACTIVATION`, which is live from genesis on every network, only a `SEND` that writes `TICK` as the ticker name is checked; see [Index ID References](./index-id-references.md)), but it cannot inspect the ciphertext, so a sender can still attach a wrong key. Recipients detect that themselves by checking the delivered key against `KEY_HASH`.

---

## How publishing works

The token issuer composes one or more on-chain transactions that publish the encrypted file(s) and record the key.

### Single-transaction file

1. Issuer generates a random 256-bit symmetric key `K` and computes `KEY_HASH = sha256(K)` (lowercase hex; see [`FILE`](./actions/file.md) for the case rule, which is tolerant on chain and canonicalized at record time).
2. Issuer **compresses the plaintext, then encrypts it** with AES-256-GCM under `K`. Output ciphertext is `[12-byte nonce][16-byte GCM authentication tag][ciphertext]`. The order is not a preference: GCM ciphertext is incompressible, so encrypting first throws the saving away entirely. When the compressed form is kept, the `FILE` action's `COMPRESSION` field is set to `1` and means **inflate after decrypt** (see [Compression ordering](#compression-ordering) below).
3. Issuer constructs `BATCH(FILE, MESSAGE-to-self)`:
   - `FILE|0|NAME|TYPE|TITLE|MEMO|GATE_TICKER|1|KEY_HASH|GATE_MIN_AMOUNT|COMPRESSION` (where `1` = AES-256-GCM in the `ENCRYPTION_METHOD` field) with the ciphertext as the action's `rawData` (transported via P2WSH per [Transaction Encoding](../concepts/encoding.md)). `GATE_MIN_AMOUNT` is optional and may be omitted entirely; the eight-field form is unchanged and still valid, so every historical `FILE` reads identically.
   - `MESSAGE|2|COIN|<issuer-address>|<ECIES ciphertext>` whose decrypted plaintext is the binary payload below, encrypted to the issuer's own address so the issuer can recover `K` later for redistribution.
4. The single transaction is signed and broadcast. There is no window in which the encrypted file exists on-chain without the key being recorded.

### Multi-part gated file

A gated file that does not fit in one transaction uses the FILE version 1 manifest and version 2 parts described in [Multi-part files](./actions/file.md#multi-part-files-versions-1-and-2). The publisher performs the gated pipeline once: optionally deflate the original plaintext, encrypt the result as `[nonce][tag][ciphertext]`, then slice that stored ciphertext into parts. `TOTAL_BYTES` is therefore the ciphertext length, and `FILE_HASH` binds the ciphertext slices. Parts are never compressed or encrypted independently.

The gated manifest carries `GATE_TICKER`, `ENCRYPTION_METHOD`, `KEY_HASH`, `GATE_MIN_AMOUNT`, and `COMPRESSION`, but no raw bytes. It may share a `BATCH` with the self-addressed MESSAGE v2 that commits the recoverable key. Each version 2 part must be published outside a `BATCH`. The gated file joins its pack at the manifest's action index even before assembly completes, but its raw bytes remain unavailable until every part is present and the group completes with matching hash and length. A holder's raw request receives the assembled ciphertext, never plaintext and never a partial file; pending and mismatched assemblies are not treated as empty content.

On unlock, the wallet waits for completion, fetches the assembled ciphertext using the manifest action index, verifies and decrypts it exactly as for format 0, and only then inflates when `COMPRESSION=1`. A client may set its own memory bound for gated files, but that bound is a client policy and not a protocol rule. The manifest action index is also the pack member and the only valid `LINK` target; part indexes are not files.

### Pack of files (shared key)

A pack is two or more gated `FILE` actions by the **same publisher** sharing the same `KEY_HASH` and the same `GATE_TICKER`. The protocol does not need a "pack" concept: pack membership is implicit in that triple.

The publisher is part of the key because token ownership transfers. A former issuer's files and the current issuer's files legitimately carry different publishers, and merging them into one pack would let an owner who no longer controls the token set that pack's unlock threshold (see below, where a pack's threshold is the minimum across its files).

1. Issuer generates one `K` and `KEY_HASH`.
2. Issuer encrypts each file plaintext under `K`. Each file gets a fresh 12-byte nonce, but they all share `K`.
3. Issuer publishes one manifest or `FILE|0|...` action per file. A transaction carries exactly one `rawData` payload and a `BATCH` hands that same payload to every sub-command, so a `BATCH` holds at most one format 0 `FILE`. A multi-part manifest may share a `BATCH` with its MESSAGE v2 key commit, but it must be the only `FILE` there: if another `FILE` shares the `BATCH`, the manifest itself is refused and joins no pack. A version 0 sibling is still judged by its own rules, and two manifests sharing a `BATCH` are both refused. Every part is published separately. To publish a pack in one transaction, combine the files into a single archive and publish that archive as one `FILE`.
4. After (or alongside) the last file, issuer publishes a self-`MESSAGE` whose binary payload contains the single shared `K`.

Because every file in the pack shares the same `K`, one 32-byte entry in the handoff unlocks every file in the pack regardless of how many there are.

```mermaid
sequenceDiagram
    participant Issuer
    participant Chain

    Note over Issuer: Single file
    Issuer->>Issuer: generate random 256-bit K, compute KEY_HASH = sha256(K)
    Issuer->>Issuer: optionally deflate the plaintext (then set COMPRESSION=1),<br>then encrypt with AES-256-GCM under K
    Issuer->>Chain: BATCH(FILE with GATE_TICKER/KEY_HASH, MESSAGE v2 self-ECIES containing K)
    Note over Chain: single transaction, no window without the key recorded

    Note over Issuer: Pack of files, shared key
    Issuer->>Issuer: generate one K and KEY_HASH
    Issuer->>Issuer: optionally deflate each file, then encrypt it under K<br>with a fresh nonce per file
    loop each file in the pack
        Issuer->>Chain: FILE|0, or FILE|1 manifest then FILE|2 parts,<br>same publisher, GATE_TICKER, KEY_HASH
    end
    Issuer->>Chain: self-MESSAGE, ECIES, binary payload contains the shared K
```

---

### Compression ordering

For a gated file the pipeline is `deflate(plaintext)` then `encrypt`, and the client inverts it: `decrypt` then `inflate`. `KEY_HASH` semantics are unchanged - it still commits to `K`, not to the bytes.

Two consequences worth stating plainly:

- **Serve layers must never inflate gated ciphertext.** On a gated FILE, `COMPRESSION` describes the plaintext inside the encryption, so an explorer or indexer that inflated the stored bytes would be inflating ciphertext. Gated files are always served exactly as stored; only the holder's client, after decrypting, inflates. The encoder never sets the field on a gated FILE for the same reason: it belongs to whoever performed compress-then-encrypt.
- **A known side channel, documented rather than hidden.** The on-chain ciphertext length reveals how compressible the plaintext was (a CRIME-family leak). It is low value against file storage, but it is real. Where the compressibility of the content is itself sensitive, publish without compression: the opt-out exists for exactly this.

## How transfers work

Once a token has at least one active gated `FILE`, the indexer enforces a rule on every `SEND` of that token:

> A `SEND` of a token with active gated content must be in the same transaction as a `MESSAGE` v2 addressed to the SEND's destination, **unless every pack gating that token sets an unlock threshold the recipient will still be below after the transfer.**

The wallet sending the gated token composes `BATCH(SEND, MESSAGE)`. The MESSAGE carries the ECIES-encrypted key handoff payload re-encrypted to the recipient's address public key (resolved from on-chain transaction history per [`MESSAGE` v2 ECIES](./actions/message.md)).

The indexer applies this rule per leg of the `SEND`, after legs to the same `DESTINATION` and `TICK` are consolidated into one. Each `DESTINATION` that is owed the handoff needs its own `MESSAGE` v2, since one `MESSAGE` covers only the address it is addressed to. If the MESSAGE is required and missing for a leg, that leg is recorded `invalid: gated token transfer requires key handoff message` and moves nothing; the other legs of the same `SEND` (other recipients, other ticks) still settle, and the rest of the BATCH (if any) survives. This prevents a sender from delivering a gated token without the means to unlock it.

The sending wallet must already hold the key, i.e. the sender must have previously unlocked the content. A wallet that has never decrypted the content has no key to re-encrypt to a new holder. The wallet should block the transfer at compose time with a clear message rather than producing an invalid transaction.

### Unlock thresholds (`GATE_MIN_AMOUNT`)

A gated `FILE` may name a minimum balance of the gate token at which content unlocks. Without one, any holder of the token is owed the key on transfer, which is the original behaviour and what every `FILE` published before this field carries.

The rule the indexer applies, in order:

1. **Threshold per pack, not per file.** A pack's effective threshold is the **minimum** `GATE_MIN_AMOUNT` across its files. Any file in the pack with no threshold makes the whole pack unconditional: the files share one key, so the weakest condition governs what that key unlocks.
2. **Measured on the post-send balance.** The recipient's balance of the token *before* the transfer, plus the total this action sends them across all of its legs. The total, not a per-leg amount: otherwise one transaction could split 120 into two legs of 60 against a threshold of 100 and deliver an above-threshold balance with no key.
3. **A pack requires the handoff** when its effective threshold is unconditional, or when the post-send balance reaches it.
4. **The `MESSAGE` is required if at least one pack requires it.** If every pack sits above the recipient's post-send balance, a plain `SEND` with no `MESSAGE` is valid and the recipient deliberately receives no key. They can be sent one later, or acquire more of the token and be handed the key on the transfer that crosses the threshold.

**Which keys the handoff carries.** The sending wallet should include the key of every pack that requires the handoff under rule 3, measured against the same post-send balance as rule 2. It should leave out the key of a pack whose effective threshold that balance does not reach, so that key stays with the sender. The indexer checks only that the `MESSAGE` is present and cannot enforce which keys its encrypted payload contains.

Before [`SEND_GATED_TOTAL_TICK_ID_ACTIVATION`](./flag-days.md) is active, the total in item 2 is summed per `DESTINATION` and literal `TICK` as written, so spelling variants are measured apart. Once the gate is active, it is summed per `DESTINATION` and resolved `TICK_ID`, so variants of one tick, for example a different letter case or the `^<tickid>` form, count together toward the threshold. The gate changes only whether the handoff is owed; it never changes which legs settle.

Publishing a gated `FILE` against a token is restricted to that token's issuer, so an outsider cannot attach a pack (or a threshold) to someone else's token.

Format rules for the field: a decimal amount strictly greater than zero (every zero form is rejected), at most 40 characters, digits and at most one `.`, no leading zeros unless the integer part is exactly `0`, a non-empty fractional part whenever a `.` is present, and no more decimal places than the gate token's own divisibility (capped at 18). A present-but-invalid value rejects the `FILE` rather than being ignored: a `FILE` is immutable, so silently dropping a malformed threshold would leave the publisher believing a threshold was in force while the chain recorded none.

### What the handoff rule does and does not guarantee

The rule enforces the **presence** of a key-handoff `MESSAGE`, not the correctness of what is inside it. Consensus cannot look inside the ciphertext, so an adversarial sender can satisfy the rule with garbage. Recipients verify the delivered key against the file's `KEY_HASH` client-side (step 5 of the unlock flow below) and ignore anything that does not match. The protocol guarantees a sender cannot *quietly omit* the handoff; it cannot guarantee the sender was honest. The omission guarantee covers a `SEND` whose `TICK` the pack lookup can match: below `SEND_CARET_PACK_KEY_ACTIVATION` (live from genesis on every network), a `SEND` that writes `TICK` as `^<tickid>` finds no pack and owes no handoff, as [Index ID References](./index-id-references.md) describes.

The rule covers only gated `FILE`s on the token's own chain. A gated `FILE`'s `GATE_TICKER` is looked up in the token registry of the chain the `FILE` is published on, and a `SEND` weighs only the gated `FILE`s of the chain it is mined on. A `FILE` published on a sibling chain is therefore never gated by this chain's token: no `SEND` of the token owes a handoff for it, and its `GATE_MIN_AMOUNT` is never weighed against a holder's balance. A holder can decrypt it only with a key delivered some other way, such as a handoff owed for a same-chain pack that shares its `KEY_HASH`.

---

## How unlock works (no on-chain transaction required)

Unlocking is entirely client-side and offline-capable once the wallet has fetched the relevant on-chain data:

1. Wallet fetches the ciphertext from any explorer's `/{COIN}/api/file/<ACTION_INDEX>/raw` REST endpoint.
2. Wallet queries `/{COIN}/api/messages/<address>/destination` for MESSAGEs addressed to the holder's address.
3. For each MESSAGE, wallet attempts ECIES decryption (binary mode) with the address's private key. Skips on failure.
4. On success, wallet parses the plaintext as the binary handoff payload (see below): validates the leading version byte, slices the body into 32-byte candidate keys.
5. For each candidate `K`, wallet computes `sha256(K)` and matches against the target file's `KEY_HASH`. Mismatches are skipped (defends against malicious senders shipping wrong keys).
6. Wallet AES-256-GCM-decrypts the ciphertext with the matched key.
7. If the `FILE` action carries `COMPRESSION=1`, wallet **inflates the decrypted bytes** (deflate-raw) under the same streamed 150:1 guard every reader applies. On an invalid stream or a tripped guard it presents the decrypted bytes as stored-form with an explicit error, never partial output. Result is the plaintext file bytes.

```mermaid
sequenceDiagram
    participant Wallet
    participant Explorer

    Wallet->>Explorer: GET /{COIN}/api/file/ACTION_INDEX/raw
    Explorer-->>Wallet: ciphertext
    Wallet->>Explorer: GET /{COIN}/api/messages/ADDRESS/destination
    Explorer-->>Wallet: MESSAGEs addressed to holder
    loop for each MESSAGE
        Wallet->>Wallet: attempt ECIES decryption (binary mode)<br>with the address's private key, skip on failure
    end
    Wallet->>Wallet: parse plaintext as binary handoff payload,<br>validate leading version byte,<br>slice body into 32-byte candidate keys
    Wallet->>Wallet: for each candidate K, compute sha256(K)<br>and match against the file's KEY_HASH, skip mismatches
    Wallet->>Wallet: AES-256-GCM-decrypt the ciphertext<br>with the matched key
    Wallet->>Wallet: if the FILE carries COMPRESSION=1, inflate the decrypted bytes<br>(deflate-raw) under the streamed 150:1 guard, on an invalid stream<br>or tripped guard show the decrypted bytes as stored-form with an explicit error
```

No on-chain action is required to unlock. The holder can decrypt and re-decrypt as often as they like.

---

## Key handoff payload format

The plaintext inside every ECIES key-handoff MESSAGE is a compact binary blob:

```
+--------+----------+----------+-----+
|  0x01  | K1 (32B) | K2 (32B) | ... |
+--------+----------+----------+-----+
  ^         ^
  |         +-- raw 32-byte AES-256-GCM key(s), one per distinct gated key
  +-- handoff version byte (currently 0x01)
```

- **Wire size:** `1 + 32 × N` bytes for N keys. A single-key handoff is 33 bytes; the common case for any token with one gated `FILE` or one pack.
- **No `KEY_HASH` is sent on the wire.** The recipient hashes each 32-byte candidate (`sha256(K)`) and matches against the `KEY_HASH` of whichever gated `FILE` it cares to unlock. This is the same hash check the wallet already performs as a tamper defense, doubled as the identification step.
- **Pack support is implicit.** A pack with N files shares one `K`, which means one 32-byte entry in the handoff unlocks every file in the pack.
- **Multi-key handoffs** (a token with multiple distinct gated `KEY_HASH`es, e.g. two unrelated packs under one ticker) carry one 32-byte entry per distinct `K` for the packs that require a handoff to this recipient under the [unlock threshold rules](#unlock-thresholds-gate_min_amount). The recipient hashes each and matches independently.
- **Version byte** is `0x01`. Reserved for future format evolution, readers must reject unknown version bytes rather than guessing the layout.
- **Transport.** The plaintext bytes are passed to ECIES (`MESSAGE` v2, method 1) **in binary mode**. No UTF-8 conversion. The on-chain `ENCRYPTED_MESSAGE` value is the lowercase hex encoding of the ECIES ciphertext bytes (KDF version byte `0x01` ‖ ephemeral pubkey, 33 bytes ‖ IV, 12 bytes ‖ GCM tag, 16 bytes ‖ encrypted bytes), opaque to anyone without the recipient's private key. Readers hex-decode the value before inspecting byte 0, which selects the key-derivation version (`0x01` = HKDF-SHA256 v1; legacy v0 is sniffed as `0x02`/`0x03`); readers must reject unknown version bytes rather than guessing the layout.

### Why binary (and not JSON)

A JSON wrapper with `KEY_HASH`-keyed base64 entries costs ~154 plaintext bytes for the single-key case, most of which is JSON structural overhead, hex encoding of `KEY_HASH`, and base64 padding of `K`. The binary form drops to 33 plaintext bytes (~78% reduction). The ECIES envelope adds 62 bytes, making a single-key handoff 95 bytes encoded as 190 hex characters in the on-chain `ENCRYPTED_MESSAGE` field and shrinking the per-handoff overhead of every gated `SEND` and every issuer self-handoff.

---

## Indexer validation rules

These are the protocol-level rules the indexer enforces. See the individual action specs for the canonical statement.

- **Gated `FILE` publishing.** When `GATE_TICKER` is non-empty, the SOURCE address must be the issuer of the gated token (i.e. the OWNER returned by the token's current `ISSUE`). Otherwise the FILE is rejected. This prevents third parties from gating arbitrary content to popular tickers as spam.
- **Gated `FILE` while ownership is escrowed.** A gated `FILE` is also rejected while the gate token's ownership sits in escrow, which an issuer who has listed the token for sale will hit even though they are still the OWNER. `FILE` is one of the actions the escrow blocks; the full list is in [`ORDER`](./actions/order.md#token-ownership-sales), and [`FILE`](./actions/file.md) states it locally.
- **`SEND` of a gated token.** Defined above. The indexer checks only for the presence of a sibling command in the same `BATCH` whose action is `MESSAGE`, whose raw `VERSION` field is exactly the single character `2`, and whose `DESTINATION` equals the leg's `DESTINATION`. The VERSION field is not parsed for this check: spellings such as `02`, `2.0`, `"2"`, `+2`, `2e0`, `0x2`, or a leading space do not satisfy it even though the MESSAGE dispatcher processes them as version 2. Such a MESSAGE can still deliver the key while the `SEND` leg is recorded invalid and moves nothing, so composers must emit the literal `2`. A `^<id>` reference in the `DESTINATION` is always resolved first, and one that does not resolve matches nothing; only VERSION uses a compare-as-written rule. This is a presence check, not validation: the sibling's `COIN` and `ENCRYPTED_MESSAGE` are not inspected and the `MESSAGE`'s own verdict is not consulted, so the `SEND` leg can be valid even when that `MESSAGE` is itself rejected. The indexer does not decrypt the payload (it can't; the payload is encrypted to the recipient). The wallet at unlock time verifies key correctness via the `KEY_HASH` check.

---

## Use cases

- **Album drops / track packs.** Issuer mints a token, publishes a multi-file pack of FLAC stems plus liner notes PDF. A buyer unlocks the whole pack atomically when the transfer leaves their balance at or above its threshold, or on any handoff when the pack sets no threshold.
- **Sealed bundles.** A creator can guarantee that no one has seen any file in the pack (not even the indexer operators or block explorers) until a holder unlocks. Useful for time-locked reveals, lottery / raffle distributions, surprise drops.
- **Paid downloads.** Issuer sells the token via DISPENSER or ORDER. No payment gateway, no checkout server. Neither settlement path carries the key, so the seller follows the sale with a direct `SEND` that includes the key handoff, or sells by direct send in the first place.
- **Holder-only resources.** Brand guidelines, board minutes, premium research: published once on-chain, accessible only to holders, durable as long as the chain exists.
- **Whitepapers and supporting docs.** Sealed at issuance, opens to holders, persists forever.

---

## Non-goals (initial release)

- **Key rotation.** If a key is leaked, the only recourse is to republish the affected files under a new key. Republishing does not retire the old files: a valid gated `FILE` stays active, so an old pack with no `GATE_MIN_AMOUNT` keeps requiring the key-handoff `MESSAGE` on every later `SEND` the pack lookup matches, whatever threshold the republished pack sets.
- **Gating finer than a pack.** Files that share a key form one pack and unlock together, and the pack has one effective threshold: the minimum `GATE_MIN_AMOUNT` across its files. Tiered access under one token is supported by publishing each tier as a separate pack with its own key and threshold. Separate tokens remain an option when tiers need distinct gate tokens.
- **Revocation.** Knowledge can't be ungranted. A holder who unlocks and then transfers the token still has the bytes. The chain reflects who holds it now, not who has ever read it.
- **DRM.** A holder can rehost plaintext anywhere.
- **Threshold or proxy re-encryption.** The initial release uses simple symmetric encryption + per-recipient ECIES envelopes. More advanced schemes are out of scope.

---

## Related specs

- [`FILE`](./actions/file.md): format 0 and the multi-part format 1 manifest, including the optional gating fields.
- [`MESSAGE`](./actions/message.md): v2 ECIES used for key handoff.
- [`SEND`](./actions/send.md): gated-SEND validation rule.
- [`BATCH`](./actions/batch.md): composition pattern for publish-with-key and transfer-with-handoff in one transaction. A `BATCH` is not atomic, so confirm both commands settled valid.
- [Token Information Standard](./token-information-standard.md): TIS file-entry extension (`data_ref`, `locked`, `pack_id`, top-level `packs` map).
- [Transaction Encoding](../concepts/encoding.md): how P2WSH carries the encrypted file bytes.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
