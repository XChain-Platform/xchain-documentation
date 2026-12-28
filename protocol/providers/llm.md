<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Attestation Provider: `llm`

The `llm` provider lets a Bitcoin contract delegate a prompt to a governance-approved large language model. It is a thin specialization of the External Attestation Framework: payloads are JSON envelopes, consensus uses a judge-model strategy, and the chosen model is recorded in the response's `META` field. The signed answer reaches the Bitcoin callback through the hub mirror at its effective time and is recorded on Dogecoin, never Bitcoin. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay wire format is not in use.

`llm` requests are not answered on mainnet yet, because the mainnet validators have no `llm` provider set up: such a request is accepted, expires and returns its request fee but not its gas, while `http_get` requests for Bitcoin contracts are expected to be answered; none has run on mainnet yet.

For the framework itself see [`actions/attest.md`](../actions/attest.md) (its request, response and expire lifecycle is v0=request, v1=response, v2=expire).

## Request

A contract calls the standard attestation gateway with `'llm'` as the provider:

```js
xchain.attestation.request(
    'llm',
    JSON.stringify({ prompt: 'What is the capital of France?', max_tokens: 16 }),
    'handleResponse',
    [],
    { redundancy: 1, deadlineBlocks: 20 }
);
```

To include a paid-attestation fee (E1), pass `feeTick` and `feeAmount` in the options object:

```js
xchain.attestation.request(
    'llm',
    JSON.stringify({ prompt: 'What is the capital of France?', max_tokens: 16 }),
    'handleResponse',
    [],
    { redundancy: 3, deadlineBlocks: 20, feeTick: 'XCHAIN', feeAmount: '0.5' }
);
```

`feeAmount > 0` escrows the fee from the calling contract at request time. On fulfillment the fee is split among the responsible validators; on expiry or provider error it is refunded in full to the caller.

The `REQUEST_PAYLOAD` is a JSON-encoded **prompt envelope**:

| Field              | Type             | Notes                                                                                  |
| ------------------ | ---------------- | -------------------------------------------------------------------------------------- |
| `prompt`           | string           | Required. The user-facing prompt.                                                      |
| `system`           | string           | Optional system message.                                                               |
| `max_tokens`       | integer          | Optional. Capped at the provider's `max_completion_tokens` (default 1024).             |
| `temperature`      | number           | Optional. Capped at the provider's `default_temperature` (default 0).                  |
| `format`           | `text`\|`json_object` | Optional hint.                                                                    |
| `envelope_version` | integer          | Optional. Validators reject envelopes above the registered `prompt_envelope_version`.  |

Envelope size is bounded by the registry's `max_request_bytes` (8192).

## Approved Models

`approved_models` is governance-controlled. Defaults at launch:

- `claude-sonnet-4-6`
- `claude-opus-4-7`

The fetch model is resolved from the block-anchored provider config at the request's block (the `pinnedModel` supplied by the leader), ensuring every validator uses the same model for the same request. When no pinned value is present (non-consensus callers), the first entry of the allow-list is used. There is no `LLM_DEFAULT_MODEL` env override in the consensus fetch path; that env var was removed to eliminate per-operator divergence. The selected model is echoed back in the response's `META` field for audit.

The `judge_model` (default `claude-haiku-4-5`) is also block-anchored. The leader resolves `pinnedJudgeModel` from the same provider config snapshot used for the fetch model (the `judge_model` key in the governance-controlled `additional_config` at the request's block). This means a governance change to `judge_model` activated after the request's block cannot alter an in-flight round. The judge runs at `temperature=0` to evaluate semantic equivalence across candidate responses. When no pinned value is available, the provider module's compiled-in `JUDGE_MODEL` constant (`claude-haiku-4-5`) is used as a fallback.

## Consensus

| Redundancy | Strategy                                                                                            |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `1`        | No consensus. The single responsible validator's response is final after the deadline window. The responsible validator is still selected deterministically: all validators with the `attestation` capability are sorted by SHA-256(request_id \|\| pubkey) and only the top-1 entry serves the request. |
| `3` / `5`  | `judge_model` strategy. Validators fetch independently; the judge picks the canonical response. The top-REDUNDANCY entries by the same SHA-256 sort form the responsible set, with the lowest-hash validator acting as leader. |

LLM responses won't be byte-identical even at `temperature=0` (whitespace, occasional rerouting). For a Bitcoin request, the judge call decides whether they are *semantically* equivalent; if so, it returns a `canonical_index` and that proposal becomes the signed response delivered through the hub response mirror. If the judge finds no agreement, the round emits no-quorum and the request stays pending until its deadline has passed. Under an expiry backlog, the callback with `status='expired'` can land a few blocks later because the [ATTEST expiry sweep](../actions/attest.md#version-2-expire) is capped per block.

```mermaid
flowchart TD
    A["Request"] --> B["Validators sorted by<br>SHA-256(request_id || pubkey)"]
    B --> C{"REDUNDANCY"}
    C -->|"1"| D["Top-1 validator serves<br>(responsible validator)"]
    D --> E["Single response is final<br>after the deadline window"]
    C -->|"3 or 5"| F["Top-REDUNDANCY validators<br>fetch independently"]
    F --> G["Judge model evaluates<br>semantic equivalence"]
    G -->|"equivalent"| H["Returns canonical_index,<br>delivered by mirror and recorded on DOGE"]
    G -->|"not equivalent"| I["Round emits no-quorum,<br>request expires on deadline"]
    I --> J["Callback fires with status='expired'"]
```

## Auth & Transport (operator-managed)

Each validator's hub picks a transport per `xchain-hub/src/lib/hub_credentials.js`. Both transports return `{ body, meta: <model> }`; the choice is invisible to contracts and to other validators (only response bytes feed PBFT).

| Transport       | Auth source                                                                                         | Cost model                       | Determinism                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------ |
| `claude_spawn`  | `CLAUDE_CONFIG_DIR` (auto-refreshing token from `claude login`) or `CLAUDE_CODE_OAUTH_TOKEN`        | Claude Code subscription (flat) | CLI doesn't expose temperature; `judge_model` absorbs spread for redundancy≥3.       |
| `anthropic_api` | `ANTHROPIC_API_KEY`                                                                                 | Pay-per-token API billing        | Explicit `temperature=0`. Higher byte-equality rate but still gated by `judge_model`.|

Resolution order (first match wins):
1. `HUB_CLAUDE_CONFIG_DIR`
2. `HUB_CLAUDE_CODE_OAUTH_TOKEN`
3. `HUB_ANTHROPIC_API_KEY`
4. `CLAUDE_CONFIG_DIR`
5. `CLAUDE_CODE_OAUTH_TOKEN`
6. `ANTHROPIC_API_KEY`
7. Default `~/.claude-xchain` if pre-populated.

Every `HUB_`-scoped credential outranks every ambient one, so a shell's own `claude login` or OAuth token never moves a hub that was given `HUB_ANTHROPIC_API_KEY` onto `claude_spawn`.

A mixed-transport quorum still converges because `judge_model` evaluates semantic equivalence, not byte equality.

### Operator setup (`claude_spawn`)

One-time, on each validator:

```bash
CLAUDE_CONFIG_DIR=~/.claude-xchain claude login
```

Then start the hub with `HUB_CLAUDE_CONFIG_DIR=~/.claude-xchain` in the environment. The CLI's `.credentials.json` carries a refresh token that the spawned CLI auto-renews on every call. No rotation needed unless the operator logs out.

### Operator setup (`anthropic_api`)

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

No other state needed. The hub bills per token directly through the Anthropic API.

## Cost

| Component                  | Default        | Notes                                                                          |
| -------------------------- | -------------- | ------------------------------------------------------------------------------ |
| `per_call_base_fee_xchain` | `0.50`         | Higher than `http_get` (`0.01`); each call has a real upstream cost. Configured but not yet charged: requests currently escrow `0` (see `protocol/actions/attest.md`). |
| `min_stake_xchain`         | `25000`        | Higher than `http_get` (`10000`): reflects larger trust + ongoing API spend. Enforced on the responsible set at/above `STAKE_WEIGHTED_QUORUM_ACTIVATION`: a staking source below the floor is dropped before ranking, so its keys never hold a responsible slot. See `protocol/actions/attest.md`. |
| `min_fee_xchain`           | `0`            | Governance-configurable hub-local floor on the optional paid-attestation fee. Requests whose on-chain `FEE_AMOUNT` is below this value are skipped by validators and the request expires, refunding the caller. |

Validators on `claude_spawn` amortize their subscription across requests they serve; validators on `anthropic_api` pay per token. Because the base fee is not yet collected, their only per-call compensation today is the optional paid-attestation fee (`feeTick` / `feeAmount`, above); whether a feeless request is served depends on the governance-synced `min_fee_xchain` floor.

## Recommendations

- **Constrain the prompt.** Ask for short, deterministic answers (e.g. "Reply with only a number") to maximize semantic-equivalence rates for `redundancy>=3`.
- **Use `redundancy=1`** when the contract is comfortable with a single attestation (cheap path, no PBFT round). Use `redundancy>=3` when the contract needs cross-validator agreement.
- **Set a tight `max_tokens`.** Smaller responses converge faster and cost less.
- **Don't rely on freshness**: model knowledge cutoffs apply; for live data, use `http_get` against a known endpoint instead.

## References

- Provider def: `xchain-hub/src/validators/provider_registry.js` (DEFAULTS.llm)
- Provider module: `xchain-hub/src/providers/llm.js`
- Auth resolver: `xchain-hub/src/lib/hub_credentials.js`
- CLI wrapper: `xchain-hub/src/providers/llm/claude_spawn.js`
