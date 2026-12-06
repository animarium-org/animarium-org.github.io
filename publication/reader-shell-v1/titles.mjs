export const workTitles = {
  'synthetic-category-theory': 'Synthetic Category Theory',
  'stable-homotopy-higher-algebra': 'Stable Homotopy Theory and Higher Algebra',
  'topos-theory': 'Lectures on Topos Theory',
  'efimov-k-theory': 'Efimov K-theory',
  gestalten: 'Gestalten',
};

export function plainTitle(value) {
  const symbols = { infty: '∞', pi: 'π', omega: 'ω', alpha: 'α', beta: 'β', kappa: 'κ', aleph: 'ℵ', times: '×', Ff: 'ℱ', Rr: 'ℛ' };
  return value.replace(/<[^>]*>/g, '')
    .replace(/\\[()[\]]|\$/g, '')
    .replace(/\\(?:text|textrm|textbf|emph|mathrm|mathbf|mathcal|mathbb|operatorname)\s*/g, '')
    .replace(/\\([A-Za-z]+)/g, (_, name) => symbols[name] ?? name)
    .replace(/\\([&,;!%_#])/g, (_, character) => /[,;!]/.test(character) ? ' ' : character)
    .replace(/[{}]/g, '').replace(/~/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizePageTitle(html, { landing = false } = {}) {
  const workId = html.match(/\bdata-notes-reader="([^"]+)"/)?.[1];
  const work = workTitles[workId];
  if (!work) return html;
  return html.replace(/<title>([\s\S]*?)<\/title>/i, (_, oldTitle) => {
    let title = oldTitle.replace(/(?: · Animarium)+$/, '');
    for (const suffix of [work, 'Web edition', 'Bastiaan Cnossen']) {
      for (const separator of [' | ', ' · ']) {
        if (title.endsWith(separator + suffix)) title = title.slice(0, -(separator + suffix).length);
      }
    }
    return `<title>${landing ? work : `${plainTitle(title)} · ${work}`} · Animarium</title>`;
  });
}
