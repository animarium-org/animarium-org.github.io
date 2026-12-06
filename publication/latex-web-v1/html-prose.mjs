// Visit rendered prose only. Keep attributes, URLs, literal code and TeX/MathML
// byte-for-byte intact, including primes and backticks inside mathematics.
export function mapHtmlProse(html, transform) {
  const tokens = /<!--[\s\S]*?-->|<(script|style|pre|code|textarea|samp|kbd|tt)\b[^>]*>[\s\S]*?<\/\1\s*>|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|(?<!\\)\$(?:\\.|[^$])*?(?<!\\)\$|\\verb\*?([^\w\s])[\s\S]*?\2|\\begin\{(verbatim\*?|lstlisting|minted)\}[\s\S]*?\\end\{\3\}|\\begin\s*\{((?:equation|align|alignat|aligned|alignedat|flalign|gather|gathered|multline|eqnarray|math|displaymath|split|cases|array|matrix|pmatrix|bmatrix|vmatrix|smallmatrix|subequations|CD)\*?)\}[\s\S]*?\\end\s*\{\4\}|(?:https?:\/\/|mailto:|www\.)[^\s<>]+|<\/?[A-Za-z][^>]*>|<![^>]*>/gi;
  const stack = [];
  let result = '', offset = 0;
  for (const match of html.matchAll(tokens)) {
    const text = html.slice(offset, match.index);
    result += stack.some(item => item.protected) ? text : transform(text);
    const token = match[0];
    result += token;
    const tag = token.match(/^<(\/)?([a-z][\w:-]*)\b[^>]*>$/i);
    if (tag) {
      const name = tag[2].toLowerCase();
      if (tag[1]) {
        const index = stack.findLastIndex(item => item.name === name);
        if (index >= 0) stack.length = index;
      } else if (!/\/$/.test(token.slice(0, -1)) && !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(name)) {
        stack.push({ name, protected: name === 'math' || /\bclass\s*=\s*["'][^"']*\b(?:math|math-inline|math-display|verbatim|lstlisting)\b/i.test(token) });
      }
    }
    offset = match.index + token.length;
  }
  const tail = html.slice(offset);
  return result + (stack.some(item => item.protected) ? tail : transform(tail));
}

export function normalizeTexQuotes(html) {
  return mapHtmlProse(html, text => text.replace(/``|''/g, '&quot;').replace(/`/g, "'"));
}
