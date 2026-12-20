# Search-engine discovery

Each successful `publish-notes.ps1` installation regenerates `sitemap.xml` and
`robots.txt` at the Animarium root. Preflight renders the same discovery files
against the staged candidate and checks their page targets without installing
them. The other works are read from their installed publication ledgers.

The sitemap uses `https://animarium.org/` and includes live work routes,
the dated editions in [archives.json](archives.json), the archive index and
authored root HTML pages. It excludes aliases, retired routes, tag redirects,
PDFs, the error page, noindex pages and pages canonicalized to another address.
Explicit route `LastModified`/`Lastmod` or HTML `article:modified_time`/
`dateModified` metadata supplies `lastmod` when available. Build times and
filesystem timestamps are not used as content-modification dates.

Run `node publication/test-publisher.mjs` to test discovery, address handling,
publication and check-only preservation together.
