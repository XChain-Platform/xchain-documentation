<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Attestation Providers

Attestation **providers** are named services that the validator network queries for Bitcoin contracts through the [attestation framework](../actions/attest.md). A Bitcoin contract emits an `ATTEST v0` request naming a provider; the deterministic responsible validators fetch independently and agree on a signed canonical result. Hubs deliver that result and its signed effective time to the Bitcoin callback through the response mirror, and Dogecoin records it in a v5/v6 batch, never Bitcoin. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay wire format is not in use. See [response delivery](../actions/attest.md#response-delivery-and-dogecoin-recording).

The provider determines two things: how the request payload is interpreted, and how validators decide that independent answers agree (the consensus strategy). The contract-facing API is identical across providers; only the payload format and trust model differ.

The set of providers is **governance-controlled**; new providers can be added without changing the contract API.

Each provider also carries a **`min_fee_xchain`** setting; a governance-configurable floor on the optional paid-attestation fee (`feeTick`/`feeAmount` in the request). Requests whose on-chain `FEE_AMOUNT` falls below the provider's floor are skipped by validators: the request expires after its deadline and the fee is refunded to the caller rather than being served. Under an expiry backlog, the callback and refund can land a few blocks later because the [ATTEST expiry sweep](../actions/attest.md#version-2-expire) is capped per block.

```mermaid
flowchart TD
    Request["Contract emits ATTEST v0 naming a provider"] --> FeeCheck{"FEE_AMOUNT at or above<br>the provider's min_fee_xchain floor?"}
    FeeCheck -->|"no"| Skipped["Validators skip the request"]
    FeeCheck -->|"yes"| Fetch["Validators holding the attestation capability<br>fetch the answer through the provider"]
    Fetch --> Consensus{"Validators agree via the provider's<br>consensus strategy?"}
    Consensus -->|"yes, before deadline"| Respond["Signed result delivered through the hub response mirror"]
    Consensus -->|"no"| Pending["Request stays pending until its deadline block"]
    Skipped --> Pending
    Pending --> Expire["Capped expiry sweep after deadline:<br>request expires, status=expired,<br>empty payload, fee refunded"]
```

## Available providers

| Provider | Purpose | Payload | Consensus |
|---|---|---|---|
| `http_get` | Fetch an HTTPS URL and return the response body | A URL string | Exact byte-equality across validators |
| [`llm`](./llm.md) | Send a prompt to an approved language model | JSON prompt envelope | A judge model decides semantic equivalence |

### `http_get`: the endpoint must be stable

`http_get` reaches agreement on the **exact response bytes and HTTP status code** returned to each validator. Because the status code is part of what validators agree on, the target endpoint must answer every validator with the same body and the same status during the request's lifetime. Endpoints that vary per request break agreement silently:

- conditional caching that returns `200` to one validator and `304` to another,
- rate limiting that returns `429` or `503` to a subset,
- load-balanced backends whose bodies differ byte-for-byte,
- any content that changes between fetches (timestamps, random ordering, session tokens).

When validators land on different answers, no group reaches quorum. The request does not raise a retryable error; it stays pending until its deadline block and then **expires** (the contract receives a `status='expired'` response with an empty payload, and any attestation fee is refunded). Point `http_get` at a stable, deterministic URL (for example a pinned data snapshot or a versioned API path) rather than a live, cache-fronted, or rate-limited endpoint. For answers that legitimately vary across validators, use a provider whose consensus tolerates variance, such as [`llm`](./llm.md).

See [`ATTEST`](../actions/attest.md) for the request/response/expire wire lifecycle, and [Smart Contracts](../../concepts/smart-contracts.md) for the contract-side `xchain.attestation.*` API.

---

**Copyright © 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC – https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later) with a commercial license available for proprietary use.
