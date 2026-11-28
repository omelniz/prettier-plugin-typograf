import type { Nodes, Root } from "mdast";
import type { Parser, ParserOptions } from "prettier";
import { parsers as markdownParsers } from "prettier/plugins/markdown";
import type Typograf from "typograf";
import { htmlTextRanges, intersectRanges } from "./html.js";
import { createTypograf, type TypografOptions } from "./options.js";
import { formatRanges, markdownTextRanges, type Range } from "./typography.js";

function start(node: Nodes): number {
  const offset = node.position?.start.offset;
  if (offset === undefined)
    throw new Error("Typograf: missing Markdown source position.");
  return offset;
}
function end(node: Nodes): number {
  const offset = node.position?.end.offset;
  if (offset === undefined)
    throw new Error("Typograf: missing Markdown source position.");
  return offset;
}

function formatInline(node: Nodes, source: string, tp: Typograf): string {
  const base = start(node);
  const original = source.slice(base, end(node));
  const ranges: Range[] = [];
  function collect(current: Nodes): void {
    if (
      ["html", "image", "imageReference", "inlineCode"].includes(current.type)
    )
      return;
    if (
      current.type === "link" &&
      (source[start(current)] === "<" ||
        current.children.every(
          (child) => child.type === "text" && child.value === current.url,
        ))
    )
      return;
    if (current.type === "text") {
      ranges.push(
        ...markdownTextRanges(
          source.slice(start(current), end(current)),
          start(current) - base,
        ),
      );
    } else if ("children" in current) current.children.forEach(collect);
  }
  collect(node);
  return formatRanges(
    original,
    intersectRanges(ranges, htmlTextRanges(original)),
    tp,
  );
}

function formatHtml(source: string, tp: Typograf): string {
  const boundaries = [0, source.length];
  const ranges = htmlTextRanges(source, boundaries).flatMap(([from, to]) =>
    markdownTextRanges(source.slice(from, to), from),
  );
  // Block tags separate sentences. Masking them as inline spans would join
  // adjacent quote contexts, e.g. </td><td>"next quotation".
  const sorted = [...new Set(boundaries)].sort((a, b) => a - b);
  let result = "";
  for (let index = 1; index < sorted.length; index++) {
    const from = sorted[index - 1]!;
    const to = sorted[index]!;
    const prose = intersectRanges([[from, to]], ranges).map(
      ([start, end]) => [start - from, end - from] as const,
    );
    result += formatRanges(source.slice(from, to), prose, tp);
  }
  return result;
}

async function preprocess(
  source: string,
  options: ParserOptions & TypografOptions & { parentParser?: string },
): Promise<string> {
  if (options.parentParser) return source;
  const tp = createTypograf(options);
  const ast = (await markdownParsers.markdown.parse(source, options)) as Root;
  const edits: { from: number; to: number; value: string }[] = [];
  function visit(parent: Nodes): void {
    if (!("children" in parent)) return;
    let ignoreNext = false;
    let ignoreRange = false;
    for (const node of parent.children) {
      if (
        node.type === "html" &&
        /<!--\s*prettier-ignore(?:-start|-end)?\s*-->/.test(node.value)
      ) {
        if (node.value.includes("prettier-ignore-start")) ignoreRange = true;
        else if (node.value.includes("prettier-ignore-end"))
          ignoreRange = false;
        else ignoreNext = true;
        continue;
      }
      if (ignoreRange) continue;
      if (ignoreNext) {
        ignoreNext = false;
        continue;
      }
      if (["paragraph", "heading", "tableCell"].includes(node.type)) {
        edits.push({
          from: start(node),
          to: end(node),
          value: formatInline(node, source, tp),
        });
      } else if (node.type === "html") {
        const original = source.slice(start(node), end(node));
        edits.push({
          from: start(node),
          to: end(node),
          value: formatHtml(original, tp),
        });
      } else visit(node);
    }
  }
  visit(ast);
  for (const { from, to, value } of edits.sort((a, b) => b.from - a.from)) {
    source = source.slice(0, from) + value + source.slice(to);
  }
  return source;
}

export const markdownParser: Parser = {
  ...markdownParsers.markdown,
  preprocess,
};
