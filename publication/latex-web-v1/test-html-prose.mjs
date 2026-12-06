import assert from 'node:assert/strict';
import { normalizeTexQuotes, mapHtmlProse } from './html-prose.mjs';

const prose = "<p>``Double <em>quotes</em>'' and `single quotes', author's apostrophe.</p>";
assert.equal(normalizeTexQuotes(prose), "<p>&quot;Double <em>quotes</em>&quot; and 'single quotes', author's apostrophe.</p>");
const protectedHtml = String.raw`<p title="\`attribute'">\(f''(x) + \text{\`math'}\) \[f'\] $f''$ $$f'$$ <span class="math inline"><span>\`x''</span></span><math><mi>\`x'</mi></math><code>\`code''</code><pre>\`verbatim''</pre><script>const x = '\`literal';</script><style>a::before{content:'\`'}</style><a href="https://example.test/\`x''">https://example.test/\`x''</a><!-- \`comment' --></p>`;
assert.equal(normalizeTexQuotes(protectedHtml), protectedHtml);
for (const environment of ['align', 'align*', 'equation', 'equation*', 'alignat*', 'gather', 'multline*', 'eqnarray', 'displaymath', 'aligned', 'split', 'array', 'matrix']) {
  const math = "\\begin {" + environment + "} f''(x) &amp; g' + \\text{`math'} \\end {" + environment + "}";
  assert.equal(normalizeTexQuotes(math), math, `Changed mathematics in ${environment}`);
  let text = '';
  mapHtmlProse(math + "<p>`animae'</p>", part => { text += part; return part; });
  assert.equal(text, "`animae'");
}
const nestedMath = "\\begin{align*}\\begin{aligned}f'' &amp;= g'\\end{aligned}\\end{align*}";
assert.equal(normalizeTexQuotes(nestedMath), nestedMath);
assert.equal(normalizeTexQuotes("\\begin{proof}`animae'\\end{proof}"), "\\begin{proof}'animae'\\end{proof}");
assert.equal(normalizeTexQuotes(normalizeTexQuotes(prose)), normalizeTexQuotes(prose));
let visible = '';
mapHtmlProse(protectedHtml + "<p>`animae'</p>", text => { visible += text; return text; });
assert.equal(visible.trim(), "`animae'");
console.log('HTML prose quote tests passed.');
