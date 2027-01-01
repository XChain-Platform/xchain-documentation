<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->
<!-- ported 2026-08-02 from xchain-wallet/packages/extension/docs/SUBMISSION-RUNBOOK.md @ 34639117 (worktree dirty) -->
<!-- ported 2026-08-02 from xchain-wallet/packages/extension/docs/STORE_LISTING_PACK.md @ 34639117 (worktree dirty) -->
<!-- 2026-08-03: the full operational ceremony was folded back in from those two -->
<!-- sources, by operator ruling: ceremonies are documentation, and documentation -->
<!-- has one home. The checkable steps, the commands and the published identity -->
<!-- values live here, not in the code repository. -->

# Chrome Web Store submission (browser extension)

This page is the operational ceremony for submitting the XChain Wallet browser extension to the Chrome Web Store: the ordered sequence for a first submission, from account registration through the unlisted-to-public flip, plus the listing collateral that goes into the console's forms.

**Audience:** the release operator, sitting at the Chrome Web Store developer console, doing this for the first time. Read the whole page before opening the console. Several steps below are irreversible or ordering-sensitive, and doing them out of order is not recoverable by redoing them in the right order afterwards.

**Scope:** the first submission of the main `io.xchain.wallet.extension` item. A later beta or soak lane, and any upload automation, are separate ceremonies and are not covered here.

## Submission runbook

### Ground rules

These apply to every phase below.

- **Two-factor authentication is hardware security keys or passkeys only. Never SMS, never a time-based code as a fallback.** Phished publisher accounts pushing malicious updates is the dominant real-world extension-compromise pattern (the December 2024 Cyberhaven wave was OAuth phishing of a publisher account, not a code vulnerability). Set this up before anything else in Phase 1.
- **The publisher identity grants OAuth to no third-party tool, ever.** Not a CI service, not a browser extension, not a "connect your Google account" integration, no matter how convenient. This is the same compromise class as the bullet above: an OAuth grant is a standing credential that does not show up in a password check.
- **This page never contains a real secret, credential, or recovery code.** It says where each one lives and how it is handled, never its value. If you find yourself about to paste a password, recovery code, or API key into this document (or into any document), stop; that is not what it is for.
- **Credential custody:** the developer account is a row in the release credential inventory. Per that inventory's account-hygiene rule it uses hardware-key two-factor authentication with no SMS fallback, is organization-owned rather than a personal account, and its recovery codes go into the recovery-credential store alongside the other release credentials, never into a repository, never into a chat, never into a screenshot.
- **One operator, claimed before touching the console.** The pending draft in the console is a singleton, and two people editing it clobbers silently. Before you open the console, claim this release as the named operator in the project's own release tracking.
- **Nothing in this ceremony changes version-control state.** No commit, no push, no tag. Where a step names a `git` command it is read-only.

### Phase 0: Preconditions

Confirm all of these before Phase 1.

⬜ You have read this page in full, including the listing collateral below, not just the phase you are about to run.  
⬜ The security audits, hardening work and release tooling this ceremony depends on are built and verified. Check that against the project's own release tracking, not from memory.  
⬜ You have claimed this submission as the named release operator.  
⬜ You have console access to `xchain.io` DNS or Google Search Console (or you know who does), because Phase 2's domain verification needs it. Confirm it now rather than discovering the gap mid-ceremony.  

### Phase 1: Account registration and hygiene

⬜ **Register the developer account** at **https://chrome.google.com/webstore/devconsole** (URL confirmed against Google's own documentation on 2026-08-01), signed in as the organization's existing Google publisher identity, the same account that publishes the Android listing (operator decision 2026-08-01: reuse it rather than mint a second one). That account is already identity-verified with Google under `Dankest, LLC` with a D-U-N-S number, so the trader details this listing publishes will match what the Android listing already shows, and reviewers cross-check exactly that. Check the avatar before you click anything: a browser profile signed into a different account is the easy way to register the wrong identity, and the extension ID that follows is permanent. There is a one-time registration fee (historically $5; Google's current documentation does not state the amount, so read what the console asks for before paying).  
⬜ **If the console asks for a publisher display name during signup, use `Dankest, LLC`** to match the Android listing. That field is editable later, unlike the trader details, so it is not a permanent commitment; it just avoids two stores disagreeing in the meantime.  
⬜ **The blast-radius trade this decision accepts:** one phished account now reaches both stores. That is what the group-publisher conversion in Phase 2a exists to unwind, so do not skip it before first public release.  
⬜ **Set up two-factor authentication with a hardware security key or a passkey.** Do this at registration time, before anything else touches the account. Never enable SMS or a time-based code as a "backup" option; if the console offers one, decline it.  
⬜ **Grant no OAuth access to any third-party tool from this identity.** This includes automation you may be tempted to wire up early "to save time later". Upload automation exists, and it does not change this step: its credential is a FIRST-PARTY OAuth client owned by this same organization, scoped to this one store item, created deliberately and after the first submission. What this step forbids is a blanket grant to the publisher account itself, and a third-party tool holding one. The two are easy to confuse at the console, where the same consent screen serves both.  
⬜ **Record the recovery codes into the recovery-credential store**, in the same sitting you generate them. A generated credential with nowhere durable to live is a future outage, not a future convenience.  
⬜ **Set the account's contact email to a forwarding address that lands in a monitored shared inbox.** Do not point it at a personal inbox.  

#### Prove the inbox is actually live

Compliance clocks on this account run as short as 7 days (rejection responses, policy warnings, takedown notices). An unread inbox is how a listing dies quietly rather than loudly, so prove receipt before you submit anything, not after the first rejection arrives.

⬜ From an **external** account (not anything that already forwards into the same inbox), send a test email to the console's registered contact address.  

**Done 2026-08-01, at the SMTP layer, for both addresses.** Sent from outside Google Workspace, and Google accepted both `info@dankest.llc` and `privacy@dankest.llc`, each `status=sent (250 2.0.0 OK ... gsmtp)` via `aspmx.l.google.com`. That proves the aliases exist and the path works, since a nonexistent address is refused at RCPT. **It does not prove inbox placement:** a test send proves acceptance, not placement, so it can still be filed as spam. **Re-measured 2026-08-07: both domains now publish SPF** (`v=spf1 include:_spf.google.com ~all` on `dankest.llc`, and the same include plus one host on `xchain.io`), where this step used to record that neither did. Confirm visually, spam folder included, and treat a send from an unrelated consumer mail provider as the stronger test, because our own infrastructure carries its own reputation.

⬜ Confirm it arrives in the monitored shared inbox, and confirm someone is actually watching that inbox on a cadence shorter than 7 days.  
⬜ **Correction, measured 2026-08-01:** this runbook previously said inbound mail to `@xchain.io` depends on the outbound mail-relay work, and that was wrong. That work is the OUTBOUND relay (so cron and alert mail can leave the host); inbound is unrelated. `dig MX` shows BOTH `dankest.llc` and `xchain.io` pointing at Google Workspace (`aspmx.l.google.com` and its siblings), so either domain can receive. What MX records do not prove is that a given address resolves to a mailbox or an alias, so confirm the specific address in the mail admin console (or mail it) before you put it in the store console. Note also that both domains publish SPF as of 2026-08-07 (`dig +short TXT <domain>`), which closes the deliverability gap this step used to warn about for anything you send FROM them; it was never a receiving problem either way. Test whatever mailbox you are actually using today.  

### Phase 2: Account-shape changes before first submission

**Why this is a separate, ordered block:** group-publisher conversion, domain verification, and the trader declaration all happen **before** first submission, so an account-shape change never races a pending review. Doing any one of them after a submission is pending risks the review clock resetting or the listing entering an inconsistent state mid-review. Do all three now, while there is nothing in flight to race.

#### 2a. Group publisher conversion

⬜ Convert the item to a group publisher, with the group holding at least two organization identities, each with independent recovery.  

Read this before clicking anything:

- **This conversion is irreversible.** There is no console flow to convert back to a solo publisher.
- **It moves the publish credential into the Google Group itself.** Once converted, whoever administers that group, including the workspace admin sitting above it, can add a publisher to the item. You are trading "one lost login kills the extension" for "the group's admin surface is now part of the trust boundary". That is the intended trade, since it removes a single point of failure, but go in knowing what you are accepting rather than discovering it later.
- **Both group-member identities go into the credential inventory** in the same step as the conversion. A group conversion with only one member recorded has recreated the single point of failure it exists to remove.

#### 2b. Domain verification

⬜ Complete domain verification against `xchain.io` so the listing carries the verified-publisher badge before first submission.  

This is the access you confirmed in Phase 0. If you do not have it now, stop and get it before proceeding. Do not submit unverified and plan to verify later: that is exactly the "account-shape change racing a pending review" pattern this phase exists to avoid.

#### 2c. Trader declaration

The trader declaration publishes name, postal address, email **and** phone number, permanently, on the public listing. This is not reversible in the sense that matters: even if you later edit the fields, the original values were public and indexed the moment they went live. Type these exactly, transcribed from here rather than from memory. They are the same values every other store listing publishes; see [Trader identity](../../privacy/trader-identity.md) for the declaration of record.

```
Dankest, LLC
30 N Gould St Ste N
Sheridan, WY 82801
United States
info@dankest.llc
+1 949-510-5364
```

| Field | Value |
|---|---|
| Entity | `Dankest, LLC` |
| Postal address | `30 N Gould St Ste N, Sheridan, WY 82801, United States` (a registered agent's, so it exists to be public) |
| Email | `info@dankest.llc` (identical to what the Android listing publishes, and proven to receive) |
| Phone | `+1 949-510-5364` |

**Do not silently substitute a different phone number at the console.** If the published number is ever swapped for a forwarding line (a VOIP number that rings the same handset satisfies the EU Digital Services Act requirement identically, since the rule is a working means of contact, not a carrier line), that change lands on all three store listings in the same pass. One legal entity showing two different public trader contacts is exactly the inconsistency this ceremony keeps warning about, and it would be one we created ourselves.

⬜ Trader declaration submitted, matching the reconciled identity above: entity, address, email and phone.  

### Phase 3: The privacy-policy URL must be live before you open the store form

On 2026-08-01 the hosted policy URL returned **404**: the page was built, correct and deployed, but only at a staging hostname, because the apex still served an old placeholder document root. The operator flipped the apex the same day and the URL now serves the current policy, confirmed through the edge in a browser and against the origin directly. Re-confirm it yourself before you submit anyway, with the two checks below. This is exactly the kind of thing that is true on the day it is written down and false on the day someone needs it.

**Where the canonical URL comes from, and it is not a document.** The check below prints it as the first line of its output (`url: ...`), trailing slash included. Take it from there and paste that, rather than retyping it or copying it out of a page: the value the check verified and the value you paste are then the same string, which is the only way to be sure the address you gave the store is the address that was tested. The tool holds it as a single exported constant and a smoke pins that constant, so there is exactly one copy of it anywhere.

**This instruction used to say to take the URL from the privacy policy page, and that page has never carried it** (measured 2026-08-03: the policy names three documentation links and an issue tracker, and never its own hosted address). An operator following the old wording had nowhere to take the value from, and would have retyped from memory the one field on the whole form that the store validates.

⬜ Confirm the hosted policy URL resolves and serves the current policy:  

```bash
node tools/release/verify-privacy-url.mjs
```

Exit 0 means live, direct, carrying the current policy word for word, and with the policy's contact address readable without JavaScript. The other exit codes are deliberately disjoint: **1** the URL does not resolve, redirects, or serves a stale policy (submission is blocked, and the fix is a deploy); **2** config error, nothing was checked; **3** could not tell, which is never an all-clear; **4** live and current, but a contact address is JavaScript-gated at the edge, which is **submittable** (see below).

**Exit 4 does not block you.** It means the URL resolves and serves the current policy, which is all the store's form validates, but the CDN's email-address obfuscation is rewriting the policy's `mailto:` links, so a reviewer or regulator reading the document without JavaScript sees `[email protected]` where the GDPR and DSA contact belongs. Submit, and fix the edge setting after: either turn email-address obfuscation off for the policy path, or publish the address as plain text as well, which the obfuscator does not rewrite. The script prints both ways out when it fires.

**This step used to tell you to EXPECT exit 3 and not read it as failure, and that instruction is withdrawn.** It was true when the CDN answered non-browser clients with 403 on every path of this domain; the bot-fight setting was turned off, and as measured on 2026-08-02 a plain `curl` and this script's own fetch both get 200 and the live run exits 0. **Treat exit 3 as what it says it is: could not tell.** The withdrawn instruction was worse than merely stale, which is why it is called out rather than quietly deleted: it pre-armed you to shrug at an inconclusive verdict at the exact moment a real 404 would be producing one, and a 404 that survived every green check is precisely what happened on 2026-08-01.

Do both of the checks below anyway, because they prove different things:

1. **Load the URL in a real browser.** That is the only check that exercises the same path the store's validator will: DNS, the edge, the cache, the redirect behaviour.
2. **Check the bytes against the repository**, by fetching the origin directly and feeding the result back in:

```bash
# POLICY_URL is the canonical policy address, taken from the policy page
# itself, trailing slash included, never retyped from memory.
curl -sS -o /tmp/policy.html --resolve xchain.io:443:<origin-ip> "$POLICY_URL"
node tools/release/verify-privacy-url.mjs --html /tmp/policy.html
```

That second one bypasses the edge on purpose, so it proves the deployed page is the current policy and says nothing about reachability, about a stale edge cache, or about the contact-address obfuscation above. The script declines to give a contact verdict on `--html` bytes for that reason, rather than answering confidently from evidence that cannot see the edge. Neither check subsumes the other.

**Why the trailing slash matters:** the hosted page is generated from [the wallet's privacy policy](../../privacy/privacy-policy.md) by the website build, and the site's canonical URL carries a trailing slash. Paste the canonical form with the slash, not the slashless one, to avoid a redirect hop under review. The script treats a redirect as a failure for the same reason, and names the destination so you can paste that instead.

**Content drift is covered from both ends, and you should confirm both.** The hosted page and this documentation set are two copies of one source; a drift between them is the exact mismatch-rejection pattern that has already been found once. In the website repository, run its build and confirm its privacy-policy sync test passes, which proves the CHECKED-IN page matches. The script above proves the DEPLOYED page matches, which is a different claim: a repository can be correct and the deploy stale.

⬜ Hosted policy confirmed live and in sync with [the wallet's privacy policy](../../privacy/privacy-policy.md) at the version you are about to submit.  

### Phase 4: Build artifact provenance (the zip you upload)

**The uploaded artifact is exclusively the CI-emitted `xchain-wallet-extension-vX.Y.Z.zip`. Never a locally built zip.** The wallet's shared working tree has a documented incident class of a build carrying a neighbour's uncommitted edits; the post-publish verification would only catch that days later, after review, with the bad build already live. Do not build the extension on your own machine and zip the result for upload; that build is not the one this ceremony verifies.

#### 4a. Get the CI artifact

The `.github/workflows/release.yml` tag workflow builds the extension zip and leaves it as a run artifact named `unsigned-web-extension`. It does not publish or sign anything itself. The release maintainer already downloaded it from the run matching the tag commit and staged it into `release-artifacts/vX.Y.Z/` as part of the normal release procedure. Confirm that staging happened for the tag you are about to submit:

```bash
ls release-artifacts/vX.Y.Z/xchain-wallet-extension-vX.Y.Z.zip
ls release-artifacts/vX.Y.Z/RELEASE_HASHES.txt
head -4 release-artifacts/vX.Y.Z/RELEASE_HASHES.txt
```

If either file is missing, stop; go back to the release procedure, not around it. Submitting a zip you built or found without a signed manifest behind it defeats the entire provenance chain this phase exists to enforce.

**Read the header, do not just confirm the filename exists.** The two `ls` lines above pass on a manifest that cannot possibly satisfy the next step, and that is not hypothetical: a locally recomputed manifest is named `RELEASE_HASHES.txt` exactly like a release one. The header tells them apart:

⬜ The header says `# tag: vX.Y.Z`, naming the tag you are submitting. **If it says `# tag: (none)`, this is a local recompute, not a release manifest, and it cannot be uploaded.** A recompute proves a zip matches itself; it says nothing about which release the zip is. Verifying with `--tag` will refuse it (`manifest describes '(none)' but you expected ...`), and verifying without `--tag` will also refuse it (`cannot tell which release this manifest is for`). Both refusals are correct. Neither is a tool fault, and neither means you may proceed.  
⬜ The header says `# dev-mock-gate:` something other than `not-run`.  

**That word is only as good as the gate that wrote it, and a signing run reads TWO trees rather than one.** `sign.sh` comes from the checkout you invoke; the tree it verifies the tag against is the `--repo` argument, a pristine clone at the release tag, and the dev-mock gate script it runs comes from THERE. Those are routinely different trees, deliberately: `--repo` is what lets a current `sign.sh` sign an older tag's artifacts, and it is how the only signed manifest this project has published was made. So a fix to `sign.sh` reaches a release already tagged, and a fix to the gate script does not.

Until 2026-08-06 that gate ran against the repository's own `dist/` directories, which a pristine clone does not have, so it read nothing, exited 0, and `enforced` was written into the signed manifest on the strength of an empty scan. **A tag cut before the fix still carries that gate**, and pointing a current `sign.sh` at it reproduces the empty scan exactly.

Since 2026-08-07 `sign.sh` refuses that rather than leaving it to be noticed: the gate now has to report how many staged bundles it opened, and a run whose gate cannot say gets no signature and no `enforced`. **So this is a diagnosis step, not a guard**: if a signing run stops with `the dev-mock gate exited 0 without saying it read anything`, ask the tag which gate it carries.

```bash
git show vX.Y.Z:tools/build-reproduce/check-no-dev-mock.sh | grep -c -- '--artifacts'
```

⬜ Either you have a signed manifest (in which case `sign.sh` already made this check for you), or the tag's gate takes `--artifacts` (count 1 or more) so a fresh signing run can produce one. **If it is 0, the tag predates the fix and no `enforced` from it is evidence of anything.** Two honest ways out, both release-procedure work upstream of this page, and neither of them is proceeding anyway: cut the release from a tag that carries the fix, or run the gate against the staged artifact set by hand and record what it read in the release record, signing with `SIGN_SKIP_DEV_MOCK_CHECK=1` so the header says `SKIPPED` rather than claiming a gate that did not run.  

If you have a recompute rather than a release manifest, the artifact you need has not been produced yet. That is a release-engineering blocker upstream of this ceremony, not something to work around here: the store assigns a permanent extension ID to whatever you upload first.

#### 4a-bis. If the release cannot be signed as a whole set

**This submission does not need every other lane's artifacts to be signable.** It used to: `sign.sh` signs a release as a set, and for most of 2026-08 that meant the Chrome submission was blocked by two Windows installers that could not be Authenticode-signed for want of a vendor account. Nothing about that had anything to do with the extension, and the extension zip's own signature requirement is `none` (Chrome signs the store item itself, with a key the store holds and we never see).

So a partial manifest is available, and it is the ordinary path when the desktop lanes are not signable:

```bash
# from the pristine clone checked out at the tag
bash tools/release/sign.sh --tag vX.Y.Z --lane extension \
  --input release-artifacts/vX.Y.Z/

# or, to sign an older tag with a current sign.sh, from your own checkout
bash tools/release/sign.sh --tag vX.Y.Z --lane extension \
  --repo /path/to/pristine-clone-at-vX.Y.Z \
  --input release-artifacts/vX.Y.Z/
```

**Stage the lane's own artifacts, not the whole release.** `--lane` narrows the artifact list to the lane's row, so every other staged file becomes `UNDECLARED` and the artifact-set gate refuses the run. Driven 2026-08-07 against the full `v0.336.0` staging directory: 13 problems, all of them artifacts belonging to other lanes.

⬜ The manifest header says `coverage: partial` and `lanes: extension`. **That is the point of it, not a caveat to explain away**: it attests the zip the store is getting and states in writing that it says nothing about any other lane of this release. `verify.sh` prints the same notice when it reads one, so nobody downstream mistakes an absent desktop artifact for a tampered release.  
⬜ **The tag you are signing declares this lane.** The `--lane` flag itself is `sign.sh`'s, so it comes from the checkout you invoke and a tag cut before the mode existed is no obstacle to it: point a current checkout's `sign.sh` at the tag with `--repo`, exactly as 4a describes. What `sign.sh` reads out of the tag is the lane TABLE, and a lane it does not find there is one it refuses to scope a manifest to:

```bash
git show vX.Y.Z:tools/release/shipped-lanes.txt | grep -c '^extension'
```

If that count is 0, the tag predates the lane row and `--lane extension` refuses (`'extension' is not a lane declared in ...`). The ways forward are a newer tag or the whole-set signature; neither is something to work around here. **Do not read the older form of this step**, which asked `git show vX.Y.Z:tools/release/sign.sh | grep -c -- '--lane'`: that asks the tag about the one file that does not come from the tag, it answers 0 for every tag cut to date, and it would have blocked the Android partial manifest that was in fact signed from `v0.336.0` and published.  

A partial manifest is a smaller claim, not a weaker one: every gate that runs on a whole release runs inside the lane's scope too, and inside that scope it is stricter, since every artifact the lane claims is required even where the release list calls it optional.

#### 4b. Check the sha256 before upload

```bash
bash tools/release/verify.sh --input release-artifacts/vX.Y.Z/ \
  --tag vX.Y.Z --artifact xchain-wallet-extension-vX.Y.Z.zip
```

Confirm it reports the hash as OK, and the signature as OK too. This is the same command the [release QA checklist](../qa-checklist.md) asks for in its store-release provenance section; this page does not duplicate that checklist, it points at the one command you need at this exact moment.

**"The signature is OK" means the release key made it, and until 2026-08-06 this step could not tell you that.** `verify.sh` ran a bare `gpg --verify`, which answers whether somebody in your keyring signed the manifest and prints `Good signature from` when the answer is yes. This project keeps three GPG keys in its orbit that the [verify-release page](../verify-release.md) states outright are not interchangeable, and the release machine holds all three, so on that machine the two questions had the same green answer. It was found by rehearsing this very phase against the real CI-built extension zip: the manifest was signed with the tag-signing key by mistake and this step reported `ok`.

⬜ The output carries a `signer ok - <fingerprint>` line, and that fingerprint is the release key's. `verify.sh` now refuses a good signature from any other key, naming both fingerprints when it does. Run from a checkout it takes the expected value from `tools/release/pins/release-key-pin.json`; anywhere else, pass `--key <fingerprint>` from [`https://xchain.io/security`](https://xchain.io/security).  

**Whether the release-signing key exists is no longer written on this page, and that change is the point rather than a tidy-up.** This paragraph used to say the phase could not be completed at all until the key ceremony had run. That was true when it was written and it stayed on the page for a full day after it stopped being true, because the ceremony happens on one machine and nothing here could see it. A stale blocker is worse than a stale step: it makes work that is available look impossible, and nobody thinks to re-measure a blocker.

So the fact is anchored instead of asserted. `tools/release/verify-release-key.sh` is the only thing that can observe the key, and it observes it the honest way, by driving the real signing pipeline end to end. On success it records what it saw in `tools/release/pins/release-key-pin.json`: a key that signed a manifest, a detached signature that verified, and a manifest that anchors to its tag. Only a real run can write that note.

⬜ `tools/release/pins/release-key-pin.json` is present. If it is not, the signing key has not been proved on this machine, this phase cannot be completed, and there is no upload in Phase 6 either. Stop here and run `bash tools/release/verify-release-key.sh --key <fingerprint>` on the release machine; take the fingerprint from `https://xchain.io/security`, the only public channel today (the copy in `xchain-wallet`'s `SECURITY.md` carries the same value but sits in a private repository, so it is not an independent cross-check).  

What has not changed is why a locally recomputed manifest can never stand in for a signed one: the tagged manifest and the signature come from the same command. Only the signing step writes a `RELEASE_HASHES.txt` that names a tag; the unsigned fallback (`verify.sh --recompute`) deliberately stamps `# tag: (none)`, which 4a above rejects and which `verify.sh` itself then refuses in both directions. The release runners hold no signing key by design, so CI cannot supply one either. Staging and signing happen on the release machine, after the build, and that is a release-procedure step upstream of this ceremony.

⬜ `verify.sh` reports the zip's hash as OK against `RELEASE_HASHES.txt`.  

#### 4c. Record which build the store is getting

The wallet is built at two profiles. A `default` build carries every surface; a `store` build compiles some of them out for review regimes that ask for it, and the mobile lane uses it. **They are different products in the way that matters to a listing, and the store assigns a permanent extension ID to whatever you upload first**, so the ceremony records which one went up rather than leaving it to be inferred from a workflow file months later.

The artifact says so itself. Unpack it and read the stamp:

```bash
unzip -p release-artifacts/vX.Y.Z/xchain-wallet-extension-vX.Y.Z.zip build-profile.txt
```

⬜ The stamp is present and names the profile you meant to ship. **An absent stamp means the profile was never recorded, which is not the same as `default`**: treat it as unknown and find out which build you have before uploading, because that is the state this step exists to end.  
⬜ The profile is written into the publish-log row alongside the version and sha256, in the same sitting as the upload (Phase 6).  

**The current answer is `default`, by operator decision on 2026-08-06**, taken deliberately rather than by omission: the surfaces a `store` build removes were hidden for the Apple and Play review regimes, Chrome is a different one, and narrowing the product immediately before a first submission is the larger risk. If that is ever revisited, the listing copy and the screenshots have to move with it in the same change.


⬜ The checked sha256 is ready to record in the publish log. That row is written in the same step as the actual upload (Phase 6), not before it.  

### Phase 5: Fill in the store listing form

Everything paste-ready lives in [Listing collateral](#listing-collateral) below. This phase tells you which console field takes which section.

| Console field | Source |
|---|---|
| Single purpose | [Single-purpose statement](#single-purpose-statement) |
| Permission justification, per permission (`storage`, `sidePanel`, `notifications`, `alarms`, content script, `web_accessible_resources`) | [Permission justifications](#permission-justifications) |
| Content-script / host-permission justification | [Content script and injected-provider justification](#content-script-and-injected-provider-justification) |
| Listing name, summary, full description | [Listing copy](#listing-copy) |
| Screenshots (1280x800 popup, side panel, sign approval) and small promo tile (440x280) | [Listing assets](#listing-assets) |
| Category and final name | [Category and name](#category-and-name) |
| Privacy-policy URL | The `url:` line printed by the Phase 3 check, which is the address it verified live. Re-run it right before you paste, so the verified string and the pasted string are the same one |
| Privacy practices: remote code, and the data-usage checkboxes | [The extension's data-disclosure answers](../../privacy/data-disclosure.md), which answer the whole tab field by field |

⬜ Single-purpose, permission justifications, and content-script justification pasted from the collateral below.  
⬜ Listing name and description pasted. The name is **`XChain Wallet`**, and it must equal `manifest.json`'s own `name`, which a smoke enforces.  
⬜ Four listing assets uploaded from `packages/extension/docs/listing-assets/`.  

**The assets are checked for their size everywhere and for their subject nowhere, so check the subject here.** A screenshot of a build nobody can install passes every dimension check perfectly, and it is a review finding days into a clock, on a listing whose extension ID is already permanent. Ask which build these images depict, naming the tag you are uploading rather than your working tree:

```bash
node tools/release/verify-listing-assets.mjs --since vX.Y.Z
```

⬜ It reports `CLEAN`. **If it reports `STALE`, it prints the commits that touched what each asset depicts, and under each one the files that commit changed inside those paths**, and there are two honest ways out, neither of which is uploading anyway: rebuild the extension at the tag and re-run `packages/extension/scripts/capture-listing-screenshots.mjs`, which re-pins as it goes; or read the listed commits and record in the release record why none of them can change these pixels. The tool deliberately cannot tell a cosmetic commit from a visible one, so it names them instead of guessing. `INCONCLUSIVE` means it could not tell at all (no pin, or a checkout without the history), which is not a pass.  

**Judge it on the files, not on the subject line, because the subject line will mislead you here.** A commit's subject describes what it was for, not how far it reached, and the assets depend on whole shared directories (`packages/core/src/shared`, `packages/core/src/ui`) rather than a per-file list nobody would keep current. So the scan over-reports by design, and the file list is what makes an over-report cheap to dismiss instead of a reason to re-shoot the listing. Measured 2026-08-08: `ddc94971`, subject `fix(desktop): the wallet's settings screen was dead`, flagged all three Chrome screenshots. Read as a subject it is a desktop change that cannot touch an extension popup; read as a file list it is one shared stylesheet, `packages/core/src/shared/routes/Home.module.css`, which the popup does render. The same commit is a genuine `STALE` on the Mac App Store lane, where it changed three depicted files and the fix is visible. One verdict, two correct answers, and only the files tell them apart.  

**`STALE` has two directions, and at submission time the second one is the likelier.** A `STALE:` line means the images are OLDER than the tag. An `AHEAD:` line means they are NEWER: the capture ran against a build the tag you are uploading does not contain, so the screenshots advertise a product the upload does not have. That is not the exotic case here. **The tag you may cut is the last commit carrying a green CI run, while captures get re-taken on whatever the tip is**, so the images routinely run ahead of the release. Until 2026-08-07 this direction was invisible: the tool compared in one direction only and printed `CLEAN`, measured on the day with the pin five commits ahead of the sole taggable commit. Either re-capture at the tag you are submitting, or submit the ref the images depict; do not upload the pair as they stand.  

⬜ If the run prints a `NOTE:` line, read it. It means the capture is ahead of the tag but no surface any asset depicts moved in between, so the images and the upload still show the same product. That is a pass, and it is printed rather than left silent so the absence of a warning is never mistaken for the tool having checked nothing.  
⬜ Remote-code answer and the data-usage categories ticked from the [data-disclosure answers](../../privacy/data-disclosure.md), and every category the console shows that the disclosure does not name recorded back into it before submitting.  
⬜ Privacy-policy URL field set to the exact address the Phase 3 check printed, trailing slash included, not retyped.  
⬜ Category and name fields filled from [Category and name](#category-and-name).  

**Before ticking any data-usage box, re-measure.** The wallet does not collect user data, and that is a measured fact rather than a position: the first-party API hosts sit behind a proxy and retain no visitor IP address, and the one log that carries wallet addresses is kept for a day. Two ordinary administrative changes would silently make the answer false again (enabling a real-client-IP module on the API hosts, or moving the explorer access log back under the default rotation). The [data-collection record](../../privacy/data-collection.md) is the declaration all three store forms are transcribed from; confirm it is still true before you answer.

⬜ Re-measured: the access-log configuration and retention on the three first-party API hosts still match the [data-collection record](../../privacy/data-collection.md).  

All three store forms answer "not collected", together, and a smoke fails if they ever stop agreeing.

**The support-email and trader-declaration fields on this form are the same declaration as Phase 2c.** Transcribe the same values; do not re-source them.

If the reviewer asks about the marketplace, orderbook, swap, or dispenser UI, paste [Review notes: trading screens](#review-notes-trading-screens) rather than improvising a description of custody or settlement.

### Phase 6: First upload

⬜ Upload `xchain-wallet-extension-vX.Y.Z.zip` from `release-artifacts/vX.Y.Z/` (the file you hash-checked in Phase 4, not a re-download, not a re-build).  
⬜ **Set visibility to UNLISTED, not public.** This is the first-submission rule: the listing is installable only via a direct link until every exit criterion in Phase 8 passes.  
⬜ Submit for review.  

#### Immediately after upload

⬜ **Record the assigned extension ID.** Chrome assigns this 32-character (`a` to `p`) hash at first upload, and it is permanent: losing the account means losing the ID, and every installed user is orphaned with no update path. There is no retry on this one; write it down correctly the first time.  
⬜ Add the extension ID to the release credential inventory row for this account.  
⬜ Add it to the [dApp bridge documentation](../../bridge.md), wherever it documents `chrome-extension://<id>/...` for integrators (currently a placeholder `<id>`), so provider-detection guidance stops being hypothetical.  
⬜ **Append the publish-log row**, in the same sitting as the upload, not later: version, the zip sha256 from Phase 4b, item (`main`, since this is the first submission), operator, date. Follow the format already scaffolded in `packages/extension/docs/publish-log.md`; its current row is a labelled example, and the replace-with-a-real-entry conventions are documented at the top of that file.  
⬜ **Flip the extension lane to `SHIPPED`**, in the same commit that records the upload. `tools/release/shipped-lanes.txt` carries the extension as `NOT-SHIPPED` until this moment, which is what let the submission be signed on its own while the desktop lanes were not signable. The flip is the other half of that arrangement: from here on there are users who installed from the store and expect the next version, so a release staging no extension zip is a lane left behind rather than a smaller release, and the shipped-lane gate starts saying so. Doing it in the upload's own commit is deliberate; a parity flip that waits for someone to remember is one nobody makes.  

### Phase 7: While the review clock runs

Expect days for a new wallet listing; budget two weeks. This is a waiting phase, not an idle one.

⬜ If any correspondence arrives (a question, a warning, a rejection), log it in the operator's correspondence log, in full, **before** responding. Respond via the console's appeal or reply flow. Never resubmit blind: read the reviewer's stated reason, check it against the existing justification language in [Listing collateral](#listing-collateral) first, and reuse language a reviewer has already accepted where it applies.  
⬜ If the review rejects the submission, fix the specific finding, log the outcome and the follow-up action taken in the correspondence log, and resubmit through the same unlisted-first path. Phase 2's ordering rule applies to a resubmission too: if any account-shape change is pending when a resubmission goes in, that is the exact race this ceremony was built to avoid.  

### Phase 8: Exit criteria before the public flip

Do not flip visibility to public until every item below is checked. These are concrete and checkable, not a vibe.

⬜ Installed from the store link (the unlisted item's direct URL, not a sideload) on at least 2 machines.  
⬜ A patch version published and observed auto-updating on both of those machines within 24 hours, **measured from the patch showing as PUBLISHED in the console**, not from when it was uploaded; its own review clock sits in between the two.  
⬜ Connect and sign driven end to end against the sample dApp, from the **store-installed** build specifically, not a local development build, following [Running this against a store-installed build](test-dapp-runbook.md#1b-running-this-against-a-store-installed-build). This matters because a development server can silently substitute a mock SDK; only a store-installed build proves the real signing path. **Follow that section rather than the runbook's opening steps:** section 1 of that page builds the extension locally and loads it unpacked, which is the exact thing this criterion excludes, and until 2026-08-03 this step linked the page as a whole, so an operator following it did the forbidden thing and ticked the box having proved nothing about the shipped build.  

> **Serve the sample dApp on the machine you are testing from.** These two criteria combine into a trap: "at least 2 machines" invites pointing the second machine at the first one's static server by LAN address, and `http://192.168.x.x:5500` is neither `localhost` nor `127.0.0.1`, so the content script does not run there. `window.xchain` never appears and it reads exactly like a wallet bug, which is a symptom this scope decision has already produced once. Run the server on each machine, or put it behind TLS. Do not widen the manifest to make a test setup work: `test/smoke/audits/extension-provider-origins.smoke.js` will fail, and widening triggers a store re-review and can disable the extension for installed users until they re-accept.

⬜ **The store-version monitor is live.** The script exists (`tools/release/store-version-monitor.mjs`, gated by `test/smoke/audits/store-version-monitor.smoke.js`). What does not exist yet is the running CHROME job, and that is what this box is about. **Identify it by `CWS_MAIN_ITEM_ID`, because since a job running this exact script is already installed and firing on the monitoring host and it is NOT this one:** the Android lane arms the same file with `--no-chrome`, which watches the Play listing and checks no Chrome item at all. A `crontab -l` that shows `store-version-monitor.mjs` scheduled and firing therefore satisfies the sentence below without satisfying this box, and ticking it on that evidence flips the extension public with no rogue-publish monitoring, which is the single thing this box exists to prevent. The Chrome job is the entry carrying `CWS_MAIN_ITEM_ID=<the id Chrome assigned at first upload>`; a line carrying `--no-chrome` is the Play lane. Two things are still missing and both come out of this ceremony: the item ID (Chrome assigns it at first upload, Phase 6) and an operator running the install documented in `tools/release/README.md`. Do not flip to public before it is running: this monitor is what turns a rogue or compromised publish into a same-day alert instead of a silent one, by reading the publish log against the live store version. Confirm its scheduled job is actually installed and has fired at least once before treating this box as checked, not merely that the script exists. **The script itself refuses to be mistaken for a running check:** with no item ID set it exits 2 (config error), never 0, precisely so a job that never really ran cannot read as an all-clear.

⬜ **Confirm the installed copy of the monitor is the copy that was reviewed**, by comparing checksums rather than by seeing a file at the expected path:

```
sha256sum /path/to/the/installed/store-version-monitor.mjs
git show <release-tag>:tools/release/store-version-monitor.mjs | sha256sum
```

They must match. This is a separate question from the one above and it is easy to miss, because the sentence before it makes exactly this distinction for the scheduled job and it is just as true of the script the job runs. A file at the right path is not evidence that it is the right file: the two drift the moment anyone edits the script in the repository without reinstalling it, and nothing on the monitoring host will say so. **Measured on 2026-08-05 and this is why the box exists:** the installed copy and the repository copy had already diverged. The difference was confined to help text that pointed at a page which no longer exists, so no detection logic was affected, but nothing in the process would have reported it either way, and the same silence covers a difference that does change behaviour. If the checksums differ, reinstall from the release tag before ticking this box.  
⬜ **All boxes above checked** before flipping visibility to public.  

Once public: the store's staged-rollout percentage is not available to this listing yet (Chrome requires more than 10,000 users for that). Every subsequent release soaks in the beta lane first, which is a separate ceremony from this one.

### What this runbook deliberately does not cover

- **Rollback.** There is no rollback lever on the Chrome Web Store; a previous version can never be re-served. If you need one, read `tools/release/rollback-rerelease.sh`'s own header first, then the incident runbook's emergency-levers section, before reaching for the script during an actual incident. The recipe is prepared and gated by `test/smoke/audits/rollback-rerelease.smoke.js`, so nothing about it is outstanding; it is simply a different ceremony, run under different conditions, and it is the slow path in every case.
- **Post-publish byte verification.** Once you are live, `tools/release/verify-store.sh` checks the store-served item against the signed reference (required at first publish, and after any account-security event). Its usage and flags are documented in its own header; this page does not repeat them, since the command differs by whether you have an unpacked install directory or a raw CRX.
- **Store API upload automation.** It exists: `tools/release/cws-upload.mjs` uploads a signed release zip through the store's API, checks the zip against its signed manifest first, and refuses to publish publicly without an explicit flag. It is deliberately not part of a FIRST submission, which is a console session with account and identity steps around it, and it needs an OAuth credential this ceremony does not set up. Read the tool's own `--help` when you want it; nothing on this page depends on it.
- **A second unlisted item for a beta-lane soak.** Required from the release after the first one, and it is a separate setup ceremony with its own store item, its own listing and its own credential row. Nothing in the first submission creates it.

### What this runbook could not verify

- **Exact console menu paths and field labels** (where "convert to group publisher" or "trader declaration" literally live in the current console UI). Google changes this console's layout without much notice. Treat every console-navigation instruction above as "this feature exists and works this way", not as "click here". Confirm the actual click path against the live console at the time; if a described feature seems to have moved or been renamed, that is more likely a console change than an error here, but stop and re-verify rather than assuming.
- **Whether the console still requires the trader declaration in the same form step as the support email.** It is a forced declaration; the exact field ordering could not be confirmed.
- **The precise wording the review process uses for a domain-verification failure or a group-conversion prompt.** Treat Phase 2 as the sequencing rule (what must happen before what), not a transcript of console copy.

## Listing collateral

This is the paste-ready copy for the console's submission form: the single-purpose statement, a permission-justification paragraph per permission, the content-script and injected-provider justification, and the listing copy. It is kept here, not typed fresh into the console each time, so a resubmission after a rejection reuses language a reviewer has already seen rather than improvising new wording under time pressure. Whenever a permission, the content-script match list, or the single-purpose statement changes, update this page in the same change.

`test/smoke/audits/extension-listing-pack.smoke.js` holds this collateral to `packages/extension/manifest.json` and to [the wallet's privacy policy](../../privacy/privacy-policy.md): editing a permission, the content-script match list, the listing name, the summary or an asset size in one place and not the others fails the wallet's smoke suite. What it cannot check is whether the prose is persuasive; that is still a human read.

The canonical item name is `io.xchain.wallet.extension`, matching the desktop, Android and iOS item names. It is not the store's extension ID (Chrome assigns that at first upload) and it is not the listing's display name, so it does not get pasted into any console field.

### Single-purpose statement

Paste into the console's "Single purpose" field:

> XChain Wallet lets a user hold and move XChain Platform assets (Bitcoin, Dogecoin, Litecoin, and their XChain-issued tokens) self-custodially from within the browser, and sign XChain actions on behalf of dApps the user explicitly connects to.

Everything below is justified against this one sentence: if a permission does not serve holding or moving coins and tokens, or signing for a connected dApp, it should not be in the manifest.

### Permission justifications

One paragraph per permission, written for the reviewer who reads the console's permission-justification field: what it does, why the single purpose above requires it, and what it explicitly does not do. These mirror the privacy policy's "Permissions and what they are used for" section, and the two must stay in sync; a reviewer who reads both against each other is exactly the failure mode this collateral exists to avoid.

**`storage`**
The wallet stores your encrypted seed and keys, your addresses and settings, and the list of dApp origins you have approved, all in `chrome.storage.local`, entirely on your device. The single purpose requires persisting a self-custodial wallet across browser restarts; without `storage` the wallet could not remember your accounts or your dApp approvals between sessions. It is not used for analytics, tracking, or any data that leaves the device.

**`sidePanel`**
Lets the user open the wallet in the browser's side panel as an alternative to the toolbar popup, so the wallet UI can stay visible next to the page being used. It shows and operates on exactly the same on-device wallet state as the popup; it is a second UI surface for the same single purpose, not a new capability or a new data source.

**`notifications`**
Delivers a native browser notification for a background wallet event the user configured (a price alert, a governance-poll update, a payment deadline, a dispenser-escrow event) so the user sees it even when the popup is closed. This directly serves "moving assets": several of these events are time-sensitive and the wallet has no server component to push through instead. Notification content is generated on-device from data already on-device; nothing about the notification is sent anywhere.

**`alarms`**
Chrome shuts down an idle Manifest V3 service worker after roughly 30 seconds. `alarms` schedules a wake-up roughly every 24 seconds so the wallet's background worker, and the watchers described above (price and notification polling, the auto-lock timer), keep running. Without it, background notifications and the auto-lock safety timer would silently stop working between user interactions. It is purely a scheduling primitive; it collects and transmits nothing itself.

**Content script** (see the content-script justification below; it and the injected provider are one mechanism and are justified together).

**`web_accessible_resources`**
Exposes two static asset sets to pages that request them: the injected provider bundle, which is the file the content script loads to give a page `window.xchain`, and a set of chain-icon images that a connected dApp can use to render a recognizable icon for the coin it is dealing with. Both are read-only static files shipped in the extension bundle; neither carries wallet data, and neither is writable by the page.

### Content script and injected-provider justification

Paste into the console field that asks about the content-script / all-sites justification:

> XChain Wallet is a browser-extension crypto wallet in the same family as other browser wallets: any website can be a "dApp" that wants to request a connection, so the content script runs on secure origins (`https://*/*`) to inject a `window.xchain` provider object that a page's own script can call. It additionally runs on `http://localhost/*` and `http://127.0.0.1/*` so that developers building against the wallet can test on a local server. It deliberately does NOT run on other plain-HTTP origins: on a page served without TLS an on-path attacker can rewrite the page and impersonate the dApp, so the wallet declines to offer a provider there at all rather than relying on the user to notice.
>
> The provider does not read page content. It only relays requests a page's script explicitly makes to it (account address requests, transaction and action signing requests) to the wallet's background service worker over an isolated message channel, and relays the wallet's response back.
>
> No page gets anything from a connected wallet without the user approving that specific site first. This is the extension's connected-sites model: the first time a page calls the provider, the wallet shows a connection-approval prompt naming the requesting origin; only origins the user has approved receive account data or signing prompts, and the user can revoke a site's approval at any time from the wallet's settings. Injection alone (the content script running, the provider object existing on the page) grants a page nothing: it establishes a channel, not access.

The narrow scope above is what the manifest ships, not a promised mitigation. If anyone ever proposes widening these matches back out, note that widening triggers a store re-review and can disable the extension for installed users until they re-accept, and that the manifest-freeze gate will fail the release build first.

### Listing copy

Every feature claim below was checked against the shipped code rather than assumed: the side panel (the `sidePanel` permission plus `sidepanel.html`, confirmed live in the captured screenshot), per-site connect approval (the site gate in `packages/extension/src/bridge/handlers.js`), plain-language review before signing (the signing screen's intent panels; the raw hex view is developer-mode only), and signer support. Signer support in particular: the extension ships Ledger over WebHID plus software signing only, and Trezor is intentionally not offered in this shell, so the description says exactly that and makes no Trezor claim.

**Name:** XChain Wallet

It must equal `manifest.json`'s `name`, because the store takes the listing title from the package. A smoke fails if the two ever differ, so do not retype it at the console from memory.

**Summary (132-character limit):**

> Self-custodial wallet for Bitcoin, Dogecoin, Litecoin, and XChain assets. Connect to dApps and sign right from your browser.

The summary was measured at 124 characters at submission time, within the limit, and it is re-measured by the smoke rather than trusted.

**Full description (plain language, per the wallet documentation voice):**

> XChain Wallet is a self-custodial browser wallet for Bitcoin, Dogecoin, Litecoin, and the tokens issued on the XChain Platform. "Self-custodial" means your keys stay on your device: XChain Wallet never sees your seed phrase, never holds your funds, and there is no account to lose access to.
>
> With XChain Wallet you can:
>
> - Hold and send Bitcoin, Dogecoin, Litecoin, and XChain-issued tokens
> - Connect to XChain dApps from your browser, one site at a time, with your explicit approval before any site can see an address or ask for a signature
> - Sign with a software-derived key or a paired Ledger hardware wallet
> - Review every transaction before you approve it, in plain language, not raw hex
> - Use the side panel to keep your wallet visible while you browse
>
> XChain Wallet stores nothing about you on a server because it doesn't have one: no accounts, no analytics, no tracking. See the privacy policy for the full detail on what stays on your device and what leaves it (and why).

### Review notes: trading screens

Paste this paragraph into the console's review-notes field if a reviewer asks why a wallet contains marketplace, orderbook, swap, or dispenser screens:

> The trading screens are client interfaces to XChain's public decentralized protocols inside a non-custodial software wallet. The extension itself is not a cryptocurrency exchange, broker, dealer, or custodian: it has no account system, never holds user funds, maintains no off-chain customer balance, and never acts as the counterparty. It reads public market data and locally prepares the user's `ORDER`, `SWAP`, `DISPENSER`, or `COINPAY` transaction. The user sees the assets, amounts, destination, and network fee before signing with a key that remains on the device. Matching and settlement happen under public protocol rules in XChain indexers and on the relevant blockchains, including protocol escrow where the action requires it; the wallet neither controls the matching rules nor takes custody of settlement. There is no fiat on-ramp, fiat purchase or withdrawal, or proprietary order-matching service.

### Listing assets

The four uploaded files live in `packages/extension/docs/listing-assets/`, generated by `packages/extension/scripts/capture-listing-screenshots.mjs` so the next person can regenerate them against a changed UI instead of retaking them by hand. Every one uses the demo wallet: synthetic balances, no real address holding real funds.

✅ Screenshot 1280x800: popup view. Demo wallet ("Try in demo mode"), Mainnet, Home and Coins tab: synthetic BTC, LTC and DOGE balances only, no real address visible on this screen.  
✅ Screenshot 1280x800: side panel view. Same demo wallet, Tokens tab, showing the demo dataset's EXAMPLE ("Example Token") and PEPECREATURE ("Pepe Creature") tokens among others.  
✅ Screenshot 1280x800: sign-approval view. A `signMessage` approval window, driven end to end from a fake demo dApp origin (served locally by the capture script, never a real site) through the real injected-provider, content-script, service-worker and approval-broker route: connect, then request a message signature. It shows the demo wallet's own freshly generated, unfunded address as signer. The other two password-gated approval kinds both need a funded wallet, which the throwaway demo wallet deliberately never has; `signMessage` needs no funds, only a key, and is a genuine approval surface, so it covers this row.  
✅ Small promo tile 440x280: brand logo and wordmark on the accent gradient from `packages/core/src/ui/tokens.css`; no wallet data at all.  
✅ Every asset's pixel dimensions are re-read from the PNG headers by the listing-pack smoke, because a screenshot regenerated at a changed viewport is rejected by the store's upload form days into a review clock.  
✅ **Which build each asset depicts is recorded, because its dimensions cannot say.** A successful capture writes `packages/extension/docs/listing-assets/capture-pin.json`: the commit and version it drove, and each asset's sha256. The release-tools smoke holds the assets to that note, so an image replaced or re-cropped without a capture run fails; Phase 5's own step asks the other half, whether anything an asset depicts has moved since. Measured on 2026-08-06, before either existed: these four were captured at v0.333.1 and the release staged for submission was v0.336.0, with 33 commits to the surfaces they show in between.  

### Category and name

✅ Category: **Productivity**, under the **Tools** subcategory. This is where comparable browser wallets sit, it needs no explanation under review, and the single-purpose statement already reads as a tool. The console's own taxonomy is the authority on the exact wording of the two levels: if it offers something other than a `Tools` subcategory under `Productivity`, pick the nearest and record what you actually chose here, rather than assuming this page was right about a menu it cannot see.  
✅ Final store name: **`XChain Wallet`**, which is also `manifest.json`'s `name`.  
✅ Support email: **`info@dankest.llc`**, matching what the Android listing publishes, and proven to receive. Publisher display name: **`Dankest, LLC`**.  

### Privacy practices

Use [the extension's data-disclosure answers](../../privacy/data-disclosure.md) for the remote-code question and the data-usage checkboxes, and [the wallet's privacy policy](../../privacy/privacy-policy.md) for the URL the privacy-policy field takes.
