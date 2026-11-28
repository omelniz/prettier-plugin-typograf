import type { Config, Plugin } from "prettier";
import * as plugin from "prettier-plugin-typograf";
import type { TypografOptions } from "prettier-plugin-typograf";

const registeredPlugin: Plugin = plugin;
const config = {
  plugins: [registeredPlugin],
  typografLocale: ["ru", "en-US"],
  typografEnableRule: ["common/punctuation/quote"],
  typografHtmlEntityType: "name",
  overrides: [{ files: "*.prose", options: { parser: "typograf" } }],
} satisfies Config & TypografOptions;

void config;

const invalid: TypografOptions = {
  // @ts-expect-error Entity choices are a closed set.
  typografHtmlEntityType: "invalid",
};
void invalid;
