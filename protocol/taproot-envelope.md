<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Taproot Envelope

The Taproot envelope is XChain's carrier for large payloads on chains that have Taproot. It writes a whole file into a single tapscript witness through a commit/reveal pair, instead of splitting it across hundreds of script outputs. Against the P2WSH chunk lane it costs roughly **half the weight per byte** and replaces about 820 outputs per 390 KB with one input and one output.

It is available on **Bitcoin and Litecoin**. Dogecoin has no SegWit and therefore no Taproot, so the envelope does not exist there; DOGE keeps the chunk lanes and gets its footprint saving from [payload compression](./actions/file.md#compression) instead.

## Shape

Two transactions, mirroring the fund/reveal pattern the chunk lanes already use:

1. **Commit.** One P2TR output whose script tree contains the envelope as a tapscript leaf, with an internal key owned by the sender. The shipped encoder builds a single-leaf tree, but other leaves may share the tree and do not affect recognition. Encoders SHOULD place any native fee-destination outputs on this transaction.
2. **Reveal.** Spends that output through the script path, exposing the envelope in the witness. **The reveal is the transaction the action belongs to**: its block and txid are the action's identity, exactly as a chunk-lane action is identified by its reveal.

An unrevealed commit is not an action. It is an ordinary P2TR output, indistinguishable from any other until it is spent.

### Grammar

```
OP_FALSE OP_IF
  <"XCHN">            // 4-byte magic, cleartext
  <format byte>       // 0x00 = this version, cleartext
  <payload push 1..n> // the payload, in 520-byte elements, in order,
                      // no element a single byte in 0x01-0x10 or 0x81,
                      // and no element of zero length
OP_ENDIF
<internal pubkey> OP_CHECKSIG
```

The `OP_FALSE OP_IF` branch never executes, so the payload is invisible to script evaluation while still being committed to by the transaction.

#### No payload push may canonicalize to a bare opcode

Every payload element must be a genuine data **push**. A one-byte element whose
value is in `0x01`-`0x10` or is `0x81` is not: a minimal script encoder emits it as
the bare opcode `OP_1`-`OP_16` / `OP_1NEGATE`, and a decompiler hands that back as
an opcode rather than as data. So an encoder splitting a payload into 520-byte
elements MUST **rebalance** whenever the final element would be one such byte,
which happens exactly when the payload length is `≡ 1 (mod 520)` and its last byte
falls in that range: the final two pushes become `(n-1, 2)` bytes instead of
`(n, 1)`. Reassembly is plain concatenation, so moving one byte across that
boundary leaves the payload byte-identical.

A **zero-length** element is not a data push either. `OP_0` (`00`), and any empty
push however it is framed (`4c00`, `4d0000`, `4e00000000`), decompiles to the bare
opcode `OP_0`, so it breaks the pattern exactly as `OP_1`-`OP_16` do, even though
plain concatenation would add nothing to the payload. This is about the element's
length, not its value: a one-byte push of the byte `0x00` (`01 00`) is ordinary
data, and the format byte itself is exactly that push.

This rule is **recognition-affecting**, and therefore belongs with the consensus
rules below rather than with encoder style. An envelope containing an element that
canonicalizes to a bare opcode is **not an envelope**: the payload walk stops at
that element, the following `OP_ENDIF` check fails, and the reveal is invisible
rather than invalid. An encoder that followed "520-byte elements" literally would
therefore burn a commit and a reveal on an action that never exists, with no error
anywhere.

The same rebalance applies to the P2SH/P2WSH chunk lanes, whose 476-byte chunks
have the identical degenerate-final-chunk case. The rule is pinned by the
`chunk_rebalance` vector in
[`test-vectors/taproot_envelope.json`](./test-vectors/taproot_envelope.json)
(`push_lengths` `[520, 519, 2]`).

The magic and format byte are **cleartext by design**. Recognition has to be free pattern-matching: if identifying an envelope required deobfuscation, every unrelated `OP_FALSE OP_IF` inscription on the chain would cost an indexer an RPC round trip and a cipher attempt.

The payload is **raw** (not obfuscated), matching the shipped P2WSH lane, where redeem scripts also carry raw payload bytes. The reassembled payload is byte-identical to the compiled data stream the other lanes carry: the action-string push followed by the rawData push.

An envelope whose format byte is not `0x00` is **not recognized at all** - invisible rather than invalid. A future format activates through its own coordinated flag height.

## Rules that decide whether an envelope is an action

These are consensus-relevant: every implementation must agree, or the fleet forks. All of them activate at the network's recognition height (`ENVELOPE_RECOGNITION_ACTIVATION`), and below that height a transaction parses exactly as it always did. The one exception is the payload-free carrier case of the mixed-carrier rule, which has a second height of its own (`ENVELOPE_CARRIER_RECOGNITION_ACTIVATION`), described in that bullet below. Both maps are listed on [Flag-Day Values](./flag-days.md#canonical-activation-maps), and their values are in [`constants.js`](./constants.js).

- The witness is read **from the end** of the stack (control block last, script second-to-last), per BIP341.
- **The control block must identify a tapscript leaf at any tree depth.** Its first byte, with the parity bit masked off (`byte & 0xfe`), must be `0xc0`, so both `0xc0` and `0xc1` qualify while any other leaf version does not. Its length must be `33 + 32m` bytes for some `m >= 0`; any other length is not an envelope. The merkle path may contain any consensus-valid number of hashes, so a multi-leaf tree is recognized like a single-leaf tree. Recognition does not recompute the path or parity because consensus has already checked them. These cases are pinned by the `control_block` vectors in [`test-vectors/taproot_envelope.json`](./test-vectors/taproot_envelope.json).
- A reveal carrying a **BIP341 annex is never an envelope.** Policy rejects annexes today but consensus does not, so a miner-included annexed reveal must not be able to split implementations.
- The envelope input must be **input 0**. Anywhere else, it is not an action.
- **Two or more envelope inputs** in one transaction: not an action.
- An envelope **mixed with any other carrier** (an `XCHN` OP_RETURN, a chunk marker, MULTISIGN outputs): not an action. Deterministic refusal, not a preference between carriers. Between the recognition height and the carrier height (`ENVELOPE_CARRIER_RECOGNITION_ACTIVATION`), a co-present carrier is detected by the payload bytes it contributes or by its chunk marker, so an `XCHN` OP_RETURN that deobfuscates to exactly the magic and nothing after it contributes nothing and does **not** block the envelope: the envelope is still the action. At and above the carrier height, any recognized carrier blocks the action whether or not it carries payload. BTC and LTC are genesis-active on mainnet, testnet, and regtest; DOGE remains unarmed because it has no envelope carrier.
- **Every payload element must be a data push, never a bare opcode.** A one-byte element in `0x01`-`0x10` or `0x81` canonicalizes to `OP_1`-`OP_16` / `OP_1NEGATE`, and a zero-length element (`OP_0`, or any empty push such as `4c00`) canonicalizes to `OP_0`; either breaks the pattern, so the reveal is not an envelope. Encoders avoid producing that shape by rebalancing the final two pushes to `(n-1, 2)`; see [No payload push may canonicalize to a bare opcode](#no-payload-push-may-canonicalize-to-a-bare-opcode).
- **Every grammar element is read after decompilation, so push framing never affects recognition.** This covers the header and the key as well as the payload: `OP_FALSE` may be spelled `00` or as any empty push (`4c00`, `4d0000`, `4e00000000`); the magic may be framed `045843484e`, `4c045843484e` or `4d04005843484e`; the format byte may be `0100` or `4c0100`; and the 32-byte internal key may be framed `20…` or `4c20…`. All of those decompile to the same elements and the reveal is an action. The opposite direction also holds: a **bare** `00` in the format position is a zero-length element, not a one-byte push, so that reveal is not an envelope. A recognizer that matches the frozen header bytes `0063045843484e0100` as a literal prefix is therefore not conforming: it would refuse a reveal the fleet indexes. Encoders always emit the minimal framing, so only hand-built reveals reach this rule. The rule is pinned by the `header_framing` vectors in [`test-vectors/taproot_envelope.json`](./test-vectors/taproot_envelope.json).
- The reassembled payload has its own ceiling, `ENVELOPE_MAX_PAYLOAD` (390,000 bytes), measured **before** parse and **excluding** the envelope's own push framing. The ceiling is sized against transaction **weight**, not chosen as a round byte count. A payload filling the larger cap this constant carried before 2026-07-31 compiles to a reveal of 402,789 WU, over Bitcoin Core's `MAX_STANDARD_TX_WEIGHT` of 400,000 WU: the encoder builds it, the validator accepts it, and no node relays it. The current value leaves 7,050 WU of margin under the worst reveal shape, so an implementer sizing a cap of their own should derive it from weight rather than copy a byte count. Note this measures a different quantity from `MAX_ACTION_DATA_LENGTH`, which is framing-inclusive and still governs every legacy lane.

## Source attribution

The reveal's input 0 is the commit output: a one-time, payload-dependent address that nothing else references. Attributing an action to it would break ownership, token gating and fee attribution.

So the action's source is **the address that funded the commit** - the prevout of the *commit* transaction's input 0. That is the same walk-back the decoder already performs for P2SH/P2WSH reveals, and it means an envelope action is attributed to the same address the sender would have used on any other lane.

Commit inputs are signed `SIGHASH_ALL`, and the commit's input 0 is preserved across any replacement, because attribution hangs off it.

From `CARRIER_WALKBACK_KEY_BINDING_ACTIVATION` (a per-chain local height, listed on [Flag-Day Values](./flag-days.md)) the funder is the source only when the envelope's key provably controls it. Anyone can pay an ordinary payment into a Taproot address whose tree holds an envelope leaf over their own key, so the funder alone proves nothing. The decoder takes the funder only when all three hold:

1. The reveal's input 0 spends a native witness version 1 output with a 32-byte program. A P2SH-wrapped program, a version 2 or later program, or a version 1 program of another length is never executed, so its leaf proves nothing.
2. The control block commits the leaf to that output key: the tapleaf hash, folded up the merkle path and used to tweak the control block's internal key, gives the output key with the control block's parity.
3. The leaf's x-only `OP_CHECKSIG` key controls the funder. For a P2PKH, P2WPKH or P2SH-P2WPKH funder, `HASH160(0x02 || key)` or `HASH160(0x03 || key)` is the funder's key hash. For a P2TR funder, the output key is the leaf key itself, its BIP86 tweak, or its tweak by the leaf's single merkle sibling (a 2-of-3 account whose recovery leaves sit beside the envelope leaf).

Otherwise the source is the commit output the reveal spends, which holds no tokens. Because leaf keys are x-only, a funder whose P2PKH address hashes an uncompressed key can never bind an envelope. The same rule binds the P2SH and P2WSH chunk lanes: the walk-back to the funder runs only when input 0 reveals the encoder's carrier script and its key controls the funder.

## Fees and the cancel path

The commit output prefunds the reveal's fee. If rates move between the two, the reveal is re-signed under RBF; CPFP from the reveal's change output remains possible externally.

Fee sufficiency is evaluated against **the requirement in force at the reveal's block height**. The decoder persists fee-destination outputs from the reveal at their on-chain `vout` and attributes commit fee outputs at `1000000 + vout`. The indexer sorts those outputs by the stored `vout`, selects the first matching fee-destination output, and checks only that output against the minimum, 95% of the expected amount. A reveal fee output therefore takes precedence over every commit fee output. If it is below that minimum, the fee fails even when a later commit output would pass. The same selection rule applies to funding outputs attributed to the P2SH and P2WSH chunk lanes.

Wallets MUST NOT add a fee-destination output to the reveal. It overrides the commit fee output and can make an otherwise sufficient fee fail. Restricting evaluation to commit outputs would change the live fee-validation rule and requires its own coordinated activation height.

A commit that sits unrevealed while oracle-priced rates rise can therefore go stale; the recovery is to cancel and recommit.

**Cancel requires persisted state.** The key-path spend that recovers an unrevealed commit needs the internal key *and* the tapleaf hash to reconstruct the BIP341 tweak. Lose the leaf and the funds sit in an address the wallet cannot re-derive. Before broadcasting a commit, a wallet MUST durably persist:

```
{ commit outpoint, internal key derivation path, tapleaf hash }
```

and the cancel MUST be reconstructible from that record alone, surviving a crash between commit and reveal. A cancel conflicts with the reveal by construction (same outpoint), so a wallet treats it as a replacement and never has both outstanding.

## Reorgs

- **Commit confirmed, reveal not:** no action exists. The commit is just a UTXO, and the key-path cancel recovers it.
- **Reveal reorged out:** identical to any reorged action. It can re-enter from the mempool like any transaction.
- **Commit and reveal in the same block** is legal and expected (it is the fee-optimal shape). No implementation may assume a confirmation gap between them.

## Choosing it

Callers can ask the encoder to choose: `encoding: "AUTO"` selects the smallest-footprint carrier the network and signer support - one output where the payload fits it, otherwise the envelope where it is available, otherwise P2WSH, otherwise P2SH.

`AUTO` is an **opt-in**, for a concrete reason: resolving to the envelope changes the response from one PSBT to a commit/reveal pair, which existing callers are not written to handle. Omitting `encoding` keeps the long-standing behaviour unchanged.

Auto-selection also consults the **signer**. An account whose signer cannot produce a tapscript script-path signature never gets the envelope, and this fails closed - a signer capability must be affirmed, not assumed. The reason is not tidiness: the reveal has to be signable before the commit is broadcast, so choosing the envelope for a signer that cannot spend it does not produce an error message, it produces stranded funds.

The encoder checks the envelope ceiling against the caller's bytes **before** compression. When `encoding` is `TAPROOT` or `AUTO`, it measures the request as submitted (the `data` push plus the `rawData` push, each with its own push framing) against `ENVELOPE_MAX_PAYLOAD`, and refuses anything over the cap, including a payload that compression would have brought under it. After compressing, it checks the compiled bytes it is about to write a second time; that check can still refuse a payload within a few bytes of the cap, because the `COMPRESSION` field lengthens the action string. So compression lowers the cost of a payload that fits, but never admits one whose uncompressed size is over the cap. Both refusals are invalid-params errors (`-32602`) that name the cap. This is the encoder's admission rule; the consensus ceiling under [Rules](#rules-that-decide-whether-an-envelope-is-an-action) measures the reassembled on-chain payload.

An oversize payload is never silently split across multiple envelopes, and never falls back to a spray of chunk outputs.

## Relay

Filtering relay policies target exactly this transaction shape, and the cleartext magic makes an XChain envelope maximally matchable. Reveal propagation may therefore be degraded on some relay paths. The mitigations are direct pool submission and patience; an encoder never silently falls back to the roughly 2x-cost chunk lane without the caller's consent.

## See also

- [FILE](./actions/file.md) - the action that carries file payloads, and the `COMPRESSION` field
- [Token-Gated Content](./token-gated-content.md) - compress-then-encrypt ordering for gated files
- `protocol/test-vectors/taproot_envelope.json` - golden grammar bytes, attribution and fee-placement pins, and the adversarial corpus
