import {
  Tokenizer,
  TokenizerMode,
  type Token,
  type TokenHandler,
} from "parse5";
import type { Range } from "./typography.js";

const verbatimTags = new Set([
  "code",
  "pre",
  "script",
  "style",
  "kbd",
  "samp",
  "textarea",
  "math",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
]);
const rawTextTags = new Set(["style", "xmp", "iframe", "noembed", "noframes"]);
const blockTags = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "br",
  "caption",
  "dd",
  "details",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "section",
  "summary",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "ul",
]);

/**
 * Token locations preserve the original HTML, including attribute spelling.
 * Tokenization also handles tags ignored/reparented by an HTML tree builder.
 * Never expose attribute values, comments, or verbatim content to Typograf.
 */
export function htmlTextRanges(source: string, boundaries?: number[]): Range[] {
  const ranges: Range[] = [];
  const stack: string[] = [];
  function text(token: Token.CharacterToken): void {
    if (stack.length || !token.location) return;
    const from = token.location.startOffset;
    const to = token.location.endOffset;
    const previous = ranges.at(-1);
    if (previous && previous[1] === from) {
      ranges[ranges.length - 1] = [previous[0], to];
    } else ranges.push([from, to]);
  }
  const handler: TokenHandler = {
    onCharacter: text,
    onWhitespaceCharacter: text,
    onNullCharacter: text,
    onComment() {},
    onDoctype() {},
    onEof() {},
    onStartTag(token) {
      const tag = token.tagName;
      if (blockTags.has(tag) && token.location) {
        boundaries?.push(token.location.startOffset, token.location.endOffset);
      }
      if (verbatimTags.has(tag) && !token.selfClosing) stack.push(tag);
      if (tag === "script") tokenizer.state = TokenizerMode.SCRIPT_DATA;
      else if (rawTextTags.has(tag)) tokenizer.state = TokenizerMode.RAWTEXT;
      else if (tag === "textarea" || tag === "title")
        tokenizer.state = TokenizerMode.RCDATA;
      else if (tag === "plaintext") tokenizer.state = TokenizerMode.PLAINTEXT;
    },
    onEndTag(token) {
      if (blockTags.has(token.tagName) && token.location) {
        boundaries?.push(token.location.startOffset, token.location.endOffset);
      }
      const index = stack.lastIndexOf(token.tagName);
      if (index !== -1) stack.splice(index);
    },
  };
  const tokenizer = new Tokenizer({ sourceCodeLocationInfo: true }, handler);
  tokenizer.write(source, true);
  return ranges;
}

export function intersectRanges(left: Range[], right: Range[]): Range[] {
  const result: Range[] = [];
  let index = 0;
  for (const [from, to] of left) {
    while (right[index] && right[index]![1] <= from) index++;
    for (let next = index; next < right.length; next++) {
      const range = right[next]!;
      if (range[0] >= to) break;
      const start = Math.max(from, range[0]);
      const end = Math.min(to, range[1]);
      if (start < end) result.push([start, end]);
    }
  }
  return result;
}
