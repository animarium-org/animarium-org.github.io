# Publishing Animarium editions

Animarium publishes static web editions and their PDFs. The manuscript
repositories own the source, converter, and validated candidate for each work.

| Work ID | Source build |
|---|---|
| `gestalten` | `web/build-web.ps1` in `Notes/Gestalten` |
| `efimov-k-theory` | `web/build-web.ps1` in `Notes/Efimov K-theory` |
| `stable-homotopy-higher-algebra` | `build-web.ps1` in `Notes/Text book SHT+HA` |
| `topos-theory` | `build-layered-notes.ps1` in `Notes/Topos theory` |
| `synthetic-category-theory` | `build-web.ps1` in `Synthetic Category Theory/Web/library-edition` |
| `bimodules-and-their-composition` | `Bimodules/build.ps1` in `Notes/Text book SHT+HA` |
| `further-topics-in-higher-algebra` | `node web/build.mjs` in `Notes/Further topics in higher algebra` |

### Bimodules and their composition

Build the independent article with `.\Bimodules\build.ps1` in the SHT repository. Install `bimodules-and-their-composition` before `stable-homotopy-higher-algebra` when updating both. The article uses the shared consent setting for AI-generated mathematics. Its PDF shortcut opens its reader. The old SHT addresses remain in the SHT ledger, including the alias from the former authorship bookmark to `#authorship`.

The [migration and proof notes](bimodules-links.json) preserve the 22 tags that predate the separate work. The tag checker verifies both sides of each transfer. New article tags start at B000. Only the works named in `RedirectWorks` can receive cross-work redirects, and their installed addresses and fragments must be live. The web publisher inserts the proof notes on the SHT entry and section pages. The reader reveals them only when AI-generated mathematics is enabled.

After installation, run `node publication/test-bimodules.mjs`. This checks redirects, anchors, tag links and the reader with consent both off and on. It starts and closes its own loopback server and browser.

### Optional collections and the shared reader

The Further topics contents page links to two articles and one chapter. Each
text has a PDF viewer. The work record lists the three files in `ReadingPdfs`.
Their hashes are in the publication lock. The collection's PDF shortcut opens
the contents page. Readers choose the AI texts and the Lean companion
independently. Consent is a local reading preference. Static files are public.

The [historical manifest](historical-ai-entries.json) records the 33 restored
entries and one existing alias. Each move must match the old SHT tombstone,
new entry, slug, label and registry assignment. The former SHT pages retain
their notices. Run `node publication/test-historical-entries.mjs` for negative
tests and `node publication/entry-tags.mjs --check` for the installed registry.

Build the companion in SCT Web before running `node publication/refresh-reader.mjs`
on a local integration branch. This local operation replaces the companion,
keeps a backup beside the checkout, generates shared settings, refreshes the
reading pages and updates bundle hashes. Review the diff before release.
Normal publication applies the same reader transform during staging.

Start the integrated preview from Animarium with `node publication/serve-local.mjs`.
It serves the checkout at http://127.0.0.1:8765/ and listens only on loopback.
The temporary browser checks create a fresh profile for each run. Call
`await close()` in a `finally` block so the harness can close the browser
through its control connection before removing that profile.

In PDF and web editions, cite a numbered result in another work as a single bracketed link, for example [SHT, Proposition 23.3.7](https://animarium.org/tag/01BJ/). The permanent tag belongs in the destination URL. Use SCT, SHT, Topos, EKT, and Gestalten as the short titles, and identify the ones used in the opening matter of the citing work.

From Animarium, preflight and then install the same candidate.

```powershell
.\publish-notes.ps1 -WorkId topos-theory -CheckOnly
.\publish-notes.ps1 -WorkId topos-theory
node publication/entry-tags.mjs --check
```

If a build adds entries, first run `node publication/entry-tags.mjs --allocate WORK_ID`.
The allocator assigns tags in manuscript order. The registry in `entry-tags.json`
records entry paths, aliases to surviving tags, and withdrawal notices. Commit
registry and generated tag page changes with the published edition.

Each tagged work requires an `EntryTagStart`. The range ends at the next
configured start or the next leading digit, whichever comes first. New Efimov
entries start at `2000` and Gestalten entries at `3000`. Existing tags keep their
destinations, including older tags outside the new range. Aliases and withdrawn
tags remain occupied. Exhaustion stops allocation before it writes the batch.
Set a new unused start explicitly to continue in a new range.

Tags from `A000` onward require `"AIGenerated": true` in the work configuration.
Ordinary works use lower starts. The allocation rule does not provide reader
consent or access controls.

## Archived editions

Keep dated copies under `/archive/<short-title>/<YYYY-MM-DD>/`, separately
from the current work and its PDF. Each edition has a landing page with the
authors, title, version date, citation, PDF download and a link to the current
work. Give the landing page a canonical URL. Link it from the archive index
and add its path, PDF filename and SHA-256 digest to [archives.json](archives.json).
Keep a published file at its original path. Give any revision a new date.

Site discovery checks each listed PDF against its original digest before
writing the sitemap. Run the discovery tests and update discovery from the
repository root after adding an edition.

```powershell
node publication/test-discovery.mjs
node --input-type=module -e "import {renderDiscovery,installDiscovery} from './publication/discovery.mjs'; installDiscovery('.',renderDiscovery('.'))"
```

## Permanent addresses

Each work lives at `/<work-id>/`, with its PDF at `/<work-id>.pdf`. Its
configuration in `works/` gives the sibling source paths. During publication
links to a configured embedded PDF are rewritten to the sibling PDF.

A work whose PDF is hosted elsewhere sets `ExternalPdfUrl` in place of
`SourcePdf`. The reader links directly to the external file. The publisher
installs a forwarding page at `/<work-id>.pdf/index.html` so existing bookmarks
open the latest PDF. Synthetic Category Theory uses this for its Google Drive copy.

The publisher writes the publication date into every `<time data-edition-updated>`
element of the edition, replacing the build date the converter put there, and
into the element `<time data-edition-updated="<work-id>">` on the home page.
Readers compare it with the PDF to see whether the web edition is behind.

Bundle hashes in the locks ignore line endings, so a checkout with
`core.autocrlf` still matches its lock.

The cumulative ledger in `locks/` records chapter, section, entry, and alias
addresses and their promised LaTeX and proof anchors. The SHT+HA and Topos
ledgers include the address history from the personal site. For a first
publication with existing addresses, set InitialAddressHistory to a ledger
with paths rebased to the new public base. The installed lockfile takes over
after the first successful publication.

When an address changes, record the route redirect or fragment alias in
`retirements/<work-id>.json`. Use a withdrawal notice when there is no
replacement. A route rule gives `Path`, `Action` (`redirect` or `tombstone`),
`Added`, and `Reason`. Redirects also give `Target`. Fragment rules add
`Fragment` and use `alias` or `tombstone`. Alias targets include the destination
fragment. The publisher refuses an install with an unaccounted-for removal.

For links in public notices, use `[label](/work/entry/name/)` or
`[label](/work/section/chapter/topic/#exercise:Name)` in the `Retired` or
`Reason` string. The renderer accepts only site-root directory paths with
an optional anchor. All surrounding text and the link labels are escaped.

The publisher prepares and validates a staging bundle, PDF, and ledger, then
installs them as one recoverable transaction. The common browser interface is
in `reader-shell-v1/`. The build-time LaTeX helpers and pinned MathJax runtime
are in `latex-web-v1/`.

```powershell
.\test-publication.ps1
node publication/reader-shell-v1/test.mjs
node publication/latex-web-v1/test.mjs
node publication/reader-shell-v1/test-browser.mjs PATH_TO_CANDIDATE
```
