<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Key Terms

A reference glossary of XChain terminology, organized by category.

---

## Protocol

**ACTION**: A command embedded in a blockchain transaction that instructs the XChain indexer to perform an operation, such as issuing a token, sending a balance, or placing an order. All XChain operations are expressed as one of 38 named ACTIONs.

**ACTION_INDEX**: A unique sequential integer assigned to every valid XChain ACTION transaction, in the order it was confirmed on-chain. Many actions reference prior actions by their ACTION_INDEX (e.g., an ORDER references the action that created the token being sold).

**actionString**: The serialized pipe-delimited representation of an ACTION before it is encoded into a transaction. Format: `ACTION|VERSION|FIELD1|FIELD2|...`

**BATCH**: An ACTION that bundles multiple sub-actions into a single blockchain transaction, joined with semicolons. Reduces on-chain fees by combining operations.

**encoding type**: The method used to embed ACTION data in a transaction. The encoder accepts `OP_RETURN` (up to 80 bytes per output, 76 bytes user data + 4-byte XCHN prefix), `P2SH`, `P2WSH`, `MULTISIGN`, `TAPROOT`, and `AUTO`. `P2SH` and `P2WSH` carry larger payloads with a two-transaction funding-then-reveal pattern, up to the 8,192-byte compiled ceiling every legacy encoding shares. Payloads beyond that need the opt-in `TAPROOT` envelope, a commit/reveal transaction pair carrying up to 390,000 bytes, on chains and signers that support Taproot. `AUTO` is not a carrier: it asks the encoder to pick the smallest-footprint carrier the network and signer support, and can resolve to `TAPROOT`.

**magic prefix**: The 4-byte string `XCHN` that appears at the start of every decoded XChain payload, used to identify XChain transactions.

**MEMO**: An optional free-text annotation that can be attached to many actions. Always the last field in an action format string.

**metalayer**: A protocol that runs above an existing blockchain without modifying it. XChain is a metalayer on any UTXO blockchain; today Bitcoin, Litecoin, and Dogecoin.

**obfuscation**: The process of scrambling XChain payload data using AES-128-CTR before embedding it in a transaction. The key and IV are derived from the first input's txid. Obfuscation prevents accidental filtering by blockchain infrastructure; it is not encryption; the data is fully readable by any XChain node.

**pipe-delimited**: The format used to serialize ACTION data, with fields separated by the `|` character.

**PSBT**: Partially Signed Bitcoin Transaction. The standard format for unsigned or partially signed transactions on Bitcoin-family chains. XChain's encoder produces PSBTs that the caller signs with their wallet and broadcasts.

**TICK**: A token ticker symbol, up to 250 characters. May contain only letters `a-zA-Z`, digits `0-9`, and the punctuation `~!@#$%^&*()_+-={}[]:<>.?`; every other character, including spaces, `|`, `;`, `/` and `\`, is rejected. Cannot begin with `^`. A period (`.`) is allowed and is reserved as the parent/child sub-token separator (e.g. `MYTOKEN.SILVER`), but a TICK cannot begin or end with one. At or above `TICK_NAMESPACE_ACTIVATION`, a brand-new top-level TICK must be at least four characters, and the codes of chains XChain may integrate later (`ETH`, `SOL`, ...) are reserved; see [ISSUE](../protocol/actions/issue.md). Used to identify tokens throughout the protocol. When referencing a token by its numeric ID instead of its ticker, prefix with `^` (e.g., `^1234`).

**TICK_ID**: The numeric ACTION_INDEX of the ISSUE action that created a token. An alternative way to reference a token that is stable even if the ticker is changed.

**VERSION**: An integer suffix on each ACTION format that identifies which set of fields the action uses. Each action defines which versions it accepts. Some versions become valid only after an activation height, and a version can be retired, after which indexers reject it.

---

## Components

**decoder**: The `xchain-decoder` service. Polls the coin node for new blocks, extracts XChain payloads from transactions, and writes raw decoded actions to the decoder MariaDB database. Does not validate ACTION logic.

**encoder**: The `xchain-encoder` service. Takes an ACTION string and wallet parameters (public key, UTXOs) and produces a PSBT ready for signing and broadcast.

**explorer**: The `xchain-explorer` service. Provides a web UI, 200+ REST endpoints, and JSON-RPC API for querying indexed XChain data (tokens, balances, orders, dispensers, etc.).

**hub**: The `xchain-hub` service. A decentralized config oracle, price oracle, and cross-chain coordinator backed by MariaDB. Validators form a P2P gossip network with PBFT consensus. Other services fetch their configuration from the hub on startup.

**indexer**: The `xchain-indexer` service. Reads the decoder database, validates each ACTION according to protocol rules, and writes the resulting state (balances, orders, dispensers, etc.) to the indexer MariaDB database. Maintains 100+ tables.

**xchain-node**: The CLI orchestrator tool. Installs, starts, stops, updates, and monitors all XChain services as Docker containers. The entry point for node operators.

**xchain-regtest-miner**: A service that automatically mines pending mempool transactions in regtest environments, producing instant block confirmations for development and testing.

**xchain-sdk**: The developer SDK for the XChain platform. Provides methods for all 32 developer-invocable actions, 100+ explorer query methods, a batch builder, PSBT generation, and typed error classes.

**xchain-utxo-tracker**: A service that indexes all UTXOs from the coin node into LevelDB. Used by the encoder to look up available UTXOs for a given address.

---

## Token Management

**AIRDROP**: An ACTION that distributes tokens to a list of recipients in a single transaction.

**BURN address**: A well-known address with no known private key (e.g., the all-zeros address). Sending tokens to a burn address permanently removes them from circulation.

**CALLBACK**: An ACTION that allows a token issuer to reclaim tokens from all holders at a specified price after a given block height. Used for structured financial instruments with redemption features.

**decimals**: The number of decimal places a token supports, from 0 (indivisible) to 18. Stored and computed as integers; the decimal point is implied.

**DESTROY**: An ACTION that permanently removes a specified amount of tokens from the broadcaster's balance, reducing the circulating supply.

**DIVIDEND**: An ACTION that distributes one token proportionally to all holders of another token, based on their share of the total supply.

**ISSUE**: The ACTION that creates a new token or updates an existing token's parameters. Defines the ticker, maximum supply, decimal places, mint supply, description, and many other parameters.

**LINK**: An ACTION that ties two existing on-chain actions together by their ACTION_INDEX, on the same chain or across chains; most often used to attach a stored FILE to a token's ISSUE.

**LIST**: An ACTION that creates a named list of addresses or tickers that can be referenced as an allow list or block list in other actions (e.g., restricting who can mint a token).

**allow list**: A LIST referenced by a token that restricts minting and transfers to only the addresses on the list. Both the sending and the receiving address of a transfer are checked, so an address that is not listed can neither send nor receive the token.

**block list**: A LIST referenced by a token that prevents the listed addresses from sending or receiving transfers, or participating in minting.

**maxSupply**: The maximum total supply of a token. Once this amount has been minted, no further MINT actions are valid for that token.

**MINT**: An ACTION that creates new token supply and credits it to the broadcasting address. The minter chooses the AMOUNT on each MINT; it is capped per transaction by maxMint, cumulatively per address by mintAddressMax, and overall by the token's maxSupply.

**mintSupply**: The amount of supply issued straight to the issuing address at ISSUE time (default 0), not the amount a public MINT produces.

**SLEEP**: An ACTION that pauses actions on the broadcasting address, or on a TICK that address owns, until a chosen resume block. Nothing is cancelled, and it does not prevent dispenser dispenses, order matches, or swap matches.

**SWEEP**: An ACTION that transfers the entire token balance of the broadcasting address to a destination address in a single operation.

**XBRIDGE**: An ACTION, also called X-Bridge, that moves a token between supported chains. The token is locked in a keyless protocol escrow on its home chain (or, on the way back, a bridged copy is burned), and once the validator federation signs the transfer the same amount is credited on the destination as a copy named after its home chain, such as `BTC.PEPECASH`. XCHAIN can always be bridged; any other token only after its owner opts it in. On the public networks it runs on testnet and is armed on mainnet (see [Token Bridge](../concepts/token-bridge.md)).

---

## Trading

**DEX**: Decentralized Exchange. XChain has a native DEX built into the protocol via the ORDER action. Trades settle on-chain without a central custodian.

**DISPENSER**: An ACTION that creates a vending-machine style sale: anyone who sends a specified amount of one token to the dispenser address automatically receives a defined amount of another token in return.

**escrow**: Tokens locked by the protocol to back an open order or dispenser. Escrowed tokens are unavailable to the holder until the order or dispenser is cancelled or filled.

**ORDER**: An ACTION that places a sell order on the built-in DEX. Specifies the token being sold, the price, and the quantity. Buyers fill orders by sending payment.

**SWAP**: An ACTION that enables escrowed cross-chain token exchanges, trading a token on one blockchain for a token on another, with each side escrowed on its own chain and no custodian. Each chain settles its own leg against a validator-signed match, so a cross-chain swap is not atomic in the single-chain sense (see [Residual risk](../user-guide/cross-chain.md#residual-risk)).

---

## Ledger

**balance**: The amount of a specific token held at an address, as maintained by the indexer.

**credit**: An addition to an address's token balance, recorded as a positive ledger entry. Produced by MINT, SEND (destination), AIRDROP, and similar actions.

**debit**: A reduction of an address's token balance, recorded as a negative ledger entry. Produced by SEND (source), DESTROY, SWEEP, and similar actions.

**ledger**: The indexer's record of all credits and debits for every address and token. The current balance is computed from the sum of all ledger entries.

**sanity check**: The supply invariant the indexer enforces after processing every block. For each token touched in that block, it checks that recorded supply equals both the net ledger total and balances plus escrows. A mismatch rolls back the block and halts the indexer because it indicates an indexer bug. This is distinct from per-action validation, which records an ACTION that fails its own checks as `invalid` and continues indexing. See [Block-Level Sanity Checks](../concepts/ledger.md#block-level-sanity-checks).

---

## Addressing and Messaging

**ADDRESS**: An ACTION that sets per-address configuration preferences, such as requiring a memo on all incoming transfers or choosing what happens to an XCHAIN-balance protocol fee (destroyed, or donated to protocol development).

**BROADCAST**: An ACTION with multiple modes: plain messages, oracle data feeds, prediction market questions, and feed result publication. Used for on-chain data publication.

**FILE**: An ACTION that stores a larger data payload on-chain, referenced by hash. Supports token-gated cryptographic publishing via three optional fields appended to format 0 (see **gated FILE** below).

**gated FILE**: A `FILE` action whose `GATE_TICKER` field is non-empty. The raw file data is ciphertext (AES-256-GCM); only holders of `GATE_TICKER` receive the symmetric key (via ECIES `MESSAGE`) and can decrypt. Published only by the token's issuer. See [Token-Gated Content](../protocol/token-gated-content.md).

**KEY_HASH**: The hex `sha256` of a gated file's symmetric key. Stored on the `FILE` action so holders can verify the key they receive in a `MESSAGE` handoff matches the file they're decrypting. Together with the publisher and `GATE_TICKER`, it implicitly identifies a pack: two or more gated FILEs by the same publisher with the same `GATE_TICKER` and `KEY_HASH` are pack members and unlock together.

**Key Handoff**: The act of delivering a gated file's symmetric key to a token holder via an ECIES-encrypted `MESSAGE`. Sent by the issuer at publish time (to themselves, for recoverability) and by the current holder to a new holder as part of a direct transfer (`BATCH(SEND, MESSAGE)`), which is the only path the protocol requires it on. A buyer credited by DEX settlement, a dispense, an airdrop or a dividend receives the tokens without a key.

**MESSAGE**: An ACTION that stores a short arbitrary message permanently on the blockchain. Supports plaintext, ECDH session, AES pre-shared, and ECIES (encrypted to a recipient address's pubkey). ECIES MESSAGEs carry [token-gated content](../protocol/token-gated-content.md) key handoffs.

**Pack**: A group of token-gated files by the same publisher sharing the same `GATE_TICKER` and `KEY_HASH`. Pack membership is implicit in that triple, so a former issuer's files never merge into the current issuer's pack (see [FILE pack semantics](../protocol/actions/file.md#pack-semantics)); the protocol does not have a separate "pack" ACTION or table. Holders unlock the entire pack atomically with one key. Optionally surfaced in TIS via `pack_id` on file entries and a top-level `packs` display map.

**Token Gating**: Restricting access to content or capability based on whether an address holds a specific token. XChain supports cryptographic token gating for files (see **gated FILE**) and access-control patterns for off-chain systems via signed-challenge verification.

---

## Validator and System Actions

These five wire-decoded ACTIONs are not exposed in the SDK. ANCHOR, ATTEST, and NODEPROOF are validator-broadcast or system-synthesized; ROLLCALL and SLASH may be published by anyone holding the required signed material.

**ANCHOR**: A validator-broadcast ACTION that commits a quorum-signed state checkpoint (per-block ledger, actions, and contract hash triple) to the anchor chain (DOGE on all networks). The checkpoint bundle also carries each chain's SPV light-client roots, and the archive versions record the signed cross-chain match records on-chain. ANCHOR is what allows light clients to verify indexer state against a threshold of validator signatures without trusting a single operator.

**ATTEST**: The external-data attestation lifecycle ACTION; [ATTEST](../protocol/actions/attest.md) defines every version. Version 0 is VM-emitted when a smart contract calls `xchain.attestation.request(...)`, requesting an external data fetch (an HTTPS URL or an AI model prompt). Version 1 carries the quorum-verified response plus validator signatures: below a network's response-mirror activation height it is a validator-broadcast transaction, and at or above it the response reaches every indexer through the hub mirror and is recorded as a v1 row with no transaction. Version 2 is system-synthesized by the indexer when the request deadline expires without a quorum response. Versions 3 and 4 are the cross-chain relay pair that carries an LTC- or DOGE-emitted request to BTC and its response back. Versions 5 and 6 are the Dogecoin batch head and continuation that land mirror-delivered responses on chain.

**NODEPROOF**: A validator-broadcast ACTION that records a quorum-signed verdict proving which validators correctly answered a periodic block-data possession challenge, confirming they operate a real coin full node rather than relying on mirrored databases. Valid on BTC only (with extension to other chains planned).

**ROLLCALL**: A validator liveness roll call published on Dogecoin. Validators sign a message bound to a Bitcoin epoch block's ledger hash, proving they were live after that block existed. Any party may publish signatures, and the present set is the union of every valid ROLLCALL for the epoch. A validator absent for two consecutive rolled epochs is evicted by deactivating its stake, which is refunded after cooldown and never burned.

**SLASH**: A permissionless ACTION that burns an equivocating validator's entire capability bond. Anyone who catches a validator signing two conflicting values for the same consensus slot can submit the two signed messages as a SLASH proof. If the proof is valid, the offender's stake is burned in place; the submitter receives a governance-configured bounty from the burned amount.

XCALL is a related but separate case: it is mirror-injected rather than one of the five wire-decoded ACTIONs above.

**XCALL**: A mirror-injected, VM-emitted ACTION that lets a smart contract on one chain call a method on a contract deployed on a different chain, then receive the result through a callback method. The cross-chain relay is performed by the validator federation with no extra on-chain transaction. Version 2 is system-synthesized when the call expires before a result arrives.

---

## Governance

**VOTE**: A user-submittable, on-chain ACTION that casts a token-weighted ballot on a governance poll. Distinct from the hub validator network's own off-chain PBFT voting (used to approve configuration changes); VOTE is how token holders themselves vote on-chain.

---

## Infrastructure

**coin**: The native currency of an underlying blockchain: BTC on Bitcoin, LTC on Litecoin, DOGE on Dogecoin. Coins pay miner fees and can pay XChain protocol fees; they are distinct from tokens, which are created and tracked by the XChain protocol itself.

**GAS address**: The address authorized to issue the XCHAIN gas token for a chain and network. It is pinned in the bundled coin registry (`src/coins/<COIN>.js`) and covered by the consensus config pin, not set through an indexer's environment or local configuration. The GAS address is exempt from the reserved ticker restriction that would otherwise block `XCHAIN` issuance.

**XCHAIN**: The platform gas token. Actions that write to the indexer database charge fees in XCHAIN. Fee parameters such as `GAS_PRICE` and the gas schedule, together with the GAS address, are consensus-critical values pinned in the bundled coin registry. They change only through a coordinated activation; changing them on one public-network node would fork it from the network. See [Gas and Fees](../concepts/gas.md).

**reorg (chain reorganization)**: A blockchain event where a previously confirmed block is replaced by a competing chain of greater proof-of-work. The XChain decoder and indexer detect reorgs and roll back their state to the reorg block before re-indexing from that point.

**bootstrap**: A pre-built database snapshot that allows a new node to start from a recent block height instead of parsing the entire blockchain from genesis. Dramatically reduces initial sync time.

---

## Databases

**decoder database**: A MariaDB database populated by the decoder service. Contains raw decoded XChain transactions as extracted from blocks, before validation. Named `XChain_{CHAIN}_{NETWORK}_Decoder` (e.g., `XChain_BTC_Mainnet_Decoder`).

**indexer database**: A MariaDB database populated by the indexer service. Contains validated, processed XChain state: token records, balances, orders, dispensers, etc. Named `XChain_{CHAIN}_{NETWORK}_Indexer` (e.g., `XChain_BTC_Mainnet_Indexer`).

**LevelDB**: A key-value store used by xchain-utxo-tracker for fast local storage. Does not require a separate database server.

**Token Information Standard (TIS)**: A JSON schema defined by XChain for associating rich metadata (images, descriptions, links) with tokens. Token projects publish a TIS-compliant JSON file at a well-known URL that the explorer can discover and display.

---

## Networks

**mainnet**: The live production blockchain network. Transactions cost real money. XChain tokens on mainnet have real value.

**testnet**: A public blockchain test network where coins have no real value. Suitable for testing with a realistic block confirmation time.

**regtest**: A local blockchain mode where the operator controls block production. Blocks are mined on demand, coins have no value, and the chain can be reset at will. The recommended environment for XChain development.

**OP_RETURN**: A Bitcoin script opcode that marks a transaction output as provably unspendable. XChain uses it to embed ACTION data in a transaction output (up to 80 bytes per output: 76 bytes of user data plus a 4-byte XCHN prefix) without creating a spendable UTXO.

**P2SH**: Pay-to-Script-Hash. A Bitcoin transaction type that XChain uses for larger ACTION payloads (over 76 bytes of user data) that don't fit in OP_RETURN. Uses a two-transaction pattern: a funding transaction, then a spend that reveals the data.

**P2WSH**: Pay-to-Witness-Script-Hash. The SegWit equivalent of P2SH. Used by XChain for large payloads on chains that support SegWit.

**multisig**: Multi-signature. A Bitcoin transaction type that XChain can use to embed ACTION data by encoding it in the public keys of a multisig output.

**UTXO**: Unspent Transaction Output. The fundamental unit of value on Bitcoin-family chains. Each UTXO represents a discrete amount of coin that can be spent as the input to a new transaction.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
