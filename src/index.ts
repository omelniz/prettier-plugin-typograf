import type { Plugin } from "prettier";
import { markdownParser } from "./markdown.js";
import { plainTextParser, plainTextPrinter } from "./plaintext.js";

export { options } from "./options.js";
export type { TypografOptions } from "./options.js";

export const languages: NonNullable<Plugin["languages"]> = [
  {
    name: "Plain Text",
    parsers: ["typograf"],
    extensions: [".txt", ".text"],
    vscodeLanguageIds: ["plaintext"],
  },
];

export const parsers: NonNullable<Plugin["parsers"]> = {
  markdown: markdownParser,
  typograf: plainTextParser,
};

export const printers: NonNullable<Plugin["printers"]> = {
  "typograf-text": plainTextPrinter,
};
