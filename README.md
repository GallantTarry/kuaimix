# kuaimix

[English](README.md) | [简体中文](README.zh-CN.md)

Pack an entire codebase into a single, complete, AI-ready **`kuaimix.xml`** right inside your project root with two letters (`km`).

Zero runtime dependencies, flat single-file architecture, full TypeScript declarations (`kuaimix.d.ts`), and a minified bundle (`kuaimix.min.js`). Inspired by [Repomix](https://github.com/yamadashy/repomix), stripped down to the fastest possible workflow for feeding full repositories to LLMs without missing a single source file.

---

## Features

- **Two-Letter Overwrite Workflow (`km`)**: Run `km` in any project root to generate or overwrite `./kuaimix.xml` immediately — grab it straight from your IDE file tree and drag it into your AI chat.
- **Complete, XML-Safe Output**: Includes a structured `<summary>`, a full `<directory_structure>` (with binary/non-UTF-8/oversized annotations), and `CDATA`-wrapped `<files>` blocks with line numbers and per-file token counts so source code containing XML tags never breaks boundaries.
- **Zero Runtime Dependencies**: Built purely with the Node.js 18.18+ standard library (`dependencies: {}`).
- **Git-Aware, Noise-Free & Secret-Safe**: Uses `git ls-files` to respect `.gitignore` natively, still enforces default ignored directories (`node_modules`, `dist`, `.venv`, etc.) even without `.gitignore`, skips lockfiles, minified bundles, binary assets, and sensitive credentials (`.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa`, `id_ed25519` — while keeping `.env.example`, `.env.sample`, and `.env.template`), and always excludes `kuaimix.xml` itself to prevent self-packing.
- **Encoding-Resilient Decoding**: Automatically decodes UTF-8, UTF-16 (LE/BE with BOM), and GB18030/GBK text files instead of misclassifying Windows Chinese source files as binary.
- **Generous 5 MB Per-File Limit**: Prevents long HTML, JSON, or monolithic source files from being silently skipped while still guarding against massive binary or log dumps.
- **CLI + ESM / TypeScript API**: Ships completely flat at the package root with `kuaimix.js`, `kuaimix.min.js`, and `kuaimix.d.ts`.

---

## Installation

Install globally to use `km` or `kuaimix` anywhere:

```bash
npm install -g kuaimix
```

Or run once without installing:

```bash
npx kuaimix
```

Or install as a library in a Node.js / TypeScript project:

```bash
npm install kuaimix
```

---

## CLI Usage

```bash
# Pack current directory -> ./kuaimix.xml (overwrites on every run)
km

# Pack a specific directory -> ./my-app/kuaimix.xml
km ./my-app

# Ignore extra folders or glob patterns (leading "/" anchors to project root)
km -i "docs,assets,*.svg,/tmp"

# Write to a custom file path
km -o ./snapshot.xml

# Adjust per-file size limit (default: 5mb)
km --max-size 10mb

# Omit line numbers
km --no-line-numbers
```

> **Tip**: Add `kuaimix.xml` to your global or project `.gitignore` so you never commit generated snapshots by accident.

### CLI Options

| Flag | Description | Default |
| :--- | :--- | :--- |
| `-i, --ignore <glob>` | Extra ignore folder names or globs (comma-separated or repeatable) | — |
| `-o, --output <path>` | Custom output file path | `<dir>/kuaimix.xml` |
| `--max-size <size>` | Skip single files larger than this size (e.g. `500kb`, `5mb`) | `5mb` |
| `--no-line-numbers` | Omit line numbers in packed file contents | Enabled |
| `--no-default-ignore` | Include default-ignored dirs, lockfiles, minified & sensitive files | Default ignores enabled |
| `-v, --version` | Show version | — |
| `-h, --help` | Show help | — |

---

## Output Format (`kuaimix.xml`)

Every generated `kuaimix.xml` has three clean sections optimized for LLM comprehension:

```xml
<kuaimix version="1.0.1" project="my-app">
<summary>
Project: my-app
Packed Files: 12
Skipped Files: 2 binary/non-utf8, 0 oversized (limit: 5MB)
Total Lines: 1840
Total Characters: 54210
Estimated Tokens: 15640 (files: 15320, structure/tags: 320)
File Discovery: git (.gitignore respected)
Line Numbers: enabled
</summary>

<directory_structure>
assets/
  logo.png [binary, 14.2KB]
src/
  index.js
package.json
</directory_structure>

<files>
<file path="package.json" lines="20" tokens="110">
<![CDATA[
 1: {
 2:   "name": "my-app"
...
]]>
</file>
</files>
</kuaimix>
```

---

## Programmatic API (ESM & TypeScript)

```ts
import { pack } from 'kuaimix';
// Or import the minified bundle:
// import { pack } from 'kuaimix/min';

const result = pack({
  dir: './my-project',
  ignore: ['docs', '*.svg'],
  maxSize: '5mb',
  lineNumbers: true,
  dryRun: false,
});

console.log('Written:', result.outputPath);
console.log(`Packed ${result.packedCount} files (${result.totalLines} lines, ~${result.totalTokens} tokens)`);
```

### Exported Constants & Functions

- `VERSION` — Package version string (`"1.0.1"`).
- `DEFAULT_OUTPUT_NAME` — Default output filename (`"kuaimix.xml"`).
- `DEFAULT_MAX_FILE_BYTES` — Default single-file limit (`5242880` bytes / 5 MB).
- `DEFAULT_IGNORE_DIRS` — Default ignored directory names (enforced in both Git and non-Git directories unless `--no-default-ignore` is passed).
- `DEFAULT_IGNORE_PATTERNS` — Default ignored lockfile, minified, output, and sensitive credential glob patterns.
- `pack(options?)` — Scan, filter, and pack a directory into `kuaimix.xml` (returns `PackResult`).
- `runCli(argv?)` — Invoke the CLI programmatically with custom arguments.
- `discoverFiles(rootDir)` — List non-ignored files via `git ls-files` with a recursive fallback.
- `estimateTokens(text)` — Estimate token count for mixed CJK and Latin text.
- `parseSize(raw)` — Parse size strings (`500kb`, `5mb`, etc.) into bytes.
- `globToRegExp(pattern)` — Convert a glob or folder name into a `RegExp`.

---

## Acknowledgments

- **[Repomix](https://github.com/yamadashy/repomix)** — Thank you for inspiring this project and pioneering the repository-to-XML workflow for LLMs.
- **[Node.js](https://nodejs.org/)** — Built entirely on the modern Node.js standard library (`node:util`, `TextDecoder`, `node:fs`, `node:child_process`), making zero-dependency CLI tooling possible.
- **[esbuild](https://esbuild.github.io/)** — Powers the fast, clean ESM bundling and minification of `kuaimix.min.js`.
- **Community & Users** — Thanks to everyone using `kuaimix` and sharing real-world edge cases and feedback to keep the tool sharp and reliable.

---

## License

Licensed under the [MIT License](LICENSE).