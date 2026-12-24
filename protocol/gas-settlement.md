<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->

# GAS settlement accounting

These indexer height gates use the settling chain's block index. Existing
activation values and behavior before each gate remain unchanged.

| Registry key | Mainnet | Testnet | Regtest | Rule after activation |
|---|---|---|---|---|
| `deploy_fee_cap_activation.DEPLOY_FEE_CAP_ACTIVATION` | UNARMED | UNARMED | 0 | Cap the deployment fee at available GAS after constructor effects and pending carrier debits. |
| `guard_gas_single_view_activation.GUARD_GAS_SINGLE_VIEW_ACTIVATION` | UNARMED | UNARMED | 0 | SEND and DESTROY share the running amount balance with controller guard reservations and fee debits. |

The rows live in `xchain-indexer/src/protocol_changes/gates_7.js`. These are
indexer-only rows, with no shared registry mirror or environment override.
Public network activation requires a separately coordinated release.

DEPLOY reads the complete ledger balance after constructor execution, subtracts
same-write carrier debits from that balance, then applies the existing fee clamp.
Its execution record retains metered `GAS_USED`; only the amount charged is
capped. Native payment and rejected deployments keep their existing behavior.
The indexer refuses to load a gate table where this gate starts later than the
[VM allocation-meter gate](./flag-days.md#vm-allocation-meter-height-gate) on any
network, because that gate adds the price of the source to a deploy's fee.
This gate adds no admission-time reserve and does not change constructor limits.

For SEND and DESTROY, a GAS leg reserves guard fees from a copy already reduced
by that leg's amount. Valid legs reduce the shared running balance, so later
legs see both earlier amounts and guard charges. SEND token, source-address and
recipient-address guards continue to reserve cumulatively. Below activation,
the separate GAS view and existing same-token SEND handling remain unchanged.

See [Protocol Activation](./protocol-activation.md) for the activation model.
