<!--
Copyright © 2025–2026 Dankest, LLC
SPDX-License-Identifier: AGPL-3.0-or-later
Licensed under the GNU Affero GPL v3.0 or later; see LICENSE.md.
A commercial license is available, contact legal@dankest.llc.
-->

# Building AI Agents on XChain

XChain is built to be easy for AI agents and LLM-powered tools to use. Not as an afterthought, but as a design goal. This section is the starting point if you are building an agent (or are one).

## What an agent can do today

**Read everything.** Every token, balance, trade, smart contract, and attestation on every chain XChain runs on (Bitcoin, Litecoin, and Dogecoin today) is queryable through the explorer's REST API. No API key, no account. The API is described by a machine-readable spec at `https://explorer.xchain.io/openapi.json`, and every error carries a stable machine-readable code (see [Error Codes](../protocol/error-codes.md)).

**Use the MCP server.** If your agent speaks the Model Context Protocol (Claude, and most agent frameworks), the `xchain-mcp` server gives it ready-made tools: token lookups, balances, dispensers, order books, contract state, checkpoint verification, across all chains and networks. See the [MCP Quickstart](mcp-quickstart.md).

**Read the docs in one request.** The full documentation is published for LLMs at `https://docs.xchain.io/llms.txt` (curated index) and `https://docs.xchain.io/llms-full.txt` (the whole corpus, one file). Every doc page is also available as raw markdown, replace `.html` with `.md` in any docs URL.

**Load the platform map.** The whole platform topology is published as one JSON document at `https://docs.xchain.io/architecture/platform-map.json`: typed nodes (services, libraries, databases), the runtime edges between them, and ordered end-to-end flows an agent can walk (submit an action, cross-chain call, attestation, replication). The human-readable version is the [interactive Platform Map](../architecture/platform-map.md).

**Verify, don't trust.** Quorum-signed state checkpoints let an agent verify platform state client-side: fetch `https://explorer.xchain.io/{COIN}/api/checkpoint/{height}/verify` and check the validator signatures yourself (the SDK and MCP server both do this for you).

## What smart contracts can do with AI

An XChain contract running on Bitcoin can request an LLM completion. The responsible validators fetch independently and sign the canonical answer, the hub mirror delivers it to the Bitcoin callback at its signed effective time, and Dogecoin records the answer on-chain, never Bitcoin. At and after the contract-request-refusal height, a request from a Litecoin or Dogecoin contract is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The ATTEST v3/v4 relay wire format is not in use. See the [LLM attestation provider](../protocol/providers/llm.md).

`llm` requests are not answered on mainnet yet, because the mainnet validators have no `llm` provider set up: such a request is accepted, expires and returns its request fee but not its gas, while `http_get` requests for Bitcoin contracts are expected to be answered; none has run on mainnet yet.

## Conventions an agent should know

- `coin` is the host chain (BTC, LTC, DOGE); `tick` is a token symbol. There is no "asset" field.
- URL coin prefixes carry the network: `BTC` mainnet, `TBTC` testnet, `RBTC` regtest.
- Amounts are arbitrary-precision decimal **strings**. Never parse them as floating-point numbers.
- Branch on error `code` fields, never on message text ([Error Codes](../protocol/error-codes.md)).

## Transacting and getting paid

- **Give an agent a wallet, safely.** A bounded agent session caps what an agent may spend (which actions, to where, how much per rolling window) enforced before anything is signed. See [Giving an AI Agent a Wallet, Safely](agent-wallets.md).
- **Charge agents for data and APIs.** An HTTP 402-style flow lets an agent pay for a data feed, API, or file in your token, inside the request itself. No accounts, no keys. See [Charging Agents for Data and APIs](charging-agents.md).
- **Bitcoin contracts that pay for AI.** A Bitcoin contract requesting an LLM or web attestation can attach a fee; the validator federation that fulfills the request earns it. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. See the [LLM attestation provider](../protocol/providers/llm.md) and [ATTEST](../protocol/actions/attest.md).

## Hard, network-enforced spending limits

For limits an agent cannot bypass even with its own key, the SDK ships a **MuSig2 co-signer**: the agent holds one key, a policy daemon you run holds the other, and the chain only accepts a single aggregate signature that cannot be produced outside policy. The daemon decodes each transaction itself before adding its half, so a lying agent gains nothing. See [Giving an AI Agent a Wallet, Safely](agent-wallets.md) for setup and the operational rules.
