import { doc, type Parser, type Printer } from "prettier";
import { createTypograf, type TypografOptions } from "./options.js";
import { formatRanges, type Range } from "./typography.js";

interface PlainText {
  type: "typograf-text";
  source: string;
  value: string;
}

export const plainTextParser: Parser<PlainText> = {
  astFormat: "typograf-text",
  parse(
    source: string,
    options: TypografOptions & { parentParser?: string },
  ): PlainText {
    // Prettier can infer this language inside ```text fences. Such fences are
    // code in Markdown/MDX, so never typeset an embedded plain-text document.
    if (options.parentParser)
      return {
        type: "typograf-text",
        source,
        value: source.replace(/\n+$/u, ""),
      };
    const tp = createTypograf(options);
    // Preserve line structure and indentation. Markup-looking text is literal,
    // so Typograf must not interpret '<', '>' or '&' as HTML syntax/entities.
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    const value = lines
      .map((line) => {
        const ranges: Range[] = [];
        const from = line.match(/^\s*/u)![0].length;
        const to = line.trimEnd().length;
        const prose = line.slice(from, to);
        let cursor = 0;
        // Entity-looking sequences remain literal as a whole. This also keeps
        // Typograf's own entity output stable on subsequent formatting runs.
        for (const match of prose.matchAll(
          /&(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);|[<>&]/gi,
        )) {
          if (cursor < match.index)
            ranges.push([from + cursor, from + match.index]);
          cursor = match.index + match[0].length;
        }
        if (cursor < prose.length) ranges.push([from + cursor, to]);
        return formatRanges(line, ranges, tp);
      })
      .join("\n")
      .replace(/\n+$/u, "");
    return { type: "typograf-text", source, value };
  },
  locStart: () => 0,
  locEnd: (node) => node.source.length,
};

export const plainTextPrinter: Printer<PlainText> = {
  print(path) {
    const { value } = path.node;
    if (!value) return "";
    return [
      doc.builders.join(doc.builders.literalline, value.split("\n")),
      doc.builders.hardline,
    ];
  },
};
