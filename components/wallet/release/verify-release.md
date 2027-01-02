<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->
<!-- ported 2026-08-02 from xchain-wallet/docs/Verify_Release.md @ 34639117 (worktree dirty) -->

# Verify a release

This is the recipe for verifying that a release artifact you downloaded was produced from the source tree at a specific git tag, and was signed by the project maintainer's release key.

If you only want a one-line answer: clone the repo, run the reproduce script, compare hashes, then verify the GPG signature on the hash manifest. The detail below walks you through each step.

**Companion docs:** [Reproducible Builds](../reproducible-builds.md) (what we promise and how the bytes are made deterministic), [Security & Threat Model](../security.md) (the wallet's threat model and the disclosure channel).

**Looking for the key fingerprint?** It is not on either companion page, and not anywhere on this documentation site: see [Where the release key fingerprint is published](#where-the-release-key-fingerprint-is-published).

---

## What you're checking

Four independent claims combine into a real verification:

1. **Bit-for-bit reproducibility.** Rebuilding from a tagged commit produces the same pre-signing artifact bytes that the maintainer signed for that tag.
2. **Hash integrity.** The SHA-256 of the artifact you downloaded matches the hash the maintainer published for that tag.
3. **Signature authenticity.** The maintainer's release GPG key signed the hash manifest, and that key matches the fingerprint published through the [channel](#where-the-release-key-fingerprint-is-published) named below.
4. **Release identity.** The manifest says, inside the signed bytes, which release it describes. A genuine manifest from a different release passes claims 2 and 3 perfectly, so without this one you can be handed an older signed release and never know.

You need all four to claim verification. Skipping signatures trusts the download host. Skipping hashes trusts the build environment. Skipping the identity check trusts that nobody swapped one signed release for another. Skipping reproducibility trusts that the maintainer's machine wasn't compromised between source and signing.

**The short version.** `tools/release/verify.sh` does claims 2, 3 and 4 in one command, and is the same script the maintainer runs before publishing:

```bash
bash tools/release/verify.sh --input <download-dir> --tag vX.Y.Z --key <FINGERPRINT>
```

`--key` is the second half of claim 3, and it is worth knowing why it is spelled out rather than assumed. Until 2026-08-06 this script ran a bare `gpg --verify`, which asks whether **somebody in your keyring** signed the manifest and never **which key did**. If K1 is the only key you imported, those two questions have the same answer and you were never exposed. If you also hold the tag-signing key or the platform key from the table below, they do not, and the script said `GPG signature is good` either way. It now prints `signer ok - <fingerprint>` and refuses a good signature from any other key, naming both fingerprints so you can see which one you actually have.

Run from a checkout of `xchain-wallet` you may omit `--key`: the script falls back to the fingerprint recorded in `tools/release/pins/release-key-pin.json`, which only an observed signing run writes. That fallback is a convenience for the maintainer, not a trust root for you. **Take the fingerprint from the [published channel](#where-the-release-key-fingerprint-is-published) and pass it**, which is the same discipline as the fingerprint check in step 1: a value that travels with the thing it is supposed to authenticate is not an independent check.

The manual walk-through below exists so you can check each claim yourself without trusting our script either.

---

## Prerequisites

- `git`
- `gpg` (a working GnuPG install; `gpg --version` should show 2.x)
- `sha256sum` (Linux) / `shasum -a 256` (macOS)
- For desktop reproducibility: `docker` (the reproduce container pins toolchain versions so you don't need to install Node / pnpm locally)

Anything beyond that depends on the target you're verifying.

---

## Where the release key fingerprint is published

The fingerprint is published at [`https://xchain.io/security`](https://xchain.io/security), and **that is currently the only place you can read it**. It is not on this documentation site either, deliberately: a third copy is a third thing the key ceremony has to keep in step, and a stale copy of a trust root is worse than no copy.

The design calls for a second, independent channel on a different host with a different deployment path, so that whoever could quietly rewrite one could not quietly rewrite both. **That second channel is not published yet.** We would rather tell you there is one than send you to a copy you cannot reach. When it exists, this page will name it, and the rule for a disagreement will be the obvious one: trust neither, install nothing, and ask in public which is current.

**Which key this is.** Three GPG keys exist in this project's orbit, and they are not interchangeable:

| Key | Signs | Where its fingerprint lives |
|---|---|---|
| Wallet release key | `RELEASE_HASHES.txt`, the manifest this page verifies | the published channel above |
| Tag-signing key | the git tag each wallet release is cut from | `tools/release/tag-signing-fingerprint.txt` in `xchain-wallet`; checked by our release pipeline, not by you |
| `releases@xchain.io` platform key | XChain Platform artifacts (source and bootstrap archives, packaged binaries), **not** wallet releases | [Release Signing](../../../operations/release-signing.md) |

If a document says "the release key" without saying which one, take the fingerprint as the answer rather than the name.

**Seven signed XChain Wallet releases have been published.** `v1.0.4` is the current one and covers the whole release: the Windows installers and the macOS and Linux builds under `https://downloads.xchain.io/wallet/desktop/`, the Android `.apk` under `android/`, the extension archive under `extension/` and the web bundle under `web/`. Its manifest carries no `coverage` line. Four earlier releases cover the whole release too, with no `coverage` line: `v1.0.3`, published 2026-12-30 (`v1.0.2` was released only as the web wallet, and its changes are part of `v1.0.3`), `v1.0.1`, published 2026-12-29 (`v1.0.0` was tagged but never published, and its changes are part of `v1.0.1`), `v0.343.1`, published 2026-11-19 (`v0.343.0` was signed but never published, and `v0.343.1` is its hotfix), and `v0.341.2`, published 2026-10-07. The two before those each cover part of the platform: `v0.336.0`, published 2026-08-06, covers Android, and `v0.338.0`, published 2026-08-11, covers macOS and Linux. Each of those says in its own signed header that its coverage is partial and names the lanes it covers, so read the note the verify step prints about partial manifests: an artifact missing from one is not evidence the release omitted it.

Each release's manifest is at `https://downloads.xchain.io/wallet/RELEASE_HASHES/<tag>.txt` with its signature beside it. That folder is listable on purpose, so it is also where to check which releases exist: a version tagged in the wallet repository is not a published release until its manifest appears there.

**No iOS artifact has been published**, so a file offered to you as one is not a release of ours. Read that as the current state rather than as a permanent one; the manifests are the standing answer, because a genuine artifact is named in a K1-signed manifest and nothing else is.

---

## Step 1: import the maintainer's release key

Take the fingerprint from the [published channel above](#where-the-release-key-fingerprint-is-published). Then get the key itself. **Where you get the key from matters far less than the fingerprint check that follows it**, which is the whole reason the fingerprint is published separately from the key: a key that fails that check is discarded no matter how official its source looked, and a key that passes it is the right key no matter how ordinary its source was.

The key is served next to the fingerprint, so this works today:

```bash
curl -fsSL -o release-signing-key.asc https://xchain.io/security/release-signing-key.asc
gpg --import release-signing-key.asc
gpg --fingerprint <FINGERPRINT>
```

The key is not on a public keyserver yet. When it is, `gpg --keyserver keys.openpgp.org --recv-keys <FINGERPRINT>` will fetch the same key, and the fingerprint check below is unchanged either way.

Cross-check the fingerprint output against the published one. They must match exactly. If they do not, stop and ask in a public channel before proceeding: a mismatching fingerprint is the canonical sign that your view of either the key's source or the published fingerprint is compromised.

If you already have the key from a prior verification, you do not need to re-import.

---

## Step 2: download the artifact and its signature

Every release tag publishes:

- The artifact (`.dmg`, `.exe`, `.AppImage`, `.deb`, `.zip` for extension stores).
- `RELEASE_HASHES.txt`, the SHA-256 manifest of every artifact in the release.
- `RELEASE_HASHES.txt.asc`, the GPG signature on the manifest.

Releases are served from `downloads.xchain.io`, not from GitHub release assets. The manifest lives under its versioned name, which is the form to prefer: the filename then states which release it describes, and `verify.sh` can check that claim against the manifest's own header with no `--tag` needed.

```bash
TAG=vX.Y.Z
BASE="https://downloads.xchain.io/wallet"
curl -fsSL -o RELEASE_HASHES.txt     "${BASE}/RELEASE_HASHES/${TAG}.txt"
curl -fsSL -o RELEASE_HASHES.txt.asc "${BASE}/RELEASE_HASHES/${TAG}.txt.asc"
curl -fsSLO --path-as-is "${BASE}/desktop/<artifact-filename>"
```

Use the artifact filename appropriate for your platform. Desktop installers are under `desktop/`, the Android `.apk` under `android/`, the web tarball under `web/`, and the extension zip under `extension/`.

Desktop artifact names carry the version and the architecture, and nothing needs escaping in them:

```bash
curl -fsSLO "${BASE}/desktop/xchain-wallet-1.0.4-arm64.dmg"
```

Take the exact filename from the manifest rather than from an example on this page. The manifest is generated from the release, so it cannot drift from what was actually published, and an example can.

If you took a manifest named plainly `RELEASE_HASHES.txt` from somewhere else, pass `--tag vX.Y.Z` to `verify.sh` so the same check can still run: it refuses to call a manifest verified when nothing says which release it belongs to.

---

## Step 3: verify the signature on the hash manifest

```bash
gpg --verify RELEASE_HASHES.txt.asc RELEASE_HASHES.txt
```

You want to see "Good signature from ..." and a key fingerprint that matches the one at the [publication channel](#where-the-release-key-fingerprint-is-published). A "WARNING: This key is not certified with a trusted signature" line is normal unless you've explicitly trust-signed the key locally; read the fingerprint regardless.

If verification fails: stop. Do not run the artifact. Report it through the disclosure channel on the [Security & Threat Model](../security.md) page: either the manifest or the signature (or both) was tampered with.

---

## Step 4: verify the artifact hash

```bash
# Linux / Windows (Git Bash, WSL)
sha256sum -c <(grep "<artifact-filename>" RELEASE_HASHES.txt)

# macOS
shasum -a 256 -c <(grep "<artifact-filename>" RELEASE_HASHES.txt)
```

You want to see `<artifact-filename>: OK`. A `FAILED` line means the file you downloaded does not match the hash the maintainer published: likely a corrupt download (rare) or a tampered mirror (rare but serious).

The manifest begins with `#` header lines. `shasum -c` ignores them; GNU `sha256sum -c` reports "N lines are improperly formatted" and carries on, which is noise, not a problem. Strip them if you would rather not read it:

```bash
grep -v '^#' RELEASE_HASHES.txt | grep "<artifact-filename>" | sha256sum -c -
```

One caveat worth knowing if you are checking the whole manifest at once: macOS ships a `/sbin/sha256sum` that prints that warning and then **exits 0 even when every line was malformed and nothing was checked**. Read the `: OK` lines, not just the exit code (`verify.sh` rejects malformed lines itself rather than trusting either tool).

---

## Step 4b: check which release the manifest describes

```bash
grep '^#' RELEASE_HASHES.txt
```

```
# XChain Wallet release manifest
# manifest-version: 2
# tag: vX.Y.Z
# tag-commit: 9f3c...
# built: 2026-07-31T18:02:11Z
# dev-mock-gate: enforced
# artifacts: 8
# profile default: ./xchain-wallet-web-vX.Y.Z.tar.gz
# profile store: ./xchain-wallet-vX.Y.Z.apk
```

These lines are inside the signed bytes, so a good signature vouches for them too. Five things to read:

- **`tag`** must be the release you meant to download. A manifest lifted from another release hashes and verifies perfectly; this line is the only thing that catches it.
- **`tag-commit`** is the commit the tag resolved to at signing time. Use it for the reproduce step below.
- **`dev-mock-gate`** must say `enforced`. Anything else means the release was signed without the check that keeps the development stub SDK, which shows fabricated addresses and cannot really sign, out of a shipped bundle. Treat that as a reason to ask before installing.
- **`coverage` and `lanes`**, when present, say the manifest covers only part of a release. Most manifests carry neither line, and that means the manifest describes the whole release. A manifest that reads `coverage: partial` with, say, `lanes: android` was signed for that one download channel on its own, which is what happens when one channel is ready to publish before the others are built. It is a normal, fully signed record: everything above still applies to the artifacts it lists. What it does not tell you is anything about the rest of that version, so an artifact missing from it is not evidence that the release omitted that artifact. Fetch the manifest for the channel you downloaded from.
- **`profile`** says which feature set each artifact was built with. `default` is the full app: web, desktop and the extension. `store` is the mobile build, which compiles out the surfaces the app stores' review rules keep us from shipping there, so an Android or iOS build genuinely contains less code than the desktop one of the same version. Every artifact appears on exactly one of these lines; the Android APK you download directly is `store` too, because it is built from the same bundle that goes to the store.

At this point the artifact has been authenticated. You can install or run it.

---

## What the signature proves, per surface

Byte-exact verification is only possible for artifacts served from our own download host. Every store surface below re-packages or re-signs what we submit, so for those the manifest proves what was submitted, not what was delivered to you. This is a property of the stores, not something we can close:

| Where you got it | What the manifest proves |
|---|---|
| downloads.xchain.io (web tarball, desktop installers) | Everything above: the bytes you have are the bytes we signed. |
| Chrome Web Store | The store repacks our zip into a store-signed CRX. You cannot hash the CRX against our manifest; comparison is content-level at best. The store's own signature is what protects delivery. |
| Google Play | Play re-signs and derives per-device APKs from the AAB we upload. Nothing you receive hashes to our manifest. |
| App Store | Apple re-encrypts and thins the ipa. App Store users cannot hash what they were served. |
| Microsoft Store | Microsoft re-signs the MSIX package when it is ingested, so the installed package does not hash to what we submitted. The Store's own signature is what protects delivery. |

If byte-exact verification matters to you, take the artifact from downloads.xchain.io rather than from a store.

### Updates are checked the same way, without you

Everything above describes verifying by hand. The desktop app does the equivalent automatically before it installs an update: it fetches the signed manifest for the version being offered, verifies the signature against a copy of the release key compiled into the app itself, and refuses to install an artifact whose hash the manifest does not cover. The check runs between the download and the install, and it is the only install path there is; there is no second, unverified route for a bug or a later change to wire up.

Two consequences worth understanding:

- On Linux this is the only authenticity check **for the artifacts we host**. The `.AppImage` and `.deb` carry no operating-system signature, and the SHA-512 in the update-info file is served by the same host as the binary, so it is a checksum from the same party, not a signature. The pinned key is what makes a compromise of the download host survivable. A Snap Store install is the exception and works the other way round: the Store signs what it serves, `snapd` installs only what the Store has signed and handles updates itself, so the wallet's own update path is switched off there and none of the manual recipe on this page applies to it.
- Because the key is compiled in, rotating it means shipping a wallet update. That is what pinning costs and what it buys.

---

## Step 5 (optional but recommended): reproduce the build

A passing signature plus matching hashes prove that the maintainer released what they signed. Reproducing the build proves that what they signed is what the source produces, closing the loop against a maintainer-machine compromise.

### Desktop (Linux)

```bash
git clone https://github.com/XChain-Platform/xchain-wallet.git
cd xchain-wallet
git checkout ${TAG}
bash packages/desktop/scripts/reproduce.sh ${TAG}

# Compare OUR published hashes with YOUR rebuilt ones. Only the Linux
# artifacts are reproducible as shipped (they carry no code signature),
# so both sides are filtered to them. Both manifests are plain
# `sha256sum` output over the same filenames, so this is a line diff.
diff <(grep -v '^#' RELEASE_HASHES.txt | grep -E '\.(AppImage|deb)$' | sort) \
     <(grep -v '^#' reproduce-out/RELEASE_HASHES.txt | sort)
```

A zero-byte diff means the artifacts we published are what this source produces. Any mismatch is diagnostic: `reproduce-out/` also holds `UNPACKED_HASHES.txt`, which hashes the bundle file by file and is how you find which one moved. See the [Reproducible Builds](../reproducible-builds.md) page and the [Linux desktop page](desktop/linux.md) for the possible causes (toolchain drift, timestamp leakage, supply-chain tampering).

### Desktop (macOS / Windows)

Cross-platform reproduction is not yet wired. Until that lands, the per-platform `RELEASE_HASHES.txt` entry plus the GPG signature on the manifest is the available integrity guarantee for those targets.

### Extension and web

Both bundles have reproduce scripts: run `packages/extension/scripts/reproduce.sh <tag> <out-dir>` or `packages/web/scripts/reproduce.sh <tag> <out-dir>`, with the matching `pnpm --filter ... reproduce` command as an alternative. Each script checks out the tag in an isolated worktree, builds it in the digest-pinned container, and prints a SHA-256 manifest. See the Extension and Web verification protocols in [Reproducible Builds](../reproducible-builds.md) for prerequisites and comparison steps.

The hosted web tarball, and from `v0.341.2` on the extension archive, are named in their release's signed manifest, so a copy taken from downloads.xchain.io is checked exactly like a desktop installer in steps 3 and 4. An independent rebuild is compared at content level with an unpacked bundle, as the protocols in [Reproducible Builds](../reproducible-builds.md) describe, and a store-repacked extension will not hash-match our manifest. Delivery from a store is protected by that store's signature, and the hosted web wallet by its SRI attributes.

---

## What "verified" means and does not mean

A verified release means: the bytes you installed correspond to the source tree at a specific git tag, signed by the maintainer's release key. It does NOT mean:

- **The source code itself is bug-free.** Read it, audit it, or rely on independent reviews.
- **The maintainer's release key has not been compromised.** A rotation changes the fingerprint, so watch for it in the [publication channel](#where-the-release-key-fingerprint-is-published) itself, which is where a rotation lands, rather than only on the release page.
- **Upstream dependencies are safe.** The reproducible-build pipeline pins versions but does not audit them. The Electron framework (desktop) and Chromium (web) trust chains live upstream.
- **Every locale, chain, or signer behaves correctly.** That is what testing and the [QA checklist](qa-checklist.md) cover.

Verification protects against tampering between source and download. It is one defensive layer among many.

---

## Reporting a verification failure

A signature failure or hash mismatch is a security event. Please report it through the disclosure channel on the [Security & Threat Model](../security.md) page, ideally via private vulnerability reporting, with the failing artifact URL, the SHA-256 you computed, and the GPG output. Do not post it in a public forum first.
