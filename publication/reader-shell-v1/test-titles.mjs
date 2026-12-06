import assert from 'node:assert/strict';
import { normalizePageTitle, plainTitle, workTitles } from './titles.mjs';
for (const [id, work] of Object.entries(workTitles)) {
  const page = `<title>Groupoids and effective epimorphisms | ${work}</title><script data-notes-reader="${id}"></script>`;
  const normalized = normalizePageTitle(page);
  assert(normalized.includes(`<title>Groupoids and effective epimorphisms · ${work} · Animarium</title>`));
  assert.equal(normalizePageTitle(normalized), normalized);
  assert(normalizePageTitle(page, { landing: true }).includes(`<title>${work} · Animarium</title>`));
}
assert.equal(plainTitle(String.raw`$\omega$-Presentable $\infty$-categories and \(2\times 2\) matrices`), 'ω-Presentable ∞-categories and 2× 2 matrices');
assert.equal(plainTitle(String.raw`\Ff-operads and \Rr-cocartesian fibrations`), 'ℱ-operads and ℛ-cocartesian fibrations');
assert.equal(plainTitle('A &amp; B'), 'A &amp; B');
console.log('Page title tests passed for all five works.');
