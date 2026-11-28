import assert from "node:assert/strict";
import test from "node:test";
import { format, getFileInfo, getSupportInfo } from "prettier";
import * as plugin from "../dist/index.mjs";

const formatText = (source, options = {}) =>
  format(source, { parser: "typograf", plugins: [plugin], ...options });

test("plain text: typography and idempotence", async () => {
  const result = await formatText('"Текст" - пример и т.д. Copyright (c) 2026');
  assert.ok(result.includes("«Текст»\u00a0— пример"));
  assert.ok(result.includes("©"));
  assert.equal(await formatText(result), result);
});

test("plain text: extensions infer the parser", async () => {
  for (const ext of ["txt", "text"]) {
    assert.equal(
      (await getFileInfo(`example.${ext}`, { plugins: [plugin] }))
        .inferredParser,
      "typograf",
    );
    assert.equal(
      await format('"Текст"', {
        filepath: `example.${ext}`,
        plugins: [plugin],
      }),
      "«Текст»\n",
    );
  }
  const info = await getSupportInfo({ plugins: [plugin] });
  assert.ok(info.languages.some((language) => language.name === "Plain Text"));
});

test("plain text: no Markdown parsing, escaping or printWidth wrapping", async () => {
  const input =
    '# "Заголовок"\n\n    "Строка"\n\n**Текст** и ["ссылка"](example.com)\n';
  const result = await formatText(input, { printWidth: 5 });
  assert.ok(result.startsWith("# «Заголовок»\n\n    «Строка»\n\n"));
  assert.ok(result.includes("**Текст**"));
  assert.ok(result.includes("example.com"));
  assert.equal(result.split("\n").length, input.split("\n").length);
  assert.equal(await formatText(result, { printWidth: 5 }), result);
});

test("plain text: HTML-looking text is prose, not a protected HTML code block", async () => {
  const result = await formatText('<code>"Текст" - пример</code>\n');
  assert.ok(result.includes("«Текст»\u00a0— пример"));
  assert.ok(result.includes("<code>"));
  assert.ok(result.includes("</code>"));
});

test("plain text: empty input and a single terminal newline", async () => {
  assert.equal(await formatText(""), "");
  assert.equal(await formatText("\n\n"), "");
  assert.equal(await formatText("Текст\n\n\n"), "Текст\n");
});

test("plain text: endOfLine handles LF, CRLF and CR", async () => {
  const source = "Первая\n\nВторая\n";
  assert.equal(await formatText(source, { endOfLine: "lf" }), source);
  assert.equal(
    await formatText(source, { endOfLine: "crlf" }),
    source.replaceAll("\n", "\r\n"),
  );
  assert.equal(
    await formatText(source, { endOfLine: "cr" }),
    source.replaceAll("\n", "\r"),
  );
  assert.equal(
    await formatText(source.replaceAll("\n", "\r\n"), { endOfLine: "auto" }),
    source.replaceAll("\n", "\r\n"),
  );
});
