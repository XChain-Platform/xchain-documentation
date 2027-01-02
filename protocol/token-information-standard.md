<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Token Information Standard (TIS)

The Token Information Standard (TIS) defines standardized formats to associate information like images, audio, video, and files with a token.

## JSON Specifications

### v1.1.2 (current)
- [Token Information Standard JSON Schema](./json/token-information-standard-v1.1.2-schema.json)
- [Token Information Standard JSON Example](./json/token-information-standard-v1.1.2-example.json)

v1.1.2 adds and removes no field. It restates the `dns` entry requirement in keywords the
declared draft-04 has: every entry requires `type`, `host` and `value`, and an `MX` entry
also requires `priority`. v1.0.0 through v1.1.1 wrote that rule with `if`/`then`/`else`
and `const`, which only exist from draft-06 and draft-07 on, so a validator honoring their
draft-04 declaration skipped it and accepted any `dns` entry. A document whose `dns`
entries meet the rule is valid under v1.1.2 on the same terms as under v1.1.1; a `dns`
entry missing one of those fields, which a draft-04 validator let through before, is now
rejected.

### v1.1.1
- [Token Information Standard JSON Schema](./json/token-information-standard-v1.1.1-schema.json)
- [Token Information Standard JSON Example](./json/token-information-standard-v1.1.1-example.json)

Frozen as published; its `dns` requirement is the draft-07 form v1.1.2 restates.
Its example is also out of date for gated content: the locked `stems.zip` entry
references a sibling-chain `FILE` the token cannot gate, and its public artwork
shares a `data_ref` with a locked entry. Follow the v1.1.2 example and the
[`data_ref` and `locked` rules](#file-entry-fields) for new documents.
v1.1.1 relaxes a single constraint over v1.1.0 and adds no field. An entry in `images`,
`audio`, `video` or `files` requires `type` plus at least one of `data` or `data_ref`,
where v1.1.0 required `data` outright and so rejected the fully on-chain form this
standard recommends below. Relaxing a constraint cannot invalidate a document, so every
v1.1.0 document is also valid under v1.1.1. A v1.0.0 document is valid under v1.1.1 on the
same terms as under v1.1.0 (below).

### v1.1.0
- [Token Information Standard JSON Schema](./json/token-information-standard-v1.1.0-schema.json)
- [Token Information Standard JSON Example](./json/token-information-standard-v1.1.0-example.json)

Frozen as published. It is additive over v1.0.0: it declares the token-gating fields
(`packs`, `title`, `data_ref`, `locked`, `pack_id`) that clients already emit and read,
and adds no required field. Declaring them is still a tightening for one kind of document:
v1.0.0 leaves the root object and the media entries open, so it accepts those five names as
extras of any type and length, and v1.1.0 rejects a v1.0.0 document that used one of them
with a type or length it now declares (for example `"locked": "yes"`, a numeric `pack_id`,
a `data_ref` over 255 characters, or `"packs": []`). Every other v1.0.0 document stays
valid. Its four media definitions require `["type", "data"]`, which is the constraint
v1.1.1 relaxes.

Its example is out of date for gated content because the locked `stems.zip` entry
references a sibling-chain `FILE` the token cannot gate. Follow the v1.1.2 example
and the [`data_ref` and `locked` rules](#file-entry-fields) for new documents.

### v1.0.0
- [Token Information Standard JSON Schema](./json/token-information-standard-v1.0.0-schema.json)
- [Token Information Standard JSON Example](./json/token-information-standard-v1.0.0-example.json)

Frozen as published. It declares none of the gating fields, so a validator pinned to
v1.0.0 treats them as unknown extras rather than as part of the contract, and a code
generator run against it drops them.

#### JSON Field Definitions

The tables below describe **v1.1.2**, which declares the same fields as v1.1.0. Rows
marked *(since v1.1.0)* are absent from the v1.0.0 schema.

| Field       | Type   | Description
| :---        | :---   | :---
| tick        | String | The TICK of the token
| description | String | A longish description about this token. 2048 characters max.
| website     | String | A link to the website for the token. 255 characters max.
| name        | String | The full name of the token
| html        | String | HTML code providing additional information or functionality
| owner       | Object | Information about the owner of this token
| contacts    | Array  | Information about how to contact the owner of this token
| categories  | Array  | Information on what type of categories this token falls into
| social      | Array  | Social media accounts related to this token
| images      | Array  | One or more images used to represent the token
| audio       | Array  | One or more audio files related to the token
| video       | Array  | One or more video files related to the token
| files       | Array  | One or more files related to the token
| packs       | Object | *(since v1.1.0)* Display metadata for [token-gated content packs](./token-gated-content.md). Map of pack id → `{ name, description }`.
| dns         | Array  | One or more DNS records related to the token.

#### File Entry Fields

Entries inside the `files`, `audio`, `video`, and `images` arrays can carry the following fields.
A row marked *(images only)* is declared on `images` entries alone; every other row applies to
all four arrays.

| Field       | Type    | Description
| :---        | :---    | :---
| data        | String  | URL to the file (off-chain). Used for non-gated content.
| data_ref    | String  | *(since v1.1.0)* Reference to an on-chain [`FILE`](./actions/file.md) action by `ACTION_INDEX`: `action:<index>` (same chain as the token) or `action:<COIN>:<index>` (sibling chain: base coin ticker `BTC`/`LTC`/`DOGE`, network tier implied by the token's network, same convention as [`LINK`](./actions/link.md)'s `COIN1`/`COIN2`). Lets cheap chains carry the bytes for tokens on expensive ones: e.g. a BTC token whose artwork FILE lives on DOGE. A sibling-chain FILE is not gated by the token, so use this form for public content and keep `locked` entries on the token's own chain. Clients trim surrounding whitespace before matching these forms; publishers SHOULD omit that whitespace. A matching `data_ref` takes precedence over `data` on the same entry. An empty or non-matching value is not a reference, so clients ignore it and use `data` as if `data_ref` were absent.
| name        | String  | Filename
| hash        | String  | (Optional) A sha256 hash of the file. 64 characters max.
| size        | Any     | *(images only)* (Optional) The image's pixel dimensions, such as `256x256`, or `svg` for an SVG image. Published schema v1.1.2 does not constrain its JSON type; publishers SHOULD use a string. Read together with `type` to pick a token icon.
| type        | String / Any | Entry classification, drawn from the vocabulary of the array the entry sits in, and NOT a MIME type. For `images`, `audio`, and `video`, the schema pins a string enum: display role for `images` (`icon`, `standard`, `large`, `hires`), and container for `audio` (`m4a`, `mp3`, `wav`) and `video` (`mp4`, `mov`, `wmv`). For `files`, published schema v1.1.2 does not constrain the JSON type; publishers SHOULD use a free-form string such as `doc`, `pdf`, `xls`, or `other`. The media type of the bytes comes from elsewhere: a `data_ref` entry inherits it from the referenced [`FILE`](./actions/file.md) action's `TYPE`, and a `data` URL from the server's `Content-Type`.
| title       | String  | *(since v1.1.0)* Display title
| locked      | Boolean | *(since v1.1.0)* `true` if the file is encrypted and gated. Clients use this to render locked/unlocked states without first fetching the FILE action. Key-handoff enforcement on `SEND` and unlock thresholds apply only to a gated FILE on the token's own chain, so a `locked` entry should use a same-chain `action:<index>` reference; a gated FILE on a sibling chain unlocks only with a key delivered some other way (see [Token-Gated Content](./token-gated-content.md#what-the-handoff-rule-does-and-does-not-guarantee)).
| pack_id     | String  | *(since v1.1.0)* (Optional) Pack identifier grouping files that share an unlock key. References the top-level `packs` map for display name and description. Does not need to be present for unlocking to work: clients match each file's key by its `KEY_HASH` (`sha256(K) == KEY_HASH`). The protocol defines a pack by the (publisher, `GATE_TICKER`, `KEY_HASH`) triple on the token's own chain (see [FILE pack semantics](./actions/file.md#pack-semantics)), so files that share a `KEY_HASH` but come from different publishers are separate packs with independent thresholds and should not share a `pack_id`.

## Token icon

The standard token icon is a square PNG, 256 x 256 pixels, with 8 bits per color. The background may be transparent.

- Larger square pictures are fine, and smaller ones may look soft.
- Entries of 128 x 128 and 48 x 48 are optional extras for older programs.
- Put the 256 x 256 entry first in `images`.

The artwork itself goes in a separate, large picture. Give it the type `standard`, `large` or `hires`, as a PNG, JPEG, GIF or WebP, up to about 2,000 pixels on the longer side.

An example with one icon and one large picture:

```json
"images": [
  { "type": "icon", "size": "256x256", "data": "https://domain.com/icon256.png" },
  { "type": "large", "data": "https://domain.com/artwork.png" }
]
```

## NFT Usage

Tokens following the [NFT Standard](./nft-standard.md) use TIS as their **display
layer**: the protocol records which files a token's owner has officially attached (via
[`FILE`](./actions/file.md) + [`LINK`](./actions/link.md)), but attaches no display
semantics to them; the token's TIS document decides what clients render and how.

Recommendations for NFT issuers:

- **Declare intent** with a category entry so clients can distinguish a collectible
  from an integer-unit currency that happens to share the same field values:

```json
"categories": [ { "type": "main", "data": "NFT" } ]
```

- **Use `data_ref` for on-chain content.** Pointing `images`/`audio`/`video`/`files`
  entries at on-chain `FILE` actions (`"data_ref": "action:<index>"`) gives the display
  assets the same permanence as the token itself. Off-chain `data` URLs remain valid
  for creators who prefer them. For tokens on expensive chains, upload the bytes on a
  cheap sibling chain and reference them cross-chain
  (`"data_ref": "action:DOGE:<index>"`).
- **For a fully on-chain token**, upload the TIS JSON itself as a `FILE` action and
  set `DESCRIPTION=action:<index>` (the On-Chain Format below). With the document and
  its `data_ref` media all on-chain, every byte a client needs to render the token is
  recoverable from a full chain parse. No hosting, no hostnames.
- **For immutable presentation**, host the TIS JSON content-addressed (`ipfs:`/`ord:`/
  `ar:` or URL`;HASH` forms below) and set `LOCK_DESCRIPTION=1` on the token so the
  pointer can never change. (The on-chain `action:<index>` form is inherently
  content-immutable, locking the description makes the pointer immutable too.)

Clients classify a token as NFT-pattern by chain state (`DECIMALS=0` +
`LOCK_MAX_SUPPLY=1`; the canonical rule is defined in the
[NFT Standard](./nft-standard.md#classification-rule-for-clients)) and treat the TIS
category as the issuer's stated intent.

## Supported Token Description Formats

Below are a number of token description formats which should be recognized by XChain block explorers.

### IMAGE Format
<table>
<tr><td><b>Format</b></td><td>https://domain.com/imagename.jpg</td></tr>
<tr><td><b>Note</b></td><td>URL must end in gif, jpg, or png </td></tr>
<tr><td><b>Example</b></td><td>https://xchain.io/img/xchain-color-500.png </td></tr>
</table>

### JSON Format
<table>
<tr><td><b>Format</b></td><td>https://domain.com/info.json</td></tr>
<tr><td><b>Note</b></td><td>URL to a JSON file ending in .json</td></tr>
<tr><td><b>Example</b></td><td>https://example.com/json/JDOG.json</td></tr>
</table>

### JSON Format with Hash
<table>
<tr><td><b>Format</b></td><td>https://domain.com/info.json;HASH</td></tr>
<tr><td><b>HASH</b></td><td>64-character lowercase hexadecimal SHA-256 hash of the exact response bytes. Clients MUST refuse to render the document when its digest does not match; a suffix that is not 64 hexadecimal characters is not a hash.</td></tr>
<tr><td><b>Note</b></td><td>URL to a JSON file ending in .json</td></tr>
<tr><td><b>Example</b></td><td>https://example.com/json/JDOG.json;96fc96754c913f60e9d7a0be07d76ffbcdc53338295cbd69595e69cf49616c3b</td></tr>
</table>

### On-Chain Format (action index)
<table>
<tr><td><b>Format</b></td><td>action:INDEX <i>or</i> action:COIN:INDEX</td></tr>
<tr><td><b>INDEX</b></td><td>ACTION_INDEX of a <a href="./actions/file.md">FILE</a> action whose raw bytes are a TIS JSON document (declared MIME type <code>application/json</code>)</td></tr>
<tr><td><b>COIN</b></td><td>(optional) base coin ticker (<code>BTC</code>/<code>LTC</code>/<code>DOGE</code>) when the FILE lives on a <b>sibling chain</b>; omitted = same chain as the token. The network tier (mainnet/testnet/regtest) is implied by the token's network, same convention as <a href="./actions/link.md">LINK</a>'s <code>COIN1</code>/<code>COIN2</code>. Lets cheap chains carry the document for tokens on expensive ones.</td></tr>
<tr><td><b>Note</b></td><td>The fully on-chain form: the TIS document itself lives on a chain, so the token's display metadata has the same permanence as the token. Combine with <code>data_ref</code> entries inside the document for on-chain media (also same- or sibling-chain), and <code>LOCK_DESCRIPTION=1</code> for an immutable pointer. Same casing/format as <code>data_ref</code>, one level up. Clients resolve the bytes the same way they resolve <code>data_ref</code> (e.g. the explorer's <code>/{COIN}/api/file/{INDEX}/raw</code>).</td></tr>
<tr><td><b>Example</b></td><td>action:12345 &nbsp;·&nbsp; action:DOGE:12345</td></tr>
</table>

### IMGUR Format
<table>
<tr><td><b>Format</b></td><td>imgur/IMAGENAME;TITLE</td></tr>
<tr><td><b>IMAGENAME</b></td><td>Filename of the image on imgur.com</td></tr>
<tr><td><b>TITLE</b></td><td>Title of the image/artwork</td></tr>
<tr><td><b>Note</b></td><td>In the URL https://i.imgur.com/yTS3gEv.png the IMAGENAME is yTS3gEv.png</td></tr>
<tr><td><b>Example</b></td><td>imgur/yTS3gEv.png;XChain</td></tr>
</table>

### SOUNDCLOUD Format
<table>
<tr><td><b>Format</b></td><td>soundcloud/CODE;TITLE</td></tr>
<tr><td><b>CODE</b></td><td>Unique code for the audio on soundcloud.com</td></tr>
<tr><td><b>TITLE</b></td><td>the title of the song/artwork</td></tr>
<tr><td><b>Note</b></td><td>In the URL https://api.soundcloud.com/tracks/924613324 the CODE is 924613324</td></tr>
<tr><td><b>Example</b></td><td>soundcloud/924613324;Back in Blood</td></tr>
</table>

### YOUTUBE Format
<table>
<tr><td><b>Format</b></td><td>youtube/CODE;TITLE</td></tr>
<tr><td><b>CODE</b></td><td>Unique code for the video on youtube.com</td></tr>
<tr><td><b>TITLE</b></td><td>the title of the video/artwork</td></tr>
<tr><td><b>Note</b></td><td>In the URL https://www.youtube.com/watch?v=FenVJ_cyE5M the CODE is FenVJ_cyE5M</td></tr>
<tr><td><b>Example</b></td><td>youtube/FenVJ_cyE5M;Can't Suck Dick!</td></tr>
</table>

### IPFS Format
<table>
<tr><td><b>Format</b></td><td>ipfs:CODE</td></tr>
<tr><td><b>CODE</b></td><td>Unique IPFS CID that points to a JSON file</td></tr>
<tr><td><b>Note</b></td><td>The ipfs format only works with JSON files</td></tr>
<tr><td><b>Example</b></td><td>IPFS:QmdnznjxzrjmLGpwjiDrgfdAu5r7VB4tWWWVtNRtqYqACq</td></tr>
</table>

### Ordinals Inscription Format
<table>
<tr><td><b>Format</b></td><td>ord:CODE</td></tr>
<tr><td><b>CODE</b></td><td>Inscription Reveal Transaction ID (standard 64 character hex string or converted to Base64)</td></tr>
<tr><td><b>Note</b></td><td>The ord format works with inscribed JSON files and inscribed images (png, jpeg and gif only)</td></tr>
<tr><td><b>Example</b></td><td>ORD:1d36aa544a20be86dca452e3abe464d33dd8567392dee8e333f72519e97af679<br/>or<br/>ORD:HTaqVEogvobcpFLjq+Rk0z3YVnOS3ujjM/clGel69nk=</td></tr>
</table>

### Arweave Format
<table>
<tr><td><b>Format</b></td><td>ar:HASH</td></tr>
<tr><td><b>HASH</b></td><td>Arweave transaction hash that points to a JSON file</td></tr>
<tr><td><b>Note</b></td><td>The ar format only works with JSON files. The hash is resolved via the public Arweave gateway at https://arweave.net/HASH</td></tr>
<tr><td><b>Example</b></td><td>AR:jGxVm7yghVDfv39tJds8kRFFrIsGTsg3h-JgXHx_inw</td></tr>
</table>

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
