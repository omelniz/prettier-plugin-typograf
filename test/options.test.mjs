import assert from "node:assert/strict";
import test from "node:test";
import { format } from "prettier";
import * as plugin from "../dist/index.mjs";

for (const parser of ["markdown", "typograf"]) {
  const run = (options = {}, source = '"Текст" - пример\n') =>
    format(source, { parser, plugins: [plugin], ...options });

  test(`${parser}: rule masks, enable overrides disable, no config leakage`, async () => {
    const disable = { typografDisableRule: ["*/punctuation/quote"] };
    assert.ok((await run(disable)).includes('"Текст"'));
    assert.ok(
      (
        await run({
          ...disable,
          typografEnableRule: ["common/punctuation/quote"],
        })
      ).includes("«Текст»"),
    );
    assert.ok((await run()).includes("«Текст»"));
    const results = await Promise.all([run(disable), run(), run(disable)]);
    assert.ok(results[0].includes('"Текст"'));
    assert.ok(results[1].includes("«Текст»"));
    assert.ok(results[2].includes('"Текст"'));
  });

  test(`${parser}: locale selection and validation`, async () => {
    assert.ok(
      (await run({ typografLocale: ["en-US"] }, '"Hello"\n')).includes(
        "“Hello”",
      ),
    );
    await assert.rejects(
      run({ typografLocale: ["invalid-locale"] }),
      /typografLocale.*supported locales/,
    );
    await assert.rejects(
      run({ typografLocale: [] }),
      /typografLocale.*supported locales/,
    );
    await assert.rejects(
      run({ typografDisableRule: "bad" }),
      /typografDisableRule/,
    );
    await assert.rejects(
      run({ typografEnableRule: [42] }),
      /typografEnableRule/,
    );
  });

  test(`${parser}: entity representations and validation`, async () => {
    for (const typografHtmlEntityType of ["default", "name", "digit", "js"]) {
      const options = { typografHtmlEntityType };
      const output = await run(options);
      assert.equal(await run(options, output), output, typografHtmlEntityType);
    }
    assert.ok(
      (await run({ typografHtmlEntityType: "name" })).includes("&nbsp;"),
    );
    assert.ok(
      (await run({ typografHtmlEntityType: "digit" })).includes("&#160;"),
    );
    assert.ok(
      (await run({ typografHtmlEntityType: "js" })).includes("\\u00a0"),
    );
    const onlyInvisible = await run({
      typografHtmlEntityType: "name",
      typografHtmlEntityOnlyInvisible: true,
    });
    assert.ok(onlyInvisible.includes("«Текст»"));
    assert.ok(onlyInvisible.includes("&nbsp;"));
    await assert.rejects(
      run({ typografHtmlEntityType: "invalid" }),
      /typografHtmlEntityType/,
    );
    await assert.rejects(
      run({ typografHtmlEntityOnlyInvisible: "bad" }),
      /typografHtmlEntityOnlyInvisible/,
    );
  });
}
