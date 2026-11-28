import type { Options, SupportOptions } from "prettier";
import Typograf from "typograf";

/** Prettier options accepted by this plugin, in config files and the JS API. */
export interface TypografOptions extends Options {
  typografLocale?: string[];
  typografEnableRule?: string[];
  typografDisableRule?: string[];
  typografHtmlEntityType?: "default" | "name" | "digit" | "js";
  typografHtmlEntityOnlyInvisible?: boolean;
}

export const options: SupportOptions = {
  typografLocale: {
    category: "Typograf",
    type: "string",
    array: true,
    default: [{ value: ["ru", "en-US"] }],
    description: "Typograf locales, in priority order (e.g. ru, en-US).",
  },
  typografEnableRule: {
    category: "Typograf",
    type: "string",
    array: true,
    default: [{ value: [] }],
    description:
      "Enable Typograf rule names or wildcard masks, after disabling rules.",
  },
  typografDisableRule: {
    category: "Typograf",
    type: "string",
    array: true,
    default: [{ value: [] }],
    description: "Disable Typograf rule names or wildcard masks.",
  },
  typografHtmlEntityType: {
    category: "Typograf",
    type: "choice",
    default: "default",
    description: "Representation of characters produced by Typograf.",
    choices: [
      { value: "default", description: "Unicode characters." },
      { value: "name", description: "Named HTML entities." },
      { value: "digit", description: "Numeric HTML entities." },
      { value: "js", description: "JavaScript Unicode escapes." },
    ],
  },
  typografHtmlEntityOnlyInvisible: {
    category: "Typograf",
    type: "boolean",
    default: false,
    description:
      "Encode only invisible characters when an entity format is selected.",
  },
};

function stringArray(value: unknown, name: string): asserts value is string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new TypeError(`Typograf: ${name} must be an array of strings.`);
  }
}

export function createTypograf(config: TypografOptions): Typograf {
  const locale = config.typografLocale ?? ["ru", "en-US"];
  const enable = config.typografEnableRule ?? [];
  const disable = config.typografDisableRule ?? [];
  stringArray(locale, "typografLocale");
  stringArray(enable, "typografEnableRule");
  stringArray(disable, "typografDisableRule");
  if (locale.length === 0 || locale.some((item) => !Typograf.hasLocale(item))) {
    throw new TypeError(
      `Typograf: typografLocale must contain supported locales: ${Typograf.getLocales().join(", ")}.`,
    );
  }
  const type = config.typografHtmlEntityType ?? "default";
  if (!["default", "name", "digit", "js"].includes(type)) {
    throw new TypeError("Typograf: invalid typografHtmlEntityType.");
  }
  const onlyInvisible = config.typografHtmlEntityOnlyInvisible ?? false;
  if (typeof onlyInvisible !== "boolean") {
    throw new TypeError(
      "Typograf: typografHtmlEntityOnlyInvisible must be a boolean.",
    );
  }
  const tp = new Typograf({
    locale,
    htmlEntity: { type, onlyInvisible },
    // Attributes are configuration/identifiers, not prose. Source masking is
    // still required: Typograf's HTML scanner does not handle every valid tag.
    ruleFilter: (rule) => !rule.htmlAttrs,
  });
  tp.disableRule(disable);
  tp.enableRule(enable);
  return tp;
}
