// Finds an AI-quoted passage in the contract text.
// Models often change spacing, line breaks, quotation marks or dashes when they
// quote. This returns the passage exactly as it appears in the contract, so a
// saved quote is always verbatim contract text, or null when it is not there.

const QUOTE_MARKS = `"'“”„«»‘’‚‹›\``;
const DASHES = "-‐‑‒–—―";

function escape(ch: string): string {
  return /[.*+?^${}()|[\]\\/]/.test(ch) ? "\\" + ch : ch;
}

export function locateQuote(text: string, quote: string): string | null {
  const wanted = quote.trim();
  if (!wanted) return null;
  if (text.includes(wanted)) return wanted;
  // Very long quotes are almost never paraphrased whole; keep the pattern bounded.
  if (wanted.length > 4000) return null;
  let pattern = "";
  for (const ch of wanted.replace(/\s+/g, " ")) {
    if (ch === " ") pattern += "\\s+";
    else if (QUOTE_MARKS.includes(ch)) pattern += `[${escape(QUOTE_MARKS)}]`;
    else if (DASHES.includes(ch)) pattern += `[${DASHES}]`;
    else pattern += escape(ch);
  }
  const match = new RegExp(pattern, "u").exec(text);
  return match ? match[0] : null;
}
