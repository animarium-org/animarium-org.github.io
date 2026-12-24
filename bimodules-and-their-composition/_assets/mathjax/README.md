# Vendored MathJax 4.1.3

This directory contains the browser component `tex-chtml.js`, the `boldsymbol`
and `mathtools` TeX extensions, and the `sre` speech-accessibility runtime from
the official `mathjax@4.1.3` npm package. They are copied into the versioned
reader assets during the production build.
The matching `@mathjax/mathjax-newcm-font@4.1.3` browser assets are vendored
separately so that dynamic glyph tables and webfonts are also served locally.

Source package:
`https://registry.npmjs.org/mathjax/-/mathjax-4.1.3.tgz`

SHA-256 of `tex-chtml.js`:
`6ECD14970A73FCA8BB115F8D6967AEF818135DEE0091339061C41ADA230072B6`

SHA-256 of `input/tex/extensions/boldsymbol.js`:
`BAAABD9FB430FE4FDBFA9DB74AA60B118DD650A68239280368ABFD1BC30A0E10`

SHA-256 of `input/tex/extensions/mathtools.js`:
`0A403D24FF0FBB698CB0EFD1CFE8569BFB47E492165204170481E7E6619A1DCC`

SHA-256 of `sre/speech-worker.js`:
`80BD663F2D48505291DCC256728A4FE3BE1BE4B73D3675B905BD51B1C431745B`

MathJax is distributed under the Apache License 2.0. The upstream license is
included as `LICENSE`.
