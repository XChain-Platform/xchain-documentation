<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Shell: Chrome Extension

`@xchain-wallet/extension` is the Chrome MV3 extension shell. It targets Chrome, Edge, Brave, and other Chromium browsers; Firefox is on the post-GA roadmap.

## Surfaces

The extension exposes five user-facing surfaces, all rendering the same React core:

| Surface | Entry point | When |
|---|---|---|
| Popup | `popup.html` → `src/popup/main.jsx` | Toolbar icon click |
| Full-screen | `popup.html?fullscreen=1` | "Open in tab" from popup menu |
| Approval window | `approval.html` → `src/approval/main.jsx` | Triggered by privileged dApp / wallet operation |
| Onboarding | `popup.html?onboarding=1` | First install |
| Side panel | `sidepanel.html` → `src/popup/main.jsx` | Browser side panel (Chrome 114+); reuses the popup React tree; viewport is wider and taller than the popup |

## Window sizing and responsive layout

The toolbar popup is a 360 by 600 px surface. Its root width is capped with `min(360px, 100vw)`, so the wallet can still shrink when the browser gives it less space. The side panel and a `popup.html` page opened in a full browser tab do not inherit that cap: both use the full available window width and let the shared responsive layout measure its own container.

The shared layout has three width tiers:

| Container width | Header and navigation |
|---|---|
| Compact, under 640 px | The persistent app header wraps its actions onto a second row. A bottom bar provides Home, History, Send, Scan, and More; More opens the remaining destinations, wallet switcher, Settings, and Lock. The 360 px toolbar popup and ordinary side-panel widths land here. |
| Rail, 640 to 899 px | The header returns to one row and the bottom bar is withheld. The shared layout reserves this tier for a 64 px icon rail. The extension currently supplies no left-navigation slot, so no persistent navigation is rendered at this width. |
| Full, 900 px and wider | The header remains persistent and the bottom bar is withheld. The shared layout reserves this tier for the 220 px labelled sidebar, but the extension currently supplies no left-navigation slot, so no persistent navigation is rendered in a wide full-tab view. |

Tier selection follows container width rather than the outer browser viewport. This keeps an embedded or side-panel surface on the correct layout even when the surrounding browser window is much wider.

Background processes:

| Process | Entry point | Role |
|---|---|---|
| Service worker | `background.js` → `src/background/index.js` | Vault, SDK, signers, message routing |
| Content script | `src/content/contentScript.js` | Origin stamping; relay between page and service worker |
| Injected provider | `src/inject/xchainProvider.js` | `window.xchain` for dApps |

## Manifest

`packages/extension/manifest.json` is MV3 with a hardened permission set:

```json
{
    "manifest_version": 3,
    "name": "XChain Wallet",
    "version": "0.338.0",
    "version_name": "0.338.0",
    "permissions": ["storage", "sidePanel", "notifications", "alarms"],
    "host_permissions": [],
    "background": { "service_worker": "background.js", "type": "module" },
    "side_panel": { "default_path": "sidepanel.html" },
    "content_scripts": [{
        "matches": ["http://*/*", "https://*/*"],
        "js": ["content/contentScript.js"],
        "run_at": "document_start",
        "all_frames": false
    }],
    "web_accessible_resources": [{
        "resources": ["inject/xchainProvider.js"],
        "matches": ["http://*/*", "https://*/*"]
    }],
    "protocol_handlers": [{
        "protocol": "web+xchain",
        "name": "XChain Wallet",
        "uriTemplate": "popup.html?uri=%s"
    }]
}
```

Deliberate choices:

- **No `host_permissions`.** The wallet doesn't need to read or modify page state; only inject the provider script. `web_accessible_resources` carries the injection without granting host access.
- **Minimal permissions.** No `tabs`, no `activeTab`, no `webRequest`. `notifications` and `alarms` are included for in-app price alerts and timed actions; `sidePanel` enables the browser side-panel surface. No broad host access. Smaller permission set = smaller audit surface = less scary CWS listing.
- **`protocol_handlers` (`web+xchain`).** Declares a browser-level handler for `web+xchain:` URIs that opens the popup with the URI in `popup.html?uri=%s`. No shipped build acts on it: the extension ships only for Chromium browsers, which ignore the key (Chrome warns of an unrecognized key at load), so a `web+xchain:` link does not reach the extension, and the key is kept for a future Firefox port. The popup's `?uri=` boot path is live regardless and treats its input as untrusted.
- **Versioning split.** Chrome's `version` is integer-tuple-only and rejects semver prerelease tags like `1.0.0-rc.6`. The wallet derives a Chrome-valid tuple from the wallet semver via `packages/core/scripts/derive-extension-version.js`: stable `M.m.p` → `M.m.p`; prerelease `M.m.p-rc.N` → `0.M.m.N`. The leading `0` keeps prereleases strictly below stable tuples in Chrome's upgrade ordering. `version_name` carries the human-readable semver.

The 18-rule manifest audit (`packages/core/scripts/extension-manifest-audit.js`) runs in `pnpm test:smoke` as part of CI:

- MV3 set (`manifest_version` is 3)
- `version` is CWS-valid (1 to 4 dot-separated integers, each 0 to 65535)
- `version` equals `deriveExtensionVersion(root.version)`, including beta and respin ordering tuples
- `version_name` mirrors `root.version`
- `packages/extension/package.json` version matches root
- `description` ≤ 132 chars
- `homepage_url` set
- Every generated icon size is declared
- Icon source PNG exists and is large enough for every declared size
- Action toolbar icons match the extension icons
- Background is a module service worker
- CSP is MV3-safe (no executable-string tokens)
- Content scripts well-formed
- No broad host permissions without a recorded justification
- `permissions` equals the pinned allowlist in `packages/extension/docs/manifest-freeze.json`
- `host_permissions` equals the pinned allowlist
- The content script's `matches` equals the pinned allowlist
- Every `web_accessible_resources` entry's `matches` equals the manifest's own content-script `matches`

## Service worker

`src/background/index.js` boots a `MessageHost` (`src/background/MessageHost.js`) that owns:

- The Vault (encrypted, in `chrome.storage.local`)
- A `SDKRegistry` mapping `chainId → xchain-sdk` instance
- The active session master key (in `chrome.storage.session`)
- The `approvalBroker` for routing privileged ops to the approval window
- Per-origin permission state in `connectedSites`

Every privileged op enters the service worker as a typed message, routes through the broker → approval popup → user-confirmation, and exits as a typed result envelope.

## Content script

`src/content/contentScript.js` runs in the isolated content-script world at `document_start`. It:

1. Inserts the `<script>` tag pointing at `src/inject/xchainProvider.js`
2. Listens for `window.postMessage` events from the injected provider
3. Stamps `origin` (read from the host-page's `window.location.origin`) onto every message
4. Forwards the stamped message to the service worker via `chrome.runtime.sendMessage`
5. Forwards the service worker's response back to the page via `window.postMessage`

```mermaid
sequenceDiagram
    participant Page
    participant ContentScript as Content Script
    participant ServiceWorker as Service Worker

    Note over ContentScript: Step 1, insert script tag pointing at the injected provider
    ContentScript->>Page: inject xchainProvider.js

    Note over ContentScript: Step 2, listen for window.postMessage events from the injected provider
    Page->>ContentScript: window.postMessage

    Note over ContentScript: Step 3, stamp origin from window.location.origin onto the message
    ContentScript->>ContentScript: stamp origin

    Note over ContentScript: Step 4, forward the stamped message to the service worker
    ContentScript->>ServiceWorker: chrome.runtime.sendMessage

    Note over ContentScript: Step 5, forward the service worker's response back to the page
    ServiceWorker-->>ContentScript: response
    ContentScript-->>Page: window.postMessage
```

The page can never read or modify the stamped origin because it never sees the post-stamp message; only the service worker does.

## Injected provider

`src/inject/xchainProvider.js` runs in the page world. It exposes `window.xchain` and proxies calls back through the content-script relay. The provider is a thin shim; every method ends in a `postMessage` to the content script, and every callback resolves on a matching response.

The injected script is built deterministically: same source → same bytes. Reproducible-build verification (see [Reproducible Builds](reproducible-builds.md)) covers it as part of the pre-signing artifact.

## Approval window

`src/approval/main.jsx` renders one of several approval surfaces depending on the operation:

| Approval kind | When |
|---|---|
| `connect` | Origin requesting connect |
| `signMessage` | Origin requesting message signature |
| `signPsbt` | Origin requesting PSBT signature |
| `signAction` | Origin requesting XChain action signature (with optional broadcast) |
| `signIn` | Origin requesting Login with XChain |
| `internalSign` | Wallet itself initiating a sign (Send, Issue, etc.) |

Each approval surface is built from the same review pattern as the wallet's internal sign screens: form values + decoded summary + raw PSBT bytes, with an explicit user-confirm. See [Security & Threat Model; Sign-screen safety rails](security.md#sign-screen-safety-rails).

The approval window runs in the extension's origin (not the page's), so the page cannot inject script into it or read its state.

## Storage layout

| Namespace | Contents |
|---|---|
| `chrome.storage.local` | The encrypted Vault blob; salt + Argon2id parameters; settings; cosigner-side multisig session state; recovery records for Taproot uploads that are not finished |
| `chrome.storage.session` | The session master key (cleared on browser close) |

Both are subject to Chrome's ~10 MB per-extension quota. The wallet's typical state (a wallet with 100s of addresses, 1000s of contacts, and active multisig sessions) fits well inside the quota; vault size is monitored as part of the smoke suite.

## Privacy policy + CWS

The [privacy policy](privacy/privacy-policy.md) is the public-facing policy hosted alongside the CWS listing. It covers:

- What's stored on-device (encrypted vault, addresses, contacts, dApp grants, queued PSBTs)
- What leaves the device (user-configured RPC endpoints; optional vendor hardware-bridge calls)
- Permission justifications
- Camera-scanner `getUserMedia` runtime prompt
- Absence of analytics, advertising, crash-reporting SDKs
- Absence of Google API integration
- CWS-mandated single-purpose + limited-use disclosures

The Chrome Web Store listing is live.

## Test runbook

[The test-dApp runbook](release/extension/test-dapp-runbook.md) walks through a hands-on bridge round-trip:

1. Build the extension (`pnpm --filter @xchain-wallet/extension build`)
2. Load `packages/extension/dist/` as an unpacked extension
3. Run the test-dapp (`pnpm --filter @xchain-wallet/test-dapp dev`)
4. Click each bridge method in the test-dapp and verify the approval popup behavior

The runbook is the manual companion to the headless `bridge-e2e.smoke.js` suite, together they cover the bridge end to end.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later).
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
