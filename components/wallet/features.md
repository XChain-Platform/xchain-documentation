<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Features

This document walks the feature surfaces grouped by capability rather than by route. For the route-by-route walk see [UX Surfaces](ux.md).

## Token issuance

Full lifecycle support for XChain tokens (and assets, sub-assets, numeric issuances):

- **Issue**: `IssueTokenForm.jsx`. Set tick, max supply, decimals, description, divisibility, lockable / unlockable. Token wizard (`TokenWizard.jsx`) wraps issue + initial mint + first distribution into a single guided flow for non-power-users.
- **Mint**: `MintForm.jsx`. Mint up to the remaining supply.
- **Destroy**: `DestroyForm.jsx`. Burn supply.
- **Token admin**: `TokenAdminForm.jsx`. Owner-only operations: lock supply (no further mint), transfer ownership, update description.
- **Distribution**: distribute mint to a single recipient via Send, to many via Airdrop, against a price via Dispenser, or against a holder snapshot via Dividend.

## Distribution surfaces

- **Airdrop**: `AirdropForm.jsx`. Multi-recipient distribution with a parsed-recipients preview (`core/src/airdrop/parseRecipients.js`), paste or upload a CSV, the wallet shows you exactly what will go where before you sign. Pending-airdrop tracking (`core/src/flows/pendingAirdrops.js`) handles long-running multi-tx airdrops with resume on interruption.
- **Large Send**: `LargeMultiSend.jsx`. Pays everyone on a CSV list, with a review of the people, amounts, transactions and network fee first. See [Large Send](#large-send).
- **Dispenser**: `DispenserForm.jsx` to create, `DispensersList.jsx` to browse, `DispenserDetail.jsx` to buy / inspect / close. A dispenser sells token X for native coin at a fixed rate; the buyer sends the coin and the dispenser auto-distributes the token.
- **Dispenser explorer**: `DispenserExplorer.jsx`. Cross-token discovery view, sortable by price, asset, escrow, or remaining supply.
- **Dividend**: `DividendForm.jsx`. Distribute a payout proportional to a holder snapshot; reads the explorer for current balances and shows the per-recipient breakdown before sign.

## Large Send

Large Send pays everyone on a CSV list and splits a long list over several transactions. A send that was interrupted can be resumed.

**Before a repeated payment.** When you start or resume a Large Send, the wallet compares it with the payments it has on record. If someone was paid already, may have been paid, or is waiting in another Large Send, the wallet asks before it sends anything more. It also asks for a new list, for example one you pay every month. You can then choose:

- **Pay the Others** leaves these people out of this send and pays the rest.
- **Unclear Too** pays the rest and the people whose payment is unclear.
- **Pay Everyone** pays the whole list, including the people who were paid before. Use it for a monthly list. It is offered only while the new list has not sent anything.
- **End Send** ends the send without paying anyone else.

If nobody else is left to pay, **Finish Send** replaces **Pay the Others** and completes the send without paying these people again, and **Pay Unclear** replaces **Unclear Too**.

**Who was paid.** When the wallet asks, and after you end a send, the page sorts the payments into groups. Open a group to see its people.

| Group | Meaning |
|---|---|
| Sent by this send | This Large Send made the payment. |
| Sent by another send | Another send from the same address made the payment. |
| Waiting in another send | Another Large Send that is running will make the payment. It is not paid yet. |
| Unclear | The wallet cannot tell whether the payment was made. Check in a block explorer before you pay again. |
| Not paid yet | The wallet knows of no payment. |
| Left out | You left the payment out of this send. |

**End Send.** You can end a Large Send that is paused. It pays nobody else, and this cannot be undone. Payments already sent stay as they are, and the coins it set aside can be used again.

**The people not paid yet.** After you end a send, open **Not paid yet** and choose **Copy List** or **Save List**. Do this before you leave the page, because the page of an ended send does not open again. You can start a new Large Send with the saved list. If you load the original file instead, the wallet shows who was already paid and lets you pay only the others.

**Coins set aside.** Other transactions cannot use the coins an unfinished Large Send still needs until it finishes or you end it. Coin control marks these coins **Set Aside**, and you cannot select them.

**What the wallet knows.** It knows the payments you sent from the same address on this device, with Large Send or with Send. It does not know about payments sent from another device, airdrops, or older sends that are no longer in the wallet's records. Finish a Large Send on the device where you started it.

## DEX surface

The wallet exposes the platform's full on-chain DEX:

- **Markets list**: `MarketsList.jsx`. Discovery view across all token pairs.
- **Market view**: `MarketView.jsx`. Per-pair surface combining:
  - Price chart via `MarketChart.jsx` (lightweight-charts, fed from explorer trade history)
  - Place-order panel (`PlaceOrderPanel.jsx`), limit ORDER with expiry; native-coin or token side
  - Orderbook (`OrderbookPanel.jsx`), bucketized, with `core/src/market/bucketize.js`
  - Recent trades (`RecentTradesPanel.jsx`)
  - Open orders (`OpenOrdersPanel.jsx`), your unfilled orders with cancel
  - Trade history (`TradeHistoryPanel.jsx`), your fills

Order matching happens in `xchain-indexer`; the wallet only places + cancels.

## Betting (BET)

Parimutuel betting markets, offered on every chain whose descriptor advertises `BET`. The wallet
covers both roles: the bettor who backs an outcome, and the oracle who runs the market.

- **Markets list**: `BetFeedsList.jsx`. Discovery view with search, a network filter, and status
  pills that show the market's STORED status rather than one recomputed from the clock.
- **Market view**: `BetFeedDetail.jsx`. Pools per outcome and the place-bet flow itself. Note it does
  NOT project what a win would pay: `projectBetPayout` exists in `betQueries.js` but no screen calls it,
  so a bettor sees the current split and the round-down warning without the number itself.
- **Create a market**: `CreateBetFeedForm.jsx`. Label, 2 to 16 outcomes, wager token, oracle fee,
  deadline, refund window, optional minimum stake and allow/block lists.
- **My bets**: `MyBets.jsx`. Your wagers across every address, as open / won / lost / refunded.
- **Oracle console**: `OracleConsole.jsx`. The markets you run: Resolve (legal only between the
  deadline and the end of the refund window), Cancel (legal only before a terminal state) and Edit
  lists (shown on an open market the connected address created; it replaces, keeps or detaches the
  allow and block list references with BET v4, for bets placed afterwards). In watcher mode each one
  builds an unsigned transaction instead of signing. Edit lists does not check whether the network
  has activated BET v4, so on a testnet chain below its v4 activation height the indexer rejects
  the edit; mainnet runs v4 from genesis.
  Every other market term is fixed at creation, so correcting an outcome, token, fee or deadline
  still means Cancel plus "Copy to a new market".
- **Oracle record**: `OracleRecord.jsx`. An oracle's history and fees earned, for judging a market
  before staking on it.

Composers live in `core/src/flows/betActions.js` (one per wire format) and read paths in
`core/src/flows/betQueries.js`. Creating a market and placing a bet are both fee-bearing and mount
`NativeFeeToggle`; resolve, cancel and list edits are not fee-bearing and deliberately do not.

Settlement is automatic: payouts credit the address that placed the bet, so there is no claim step
and no claim button.

## Encrypted messaging

`MESSAGE` action with three encryption modes:

- **ECIES**: multi-device default. Encrypt to the recipient's public key; recipient decrypts with their private key. The recipient doesn't need to be online or have prior contact.
- **ECDH**: session-based. Two parties run a Diffie-Hellman exchange to derive a shared secret; subsequent messages use that secret. Forward secrecy across sessions.
- **AES**: pre-shared key. Out-of-band shared secret; useful for groups or for a known counterparty.

Surfaces:

- **Compose**: `ComposeMessage.jsx`. Pick recipient (with public-key auto-resolution from on-chain history), pick encryption mode, write the body. Replies and threads default to the original encryption mode.
- **Inbox**: `MessagingInbox.jsx`. Decrypted message list with unread badge, reply, and ECIES-multi-device sync (your other devices that share the same mnemonic see the same inbox).

Pubkey lookup is automatic, the SDK queries the explorer for the recipient's most-recent on-chain transaction and extracts their public key from the input. If the recipient has no on-chain history the wallet surfaces a helpful error before sign.

## Large files

The Publish file, Attach artwork and Gated publish forms offer a multi-part upload method for a file too large for one transaction. The wallet splits the file into parts, each its own transaction, which the network reassembles byte-for-byte. A multi-part file is one manifest plus its parts. The review screen shows the number of parts and transactions and the total fee, and one approval covers the funding and all part transactions. Artwork is linked only after the last part confirms. The explorer serves the reassembled file, identical to the original, at `/{COIN}/api/file/<manifest action index>/raw`. See [Multi-part files](../../protocol/actions/file.md#multi-part-files-versions-1-and-2). A file can have up to 65,535 parts, and each part holds up to 389,920 bytes as a Taproot envelope part or 8,114 bytes as a Standard part, so the wallet can publish a file of up to about 25.5 GB with envelope parts or about 531 MB with Standard parts. Within those limits, the practical limit is the cost of the transactions. A gated file is limited to 64 MiB (67,108,864 bytes). All three forms work in the web wallet, the Chrome extension and the desktop app, with every upload method they offer, Taproot upload and Standard.

## Smart contracts

xchain-vm runs JavaScript contracts in sandboxed V8 isolates with deterministic execution and AST-based gas metering. The wallet's contract surface:

- **Deploy**: `DeployContractForm.jsx`. Paste / upload contract source, see syntax-validation result, see gas estimate, sign the DEPLOY action.
- **Execute**: `ExecuteContractForm.jsx`. Pick a deployed contract, choose a method, fill arguments, see gas estimate, sign EXECUTE.
- **Funds**: `ContractFundsForm.jsx`. DEPOSIT a token into a contract's escrow; WITHDRAW back out.
- **Browse**: `ContractsList.jsx` per chain; `ContractDetail.jsx` shows bytecode + state + recent calls.
- **Author utilities**: syntax validation, float detection (a non-blocking lint warning; prefer `xchain.math` arithmetic), base64 encoding, gas estimation. All exposed by the SDK; the wallet wraps them behind the form UI.
- **ContractClient**: for repeated interactions with a specific contract, the SDK exposes a bound client. The wallet uses it under the hood; advanced users can mint one in the dApp bridge.

## BTC staking + delegation

Validator (capability) staking is Bitcoin-only and stakes XCHAIN, not BTC. Becoming a validator on mainnet opens after people are running their own nodes. Please do not stake XCHAIN to become a validator until then. Contract-targeted staking runs on every chain through `ContractStakeForm.jsx`.

- **Stake**: `StakeForm.jsx`. STAKE v1 (new stake) or v2 (top-up of a pubkey this address already staked): an XCHAIN amount plus a 64-hex Ed25519 signing pubkey. There is no lock period; the pubkey qualifies for each capability automatically once its total stake reaches that capability's minimum.
- **Unstake**: `StakingActionForm.jsx`. UNSTAKE for one signing pubkey, in full or as a partial amount. The XCHAIN returns to the staking address after a cooldown measured in blocks (default 1000).
- **Delegate signing key**: `DelegationActionForm.jsx`. DELEGATE v0 adds a signing key that may sign for this address's stake. Delegation is additive: it never moves stake and never changes staked amounts.
- **Revoke delegation**: same form. DELEGATE v2 removes a delegated signing key, which stays valid for 6 blocks after the action confirms.
- **Claim rewards**: `StakingActionForm.jsx`. COLLECT sweeps accrued XCHAIN validator rewards, in full or as a partial amount.
- **Staking list**: `StakingList.jsx`. The wallet's validator stakes (Bitcoin) and contract stakes (every chain) in one list, with search and a network filter. `StakeDetail.jsx` drills into one stake: a validator stake has Rewards / Delegation / Details tabs, a contract stake has Positions / Slashes / Details.
- **Operator dashboard**: `OperatorDashboard.jsx`, opened from a validator stake's detail page. A read-only view of the address's publishing activity, validator performance metrics, staking status, signing-key delegation chain and rewards, plus a quick-compose for PRICE-oracle broadcasts.

## Governance (VOTE)

Token-weighted governance polls, on every chain:

New binding polls are refused wherever the work-limit rule is active. That includes mainnet and
testnet at their release heights and regtest from genesis. A binding poll that was already open still
finalizes, but its contract callback does not run. Advisory polls leave the callback fields empty
and remain available.

- **Browse polls**: `GovernancePolls.jsx` lists polls per chain with lifecycle status (open / finalized / failed quorum); `PollDetail.jsx` shows the question, options, tallies, and the caller's ballot.
- **Create poll**: `CreatePollForm.jsx`. Pick the weight token, end block, options, tally and weight modes, optional quorum / deposit, and the binding-poll callback fields.
- **Vote**: cast approval or split ballots from `PollDetail`; a later ballot replaces your earlier one.
- **Delegate**: `DelegateVoteForm.jsx` sets or clears a standing per-token delegation of voting weight.
- **Availability guard**: `useGovernanceAddressesPresent` hides the whole feature where the wallet has no addresses on a governance-capable chain.

## Multisig

See [Multisig](multisig.md) for the full state machine. The wallet supports:

- **Classical n-of-m**: every cosigner produces a partial PSBT; coordinator finalizes via `xchain-sdk`'s `wallet.signMultisigPsbt`. Today: software signer is the path of least resistance; hardware signers surface a deferral with a fallback.
- **MuSig2**: two-round protocol per BIP327 (round 1: collect public nonces; round 2: collect partial signatures) producing a single Schnorr signature indistinguishable from a single-signer transaction. Software-signer-only today; hardware-signer support is firmware-gated.
- **Per-address multi-config**: schema v2 supports more than one multisig config per address, useful for rolling key rotation.
- **Transport**: paste-inbox + camera scanner + AnimatedQrFrames for offline cosigner round-trips. See [URI Schemes](uri-schemes.md) for the encoded envelope.

## Cross-chain flows

**January 1 mainnet status:** Cross-chain orders and swaps are not open on mainnet yet. Their wallet
forms describe staged functionality. New offers are closed on testnet too from its release heights,
and stay open on regtest. Same-chain DEX forms remain available.

- **Cross-chain swap**: `CrossChainSwapForm.jsx`. SWAP action across chains (BTC ↔ LTC ↔ DOGE) coordinated by `xchain-hub`.
- **Cross-chain order**: `CrossChainOrderForm.jsx`. ORDER with `GIVE_COIN` and `GET_COIN` on different chains, escrowed on the give chain, matched by the validator federation with partial fills and settled through CROSS_SETTLE; token-only on both sides, with the receive address resolved on the get chain.
- **Cross-chain templates**: `CrossChainTemplates.jsx`. Pre-built parallel-composer presets like "issue token on BTC + seed dispenser on LTC atomically".
- **Parallel composer**: `ParallelComposer.jsx`. Custom multi-chain action sequence with per-chain SDK instances and atomic-or-rollback semantics where the protocol allows.
- **Per-chain SDK registry**: `core/src/sdk/SDKRegistry.js`. The wallet keeps a registered SDK instance per chain so cross-chain flows can call into multiple chains in one user-confirmed step.

## Proof verification (SPV)

The wallet does not take displayed balances and history on trust from the explorer. It verifies them against a quorum-signed checkpoint using the SDK light client (`sdk.light`), so a compromised server can withhold data but cannot make a forged balance or fabricated action verify.

- **Verified surfaces**: token balances (`BalanceList` / `HomeTabs` / `Home`) and history actions (`History` `EntryRow`). The native coin is not badged (it is not in the committed state tree).
- **Badges**: `VerifiedBadge.jsx` renders `verified` / `proof-failed` / `unverified` per row. `core/src/flows/verifyBalances.js` (`verifyAddressBalance` / `verifyAddressAction`) wraps `sdk.light` and normalizes to `{ status, amount, height, reason }`; it never throws. Only a concrete proof-versus-amount contradiction is `proof-failed`, quorum / checkpoint / transport problems degrade to `unavailable`.
- **Wiring**: `core/src/shared/hooks/useProofVerification.js` runs a bounded per-row fan-out and reduces verdicts (any contributing address failing fails the row). The `verifyProofs` setting (default on) gates it; background hosts expose `balances.verify` / `history.verify`.
- **Trust root**: the signer set comes from the SDK's pinned launch trust root and follows validator rotation forward, not from the explorer. See the SDK [Light Client](../sdk/light-client.md) reference and [Security](security.md#proof-verification-spv).

## dApp bridge

The wallet exposes `window.xchain` to dApps in browser tabs. See [Bridge](bridge.md) for the full API. Provided methods:

- **`connect`**: initial origin grant
- **`getAccounts`** / **`getBalances`** / **`getSupportedChains`**, read-only
- **`signMessage`**: arbitrary message; user-confirmed
- **`signPsbt`**: sign a dApp-supplied PSBT under user-controlled paths
- **`signAction`**: sign a dApp-supplied XChain action; the wallet decodes + reviews + signs
- **`sendAction`**: sign + broadcast in one approval
- **`signIn`**: Login with XChain (`@dankest-llc/xchain-connect`'s `formatSignInChallenge` + `parseSignInChallenge`)
- **Events**: `accountsChanged`, `chainChanged`, `disconnect`, plus action-status streams via the SDK's WebSocket layer

## Air-gapped PSBT signing

For users who keep keys on an offline device:

- **Encoded transport**: chunked PSBT-QR over multiple frames (`core/src/uri/psbtQr.js`); BIP21 envelope for short payloads (`core/src/uri/bip21.js`); dedicated multisig PSBT envelope for cosigner rounds (`core/src/uri/multisigPsbtEnvelope.js`)
- **Animated frames**: `AnimatedQrFrames.jsx` paints multi-frame QRs; default 3 fps; `prefers-reduced-motion: reduce` flips to manual prev / next
- **Camera scanner**: `QrScanner.jsx` reads frames from the device camera; `core/src/uri/detectQrContent.js` routes BIP21 / PSBT-QR / multisig-envelope / sign-in-challenge / generic-string content to the right handler
- **UR (Keystone / Passport) ingestion**: `core/src/uri/urPsbt.js` decodes `ur:crypto-psbt` animated-QR streams from UR-speaking hardware signers (bytewords + minimal CBOR + fountain-code reassembly), wired into the PSBT sign form's paste and camera-scan paths. See [URI Schemes](uri-schemes.md#ur-urcrypto-psbt-ingestion).
- **Cross-shell pairing**: `RemoteSigner` lets the offline shell sign for the online shell once the channel is established

## Onboarding & recovery

- **License gate**: first launch, and any change to the license version, requires reviewing the license terms before wallet setup. The agreement checkbox remains disabled until the full text fits in the visible panel or the user scrolls to the end; the user must then check it before **Accept and continue** is enabled.
- **Create**: fresh BIP39 12-word mnemonic by default (24 words selectable), optional 25th-word passphrase captured once and stored encrypted alongside the mnemonic, password-derived vault encryption
- **Import**: BIP39 (12 / 15 / 18 / 21 / 24 words) with an optional passphrase, FreeWallet or Dogewallet phrases, Counterwallet legacy, or single WIF. A recovery phrase carries no record of whether a passphrase was used, so importing without the original passphrase opens a different, empty wallet with no warning
- **Migrate to BIP39**: one-way migration from Counterwallet legacy mnemonic; fresh BIP39 phrase, opt-in sweep flow to move balances
- **Discover used addresses**: gap-limit scan that populates already-used receive addresses on import
- **Dry-run restore**: verify a mnemonic + passphrase pair against the first N derived addresses without committing to a fresh wallet
- **Backup file**: full vault export, including the encrypted passphrase where one is set, re-wrapped under a backup-specific KDF
- **Add address**: `AddAddressModal` batch-generates 1-25 addresses (Coin + Type picker), sequentially; hardware wallets prompt the device per address
- **View private key**: per-address WIF export; gated by a warning in an unlocked session (no password re-entry); requires unlock when the wallet is locked

## Lock / unlock / auto-lock

- Argon2id-derived session key cached in `chrome.storage.session` (extension), an OS-keychain-encrypted `session.bin` (desktop, when a keychain backend is available, else in memory), or in-memory only (web)
- Foreground auto-lock with configurable timeout (default 15 minutes)
- Background auto-lock on the extension (popup closed) and desktop (at launch, and while the app is hidden or its windows are minimized), using the same timeout
- Manual lock action accessible from the global menu and via keyboard shortcut
- Browser-close drops the session-key namespace automatically
- OS keychain auto-unlock on desktop is on by default wherever a keychain backend is available, bounded by the auto-lock window at launch; Lock clears it (see [Shell; Desktop](shell-desktop.md#os-keychain-auto-unlock))

## Internationalization & accessibility

- **i18n**: string registry under `core/src/i18n/`; English ships by default. Locale picker in Settings → Display.
- **Static a11y audit**: five-rule mechanical scan (button label / img alt / input label / textarea label / div-onclick role+tabIndex) over every shared route + UI primitive. CI fails on regression.
- **Reduced motion**: `prefers-reduced-motion: reduce` flips `AnimatedQrFrames.jsx` from auto-advance to manual stepping with prev / next buttons; cadence label flips from "3 fps" to "manual".
- **WCAG 2.2 AA**: accessibility target across keyboard, screen-reader, contrast, motion, forced-colors, touch-target, zoom, and reflow behavior.

## Reproducible builds

The pre-signing Linux desktop bundle is **Level-2 reproducible**:

- Digest-pinned base image (`Dockerfile`)
- Frozen lockfile (`pnpm install --frozen-lockfile`)
- `SOURCE_DATE_EPOCH` derived from `git log -1 --pretty=%ct`
- `RELEASE_HASHES.txt` SHA-256 manifest emitted by `packages/desktop/scripts/build.sh`
- 19-rule static scaffolding audit (`packages/core/scripts/repro-build-audit.js`) run in CI

See [Reproducible Builds](reproducible-builds.md) for the run-twice-and-compare verification protocol.

## URI scheme handling

The wallet understands two families of URI:

- `bitcoin:` / `dogecoin:` / `litecoin:`; BIP21 payment URIs
- `xchain:`: XChain-specific URIs (e.g. action-share links)

Which of these each shell claims from the operating system or browser differs by shell: the mobile app claims all four schemes, the desktop app declares all four and makes itself the default handler for `xchain:` (for the coin schemes only after an opt-in), the web app registers `web+xchain:` (and bare `xchain:` where the browser allows it), and the extension declares `web+xchain:` in its manifest. [URI Registration](uri-schemes.md#uri-registration) has the per-shell table.

## Connected sites + permissions

Every dApp grant is persisted in the vault's `connectedSites` collection:

- **Per-origin grant**: origin, granted methods, granted addresses, granted-at, last-used-at
- **Action-level policy**: `always` / `ask` / `never` per action
- **Surfacing**: Settings → Connected Sites for revoke; approval popup for new requests; per-action review on every privileged call (regardless of policy)
- **Revocation**: single-click; immediate effect; the dApp's next call surfaces a fresh approval prompt

## Notifications

- **In-app**: toast notifications on action submission, broadcast, indexed
- **Browser**: optional desktop notification on indexed action completion (extension + desktop)
- **WebSocket-driven**: hooks into the SDK's `onAction(address)` and `onCoinpayRequired()` for live updates without polling

## Watch apps and iPhone Duo

- **Apple Watch**: the watch app is named XChain, is embedded in the iOS app, and is set up from it.
- **Wear OS**: the watch app is named XChain, ships beside the Android app in the same Google Play listing, and pairs with it. It ships on the Play lane only, so the direct-download APK has no watch build.
- **Watch surfaces**: both watch apps show balances, where one tap switches every amount between token units and fiat value; token detail with artwork and a 7-day price line; wallet alerts; a receive QR; and a status screen with Hide amounts. Apple Watch also has complications. Wear OS has a Tile and complication.

The watch holds no keys, signs nothing and approves nothing, so a pending request offers only Open on phone.
See [Shell: Watch](shell-watch.md) for the phone-to-watch boundary, alert delivery and mobile auto pay behavior.

- **iPhone Duo**: support lives in the same iOS app. Folding and unfolding keep the open screen, form values and an open confirm without a reload. With the device open on a vertical fold, Home splits into balances on one side and token detail or an open review on the other, with the divider on the fold.

## Developer mode

Settings → Developer enables:

- Network override per chain (e.g. point Bitcoin at testnet or regtest)
- Custom RPC endpoint per service (encoder, explorer, hub)
- Diagnostic dump (`core/src/flows/diagnosticDump.js`), anonymized state snapshot for bug reports
- Verbose action-decoder output

Developer mode is off by default. Enabling it surfaces a banner in every shell so the user remembers they're not on the default network.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later).
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
