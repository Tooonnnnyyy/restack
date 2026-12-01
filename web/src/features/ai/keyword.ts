/**
 * [INPUT]: none
 * [OUTPUT]: provides tokenize() and createKeywordIndex(docs) -> search(query) with BM25 scores
 * [POS]: instant tier of web/src/features/ai. Answers before the local model has loaded, on devices that cannot run it,
 *        and is blended with semantic scores afterwards so exact words ("988", "ADHD") still win.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
const STOP = new Set(
  "a an and are as at be but by for from how i im i'm in is it me my of on or so that the this to was what when with you your can do don't dont feel feeling".split(" "),
);

export const tokenize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map((t) => (t.length > 4 ? t.replace(/(ing|ed|es|s)$/, "") : t));

export function createKeywordIndex<T>(docs: T[], text: (doc: T) => string) {
  const tokens = docs.map((d) => tokenize(text(d)));
  const avgLength = tokens.reduce((s, t) => s + t.length, 0) / Math.max(1, tokens.length);
  const docFreq = new Map<string, number>();
  for (const t of tokens) for (const term of new Set(t)) docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
  const k1 = 1.2;
  const b = 0.75;

  return function search(query: string) {
    const terms = tokenize(query);
    return docs
      .map((doc, i) => {
        const counts = new Map<string, number>();
        for (const t of tokens[i]) counts.set(t, (counts.get(t) ?? 0) + 1);
        let score = 0;
        for (const term of terms) {
          const tf = counts.get(term) ?? 0;
          if (!tf) continue;
          const df = docFreq.get(term) ?? 0;
          const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
          score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * tokens[i].length) / avgLength)));
        }
        return { doc, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
  };
}
