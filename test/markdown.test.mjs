import assert from "node:assert/strict";
import test from "node:test";
import { format } from "prettier";
import * as plugin from "../dist/index.mjs";

const formatMarkdown = (source, options = {}) =>
  format(source, {
    parser: "markdown",
    plugins: [plugin],
    proseWrap: "never",
    ...options,
  });

test("Russian typography, inline context, headings, lists and table cells", async () => {
  const output = await formatMarkdown(
    '# "Заголовок" - пример\n\n"**Важный** текст" - пример\n\n- "Пункт" - пример\n\n| Столбец |\n| --- |\n| "Текст" - пример |\n',
  );
  assert.ok(output.includes("# «Заголовок»\u00a0— пример"));
  assert.ok(output.includes("«**Важный** текст»\u00a0— пример"));
  assert.ok(output.includes("- «Пункт»\u00a0— пример"));
  assert.ok(output.includes("«Текст»\u00a0— пример"));
  assert.equal(await formatMarkdown(output), output);
});

test("English locale is enabled", async () => {
  // Russian is the primary locale; rules specific to en-US also run.
  const output = await formatMarkdown("Copyright (c) 2026\n");
  assert.ok(output.includes("©"));
});

test("default rules converge in a single formatting invocation", async () => {
  const output = await formatMarkdown(
    "Примеры и т.д. Следующий пример: 8..15%.\n",
  );
  assert.equal(await formatMarkdown(output), output);
});

test("code, front matter, link destinations, titles and image paths stay literal", async () => {
  const source =
    '---\ntitle: "Заголовок - пример"\nslug: /a--b\n---\n\n`"код" - пример`\n\n```text\n"код" - пример\n```\n\n    "код" - пример\n\n["ссылка"](https://example.com/a--b "a - b")\n\n![a - b](images/a--b.png "a - b")\n\n<https://example.com/a--b>\n\n[https://example.com/a--b](https://example.com/a--b)\n';
  const output = await formatMarkdown(source);
  for (const fragment of [
    'title: "Заголовок - пример"',
    "slug: /a--b",
    '`"код" - пример`',
    '```text\n"код" - пример\n```',
    'https://example.com/a--b "a - b"',
    '![a - b](images/a--b.png "a - b")',
    "<https://example.com/a--b>",
    "[https://example.com/a--b](https://example.com/a--b)",
  ]) {
    assert.ok(output.includes(fragment), fragment);
  }
  assert.ok(output.includes("[«ссылка»]"));
  // Prettier may rewrite an indented code block as a fenced block.
  assert.equal((output.match(/"код" - пример/g) ?? []).length, 3);
});

test("HTML tables are processed while attributes, comments and verbatim tags are protected", async () => {
  const tags = [
    "code",
    "pre",
    "script",
    "style",
    "kbd",
    "samp",
    "textarea",
    "math",
  ];
  const protectedHtml = tags
    .map((tag) => `<${tag}>"код" - пример</${tag}>`)
    .join("");
  const html = `<table><tr><td title="a - b" data-value="&quot;test&quot;">"Текст" - пример<!-- "комментарий" - пример -->${protectedHtml}</td></tr></table>`;
  const output = await formatMarkdown(`${html}\n`);
  assert.ok(output.includes('title="a - b" data-value="&quot;test&quot;"'));
  assert.ok(output.includes("«Текст»\u00a0— пример"));
  assert.ok(output.includes('<!-- "комментарий" - пример -->'));
  assert.ok(output.includes(protectedHtml));
  assert.equal(await formatMarkdown(output), output);
});

test("inline HTML code is protected and inline HTML emphasis retains quote context", async () => {
  const output = await formatMarkdown(
    'До <code>"код" - пример</code> после. "<em>Текст</em>" - пример.\n',
  );
  assert.ok(output.includes('<code>"код" - пример</code>'));
  assert.ok(output.includes("«<em>Текст</em>»\u00a0— пример"));
});

test("Markdown escapes, entities, reference destinations and wikilinks are protected", async () => {
  const source =
    '\\*текст\\* и &copy; [[a - b]]\n\n["ссылка"][id]\n\n[id]: https://example.com/a--b "a - b"\n';
  const output = await formatMarkdown(source);
  for (const literal of [
    "\\*текст\\*",
    "&copy;",
    "[[a - b]]",
    '[id]: https://example.com/a--b "a - b"',
  ])
    assert.ok(output.includes(literal), literal);
  assert.ok(output.includes("[«ссылка»][id]"));
});

test("prettier-ignore and range ignores suppress typography", async () => {
  const output = await formatMarkdown(
    '<!-- prettier-ignore -->\n"Текст"   - пример\n\n<!-- prettier-ignore-start -->\n\n"Диапазон"   - пример\n\n<!-- prettier-ignore-end -->\n\n"Обычный" - пример\n',
  );
  assert.ok(output.includes('"Текст"   - пример'));
  assert.ok(output.includes('"Диапазон"   - пример'));
  assert.ok(output.includes("«Обычный»\u00a0— пример"));
});

test("MDX parser is unchanged", async () => {
  const output = await format(
    'export const x = "a - b";\n\n# "Текст" - пример\n',
    { parser: "mdx", plugins: [plugin] },
  );
  assert.ok(output.includes('# "Текст" - пример'));
});

test("HTML attributes containing > remain literal and prose quotes stay paired", async () => {
  const source =
    '<div title="a > b - c" data-value="&quot;a > b&quot;">"Текст" - пример</div>\n';
  const output = await formatMarkdown(source);
  assert.equal(
    output,
    '<div title="a > b - c" data-value="&quot;a > b&quot;">«Текст»\u00a0— пример</div>\n',
  );
  assert.equal(await formatMarkdown(output), output);
});

test("HTML token locations handle table text, nested tags and mixed-case verbatim tags", async () => {
  const source =
    '<table>"До"<tr><td title="a > b - c">"<em>Текст</em>" - пример</td></tr>"После"</table>\n\nДо <CODE title="a > b">"код" - пример</CODE> после.\n';
  const output = await formatMarkdown(source);
  assert.ok(output.includes('title="a > b - c"'));
  assert.ok(output.includes("«<em>Текст</em>»\u00a0— пример"));
  assert.ok(output.includes('<CODE title="a > b">"код" - пример</CODE>'));
  assert.equal(await formatMarkdown(output), output);
});

test("raw script/style content and entities survive even with misleading tag characters", async () => {
  const source =
    '<div><script>const example = "<code>"; const label = "код - пример";</script><style>a::before { content: "код - пример"; }</style><textarea title="a > b">"код" - пример</textarea><p>"Текст" &copy; - пример</p><!-- "комментарий" - пример --></div>\n';
  const output = await formatMarkdown(source);
  for (const fragment of [
    '<script>const example = "<code>"; const label = "код - пример";</script>',
    '<style>a::before { content: "код - пример"; }</style>',
    '<textarea title="a > b">"код" - пример</textarea>',
    '<!-- "комментарий" - пример -->',
    "&copy;",
    "«Текст»",
  ])
    assert.ok(output.includes(fragment), fragment);
  assert.equal(await formatMarkdown(output), output);
});

test("HTML attribute rules cannot opt out of syntax protection", async () => {
  const source = '<div title="a > b - c" alt="a - b">"Текст" - пример</div>\n';
  const output = await formatMarkdown(source, {
    typografEnableRule: ["common/html/processingAttrs"],
  });
  assert.ok(output.includes('title="a > b - c" alt="a - b"'));
});

test("rules that destroy protection fail rather than return damaged Markdown", async () => {
  await assert.rejects(
    formatMarkdown('"Текст" - пример\n', {
      typografEnableRule: ["common/html/stripTags"],
    }),
    /Typograf:.*protection.*modified/,
  );
});

test("Markdown and plain-text code fences are never typeset", async () => {
  for (const language of ["md", "markdown", "txt", "text", "typograf"]) {
    const source = "```" + language + '\n"код" - пример\n```\n';
    const output = await formatMarkdown(source);
    assert.ok(output.includes('"код" - пример'), language);
    assert.equal(await formatMarkdown(output), output);
  }
});
