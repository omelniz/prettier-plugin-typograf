import type Typograf from "typograf";

export type Range = readonly [start: number, end: number];

/** Some rules expose matches for earlier rules. Return a fixed point. */
export function typeset(tp: Typograf, source: string): string {
  for (let pass = 0; pass < 8; pass++) {
    const result = tp.execute(source);
    if (result === source) return result;
    source = result;
  }
  throw new Error("Typograf: rules did not converge after 8 passes.");
}

/** Only the supplied source ranges are prose; all gaps are opaque syntax. */
export function formatRanges(
  source: string,
  ranges: Range[],
  tp: Typograf,
): string {
  if (ranges.length === 0) return source;
  let marker = "typograf-mask";
  while (source.includes(marker)) marker += "x";
  const masks: { token: string; value: string }[] = [];
  function protect(value: string): string {
    if (!value) return "";
    const token = `<span data-${marker}="${masks.length}"></span>`;
    masks.push({ token, value });
    return token;
  }
  let cursor = 0;
  let input = "";
  for (const [from, to] of ranges) {
    input += protect(source.slice(cursor, from)) + source.slice(from, to);
    cursor = to;
  }
  input += protect(source.slice(cursor));
  // The wrapper preserves whitespace at the edges of source ranges.
  let output = typeset(tp, `<span>${input}</span>`);
  if (!output.startsWith("<span>") || !output.endsWith("</span>")) {
    throw new Error("Typograf: the prose protection wrapper was modified.");
  }
  output = output.slice(6, -7);
  for (const { token, value } of masks) {
    if (output.split(token).length !== 2) {
      throw new Error("Typograf: protected source markup was modified.");
    }
    output = output.replace(token, () => value);
  }
  return output;
}

/** Preserve literal escapes/entities and wikilinks in Markdown source. */
export function markdownTextRanges(source: string, offset = 0): Range[] {
  const ranges: Range[] = [];
  let cursor = 0;
  for (const match of source.matchAll(
    /\\[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]|&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);|\[\[[^\]\n]*\]\]/gi,
  )) {
    if (match.index > cursor)
      ranges.push([offset + cursor, offset + match.index]);
    cursor = match.index + match[0].length;
  }
  if (cursor < source.length)
    ranges.push([offset + cursor, offset + source.length]);
  return ranges;
}
