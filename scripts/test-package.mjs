import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../", import.meta.url));
const directory = await mkdtemp(join(tmpdir(), "typograf-package-"));
const prettierVersion = process.env.PRETTIER_VERSION ?? "3.10.1";
const packageJson = JSON.parse(
  await readFile(join(root, "package.json"), "utf8"),
);
const npm = (args, cwd) =>
  exec("npm", args, { cwd, maxBuffer: 4 * 1024 * 1024 });

try {
  await npm(
    ["pack", "--ignore-scripts", "--pack-destination", directory],
    root,
  );
  // npm versions differ in their JSON shape and whether prepare logs are
  // included in stdout. Inspect the actual archive instead of parsing logs.
  const archives = (await readdir(directory)).filter((name) =>
    name.endsWith(".tgz"),
  );
  assert.equal(archives.length, 1);
  const archive = join(directory, archives[0]);
  const listing = await exec("tar", ["-tzf", archive]);
  const files = listing.stdout
    .trim()
    .split(/\r?\n/)
    .map((path) => path.replace(/^package\//, ""));
  assert.ok(files.includes("dist/index.mjs"));
  assert.ok(files.includes("dist/index.d.mts"));
  for (const path of files) {
    assert.match(path, /^(?:dist\/|README\.md$|LICENSE$|package\.json$)/);
  }

  async function verify(specifier, label) {
    const consumer = join(directory, label);
    await mkdir(consumer);
    await writeFile(
      join(consumer, "package.json"),
      JSON.stringify({
        name: `test-${label}`,
        private: true,
        type: "module",
        dependencies: {
          [packageJson.name]: specifier.startsWith("git+")
            ? specifier
            : pathToFileURL(specifier).href,
          prettier: prettierVersion,
        },
      }),
    );
    // Scripts are intentionally enabled: a Git dependency must build itself
    // through prepare, without using this checkout's dist or node_modules.
    await npm(
      [
        "install",
        "--no-audit",
        "--no-fund",
        ...(specifier.startsWith("git+") ? ["--allow-git=root"] : []),
      ],
      consumer,
    );
    await writeFile(
      join(consumer, "verify.mjs"),
      `
import assert from 'node:assert/strict';
import { format, getFileInfo } from 'prettier';
import * as plugin from '${packageJson.name}';
for (const extension of ['md', 'txt', 'text']) {
  const options = { filepath: 'example.' + extension, plugins: [plugin] };
  const output = await format('"Текст" - пример', options);
  assert.equal(output, '«Текст»\\u00a0— пример\\n');
  assert.equal(await format(output, options), output);
}
assert.equal((await getFileInfo('example.txt', { plugins: ['${packageJson.name}'] })).inferredParser, 'typograf');
assert.equal(await format('"Текст"', { parser: 'typograf', plugins: ['${packageJson.name}'], typografDisableRule: ['*/punctuation/quote'] }), '"Текст"\\n');
`,
    );
    await exec(process.execPath, [join(consumer, "verify.mjs")], {
      cwd: consumer,
    });
    const installedTests = join(
      consumer,
      "node_modules",
      packageJson.name,
      "test",
    );
    await cp(join(root, "test"), installedTests, { recursive: true });
    const tests = (await readdir(installedTests))
      .filter((name) => name.endsWith(".test.mjs"))
      .map((name) => join(installedTests, name));
    await exec(process.execPath, ["--test", ...tests], { cwd: consumer });
    await writeFile(
      join(consumer, "prettier.config.ts"),
      `
import type { Config } from 'prettier';
import type { TypografOptions } from '${packageJson.name}';
import * as plugin from '${packageJson.name}';
export default { plugins: [plugin], typografLocale: ['ru'], typografHtmlEntityType: 'name' } satisfies Config & TypografOptions;
`,
    );
    await exec(
      process.execPath,
      [
        join(root, "node_modules/typescript/bin/tsc"),
        "--noEmit",
        "--strict",
        "--module",
        "NodeNext",
        "--moduleResolution",
        "NodeNext",
        "--target",
        "ES2022",
        join(consumer, "prettier.config.ts"),
      ],
      { cwd: consumer },
    );
    await writeFile(
      join(consumer, ".prettierrc.json"),
      JSON.stringify({ plugins: [packageJson.name] }),
    );
    const file = join(consumer, "example.txt");
    await writeFile(file, '"Текст" - пример\n');
    const cli = join(consumer, "node_modules/prettier/bin/prettier.cjs");
    const config = join(consumer, ".prettierrc.json");
    await assert.rejects(
      exec(process.execPath, [cli, "--config", config, "--check", file], {
        cwd: consumer,
      }),
      (error) => error.code === 1,
    );
    await exec(process.execPath, [cli, "--config", config, "--write", file], {
      cwd: consumer,
    });
    await exec(process.execPath, [cli, "--config", config, "--check", file], {
      cwd: consumer,
    });
    console.log(
      `${label}: install, API, CLI and consumer TypeScript declarations passed (Prettier ${prettierVersion}).`,
    );
  }

  await verify(archive, "tarball");

  const gitSource = join(directory, "git-source");
  await mkdir(gitSource);
  for (const path of [
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "tsdown.config.ts",
    "src",
    "README.md",
    "LICENSE",
  ]) {
    await cp(join(root, path), join(gitSource, path), { recursive: true });
  }
  await exec("git", ["init", "--quiet", gitSource]);
  await exec("git", ["add", "."], { cwd: gitSource });
  await exec(
    "git",
    [
      "-c",
      "user.name=Package test",
      "-c",
      "user.email=test@localhost",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--quiet",
      "--no-verify",
      "-m",
      "Package fixture",
    ],
    { cwd: gitSource },
  );
  await exec(
    "git",
    ["-c", "tag.gpgSign=false", "tag", `v${packageJson.version}`],
    { cwd: gitSource },
  );
  await verify(
    `git+${pathToFileURL(gitSource).href}#v${packageJson.version}`,
    "git",
  );
} catch (error) {
  if (error.stdout) console.error(error.stdout);
  if (error.stderr) console.error(error.stderr);
  throw error;
} finally {
  await rm(directory, { recursive: true, force: true });
}
