// Pure helpers for showing evidence quotes inside the submitted source text.

export function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Split the source around every evidence quote. Matching uses one case-insensitive regex for both the
// split and the comparison, so a piece the split produced is always recognised as the same quote.
export function highlightSource(source, quotes) {
  if (!quotes.length) return [{ text: source, quote: null }]
  const pattern = new RegExp(`(${quotes.map(escapeRegExp).join('|')})`, 'i')
  return source
    .split(pattern)
    .filter(Boolean)
    .map((part) => {
      const match = quotes.find((q) => new RegExp(`^${escapeRegExp(q)}$`, 'i').test(part))
      return { text: part, quote: match ?? null }
    })
}
