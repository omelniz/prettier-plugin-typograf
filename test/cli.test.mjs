import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import test from "node:test";

const run = promisify(execFile);
const cli = fileURLToPath(import.meta.resolve("prettier/bin/prettier.cjs"));
const pluginPath = fileURLToPath(new URL("../dist/index.mjs", import.meta.url));

test("CLI: inferred formats, check/write, config overrides, paths with spaces and stdin", async () => {
  const directory = await mkdtemp(join(tmpdir(), "typograf-cli-"));
  try {
    const config = join(directory, ".prettierrc.json");
    await writeFile(
      config,
      JSON.stringify({
        plugins: [pluginPath],
        typografLocale: ["ru", "en-US"],
        overrides: [
          { files: "*.prose", options: { parser: "typograf" } },
          {
            files: "literal.txt",
            options: { typografDisableRule: ["*/punctuation/quote"] },
          },
        ],
      }),
    );
    const args = [cli, "--config", config];
    for (const filename of [
      "Проверка с пробелами.md",
      "example.txt",
      "example.text",
      "example.prose",
    ]) {
      const file = join(directory, filename);
      const original = '"Текст" - пример\n';
      await writeFile(file, original);
      await assert.rejects(
        run(process.execPath, [...args, "--check", file], { cwd: directory }),
        (error) => error.code === 1,
      );
      assert.equal(await readFile(file, "utf8"), original);
      await run(process.execPath, [...args, "--write", file], {
        cwd: directory,
      });
      assert.equal(await readFile(file, "utf8"), "«Текст»\u00a0— пример\n");
      await run(process.execPath, [...args, "--check", file], {
        cwd: directory,
      });
    }
    const literal = join(directory, "literal.txt");
    await writeFile(literal, '"Текст" - пример\n');
    await run(process.execPath, [...args, "--write", literal], {
      cwd: directory,
    });
    assert.ok((await readFile(literal, "utf8")).includes('"Текст"'));

    const { stdout } = await run(
      process.execPath,
      [cli, "--plugin", pluginPath, "--help"],
      { cwd: directory },
    );
    assert.ok(stdout.includes("--typograf-locale"));

    const child = execFile(
      process.execPath,
      [
        cli,
        "--plugin",
        pluginPath,
        "--parser",
        "typograf",
        "--typograf-locale",
        "en-US",
        "--no-config",
      ],
      { cwd: directory },
    );
    const output = new Promise((resolve, reject) => {
      let result = "";
      let errors = "";
      child.stdout.on("data", (chunk) => {
        result += chunk;
      });
      child.stderr.on("data", (chunk) => {
        errors += chunk;
      });
      child.on("error", reject);
      child.on("close", (code) =>
        code === 0 ? resolve(result) : reject(new Error(errors)),
      );
    });
    child.stdin.end('"Hello"\n');
    assert.equal(await output, "“Hello”\n");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
