![Typograf — Prettier plugin](https://raw.githubusercontent.com/omelniz/prettier-plugin-typograf/main/assets/logo.png)

# prettier-plugin-typograf

A Prettier plugin that improves typography in **Markdown and plain text**, powered by [Typograf](https://github.com/typograf/typograf).

It fixes quotation marks, dashes, non-breaking spaces, copyright symbols, and other typographic details. Russian and US English are enabled by default; locales and rules are configurable.

```text
Before: "Текст" - пример. Copyright (c) 2026
After:  «Текст» — пример. Copyright © 2026
```

The space before the em dash in this example is a non-breaking space (U+00A0).

## Installation

Requires **Node.js 22.18+** and **Prettier 3.7+ within major version 3**. This package is ESM.

Install the plugin and Prettier:

```sh
npm install --save-dev prettier prettier-plugin-typograf
```

Alternatively, install a tagged release directly from GitHub:

```sh
npm install --save-dev prettier github:omelniz/prettier-plugin-typograf#v0.1.0
```

With npm 12+, add `--allow-git=root` to this Git install command. npm 12 disables Git dependencies by default; see [npm's Git dependency policy](https://docs.npmjs.com/cli/install/#allow-git). This is not required for registry installs.

Git installs run `prepare` to build the plugin and install its development tools. Building requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0`. The npm release contains ready-to-use JavaScript and TypeScript declarations.

Add the plugin to your Prettier configuration, for example `.prettierrc.json`:

```json
{
  "plugins": ["prettier-plugin-typograf"],
  "typografLocale": ["ru", "en-US"]
}
```

Prettier requires an explicit plugin entry. There is no separate `.typograf.json` file.

## Formatting files

```sh
npx prettier --write "**/*.{md,txt,text}"
npx prettier --check "**/*.{md,txt,text}"
printf '"Hello"\n' | npx prettier --plugin prettier-plugin-typograf --parser typograf --typograf-locale en-US
```

- **Markdown** uses the `markdown` parser and Prettier's existing Markdown printer. Typography applies to headings, paragraphs, list items, table cells, link labels, and HTML prose.
- **Plain text** uses the `typograf` parser, automatically selected for `.txt` and `.text`. It processes each line as text, preserves indentation and line structure, and does not interpret Markdown or wrap to `printWidth`. `endOfLine` controls line endings; nonempty output ends with one newline. Existing blank lines inside the document remain.

For other extensions or extensionless files, select the plain-text parser explicitly:

```json
{
  "plugins": ["prettier-plugin-typograf"],
  "overrides": [
    {
      "files": ["*.prose", "COPY"],
      "options": {
        "parser": "typograf",
        "typografLocale": ["en-US"]
      }
    }
  ]
}
```

Plain-text input has no Markdown code fences, escapes, ignore comments, or protected HTML blocks: those characters are part of the text. Typograf rules can change punctuation and spacing; this is not a byte-preserving pass-through formatter.

## Options

All options work in Prettier config files, overrides, and the JavaScript API. Array options accept repeated CLI flags, for example `--typograf-locale ru --typograf-locale en-US`.

| Option                            | Type                                     | Default           | Purpose                                                                              |
| --------------------------------- | ---------------------------------------- | ----------------- | ------------------------------------------------------------------------------------ |
| `typografLocale`                  | `string[]`                               | `["ru", "en-US"]` | Supported Typograf locales in priority order; must not be empty.                     |
| `typografDisableRule`             | `string[]`                               | `[]`              | Rule names or wildcard masks to disable.                                             |
| `typografEnableRule`              | `string[]`                               | `[]`              | Rule names or wildcard masks to enable after disabling rules.                        |
| `typografHtmlEntityType`          | `"default" \| "name" \| "digit" \| "js"` | `"default"`       | Unicode characters, named entities, numeric entities, or JavaScript Unicode escapes. |
| `typografHtmlEntityOnlyInvisible` | `boolean`                                | `false`           | Encode only invisible characters when using an entity representation.                |

For example, keep straight quotation marks while retaining other typography:

```json
{
  "plugins": ["prettier-plugin-typograf"],
  "typografDisableRule": ["*/punctuation/quote"]
}
```

See Typograf's [rule list](https://github.com/typograf/typograf/blob/dev/docs/RULES.ru.md), [locale documentation](https://github.com/typograf/typograf/blob/dev/docs/api_localization.md), and [entity formats](https://github.com/typograf/typograf/blob/dev/docs/api_entities.md).

## JavaScript and TypeScript

```ts
import { format } from "prettier";
import * as typograf from "prettier-plugin-typograf";
import type { TypografOptions } from "prettier-plugin-typograf";

const options = {
  parser: "typograf",
  plugins: [typograf],
  typografLocale: ["ru"],
} satisfies TypografOptions;

const output = await format('"Текст" - пример', options);
```

For typed Prettier config files, use `satisfies Config & TypografOptions`, importing `Config` from `prettier`. Options are exported as a type rather than globally augmenting Prettier's types.

## Protected content and limitations

In Markdown, the plugin preserves code blocks and inline code, frontmatter, link destinations and titles, images, autolinks, literal escapes/entities, wikilinks, HTML attributes and comments, and verbatim HTML content such as `code`, `pre`, `script`, and `style`. It respects `prettier-ignore` and range ignore comments. Prettier itself may still reformat supported embedded code according to its normal options.

Typographic rules run until stable, with a limit of eight passes. Invalid locales, nonconverging rules, or rules that damage the protection markers cause an error. HTML-rewriting rules such as `common/html/stripTags`, `common/html/escape`, and broad `"*"` enable masks may be incompatible with source protection; prefer individual typography rules.

MDX and programming-language source strings are not typographed. Only the `markdown` parser is wrapped. Plugins overriding that same parser are order-dependent: this plugin must be last to take effect, and their transformations are not automatically composed.

## Development and release

```sh
npm ci
npm run check
npm run test:package
```

Builds use [tsdown](https://tsdown.dev/). `npm run check` validates TypeScript, formatting, tests, and package exports with publint. `npm run test:package` requires registry access: it installs the packed archive and a temporary Git source snapshot into clean projects, then checks the API, CLI, and consumer types. It does not commit or publish this repository.

CI tests Node.js 22/24 with Prettier 3.7.0/3.10.1. To release, run the checks, review `npm pack --dry-run`, commit the source, create and push `v0.1.0`, then run `npm publish` from an authorized npm account. Publishing runs the checks again. Neither GitHub push nor npm publication happens automatically.

## License

[MIT](LICENSE). Typograf and parse5 are separate dependencies with their own licenses.
