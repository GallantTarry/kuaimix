# kuaimix

[English](README.md) | [简体中文](README.zh-CN.md)

Pack an entire codebase into a single, complete, AI-ready **`kuaimix.xml`** right inside your project root with two letters (`km`).

Zero runtime dependencies, flat single-file architecture, full TypeScript declarations (`kuaimix.d.ts`), and a minified bundle (`kuaimix.min.js`). Inspired by [Repomix](https://github.com/yamadashy/repomix), stripped down to the fastest possible workflow for feeding full repositories to LLMs without missing a single source file.

---

## Features

- **Two-Letter Overwrite Workflow (`km`)**: Run `km` in any project root to generate or overwrite `./kuaimix.xml` immediately — grab it straight from your IDE file tree and drag it into your AI chat.
- **Complete, Unmissed Output**: Includes a structured `<summary>`, a full `<directory_structure>` (with binary/oversized annotations), and complete UTF-8 `<files>` blocks with line numbers and per-file token counts.
- **Zero Runtime Dependencies**: Built purely with the Node.js 18.18+ standard library (`dependencies: {}`).
- **Git-Aware & Noise-Free**: Uses `git ls-files` to respect `.gitignore` natively, skips lockfiles, minified bundles, and binary assets, and always excludes `kuaimix.xml` itself to prevent self-packing.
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

# Ignore extra folders or glob patterns
km -i "docs,assets,*.svg"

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
| `--no-default-ignore` | Include lockfiles and minified assets | Default ignores enabled |
| `-v, --version` | Show version | — |
| `-h, --help` | Show help | — |

---

## Output Format (`kuaimix.xml`)

Every generated `kuaimix.xml` has three clean sections optimized for LLM comprehension:

```xml
<kuaimix version="1.0.0" project="my-app">
<summary>
Project: my-app
Packed Files: 12
Skipped Files: 2 binary, 0 oversized (limit: 5MB)
Total Lines: 1840
Total Characters: 54210
Estimated Tokens: 15320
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
 1: {
 2:   "name": "my-app"
...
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

- `VERSION` — Package version string (`"1.0.0"`).
- `DEFAULT_OUTPUT_NAME` — Default output filename (`"kuaimix.xml"`).
- `DEFAULT_MAX_FILE_BYTES` — Default single-file limit (`5242880` bytes / 5 MB).
- `DEFAULT_IGNORE_DIRS` — Default ignored directory names used outside Git repositories.
- `DEFAULT_IGNORE_PATTERNS` — Default ignored lockfile/minified/output glob patterns.
- `pack(options?)` — Scan, filter, and pack a directory into `kuaimix.xml` (returns `PackResult`).
- `runCli(argv?)` — Invoke the CLI programmatically with custom arguments.
- `discoverFiles(rootDir)` — List non-ignored files via `git ls-files` with a recursive fallback.
- `estimateTokens(text)` — Estimate token count for mixed CJK and Latin text.
- `parseSize(raw)` — Parse size strings (`500kb`, `5mb`, etc.) into bytes.
- `globToRegExp(pattern)` — Convert a glob or folder name into a `RegExp`.

---

## Credits & License

- Inspired by [Repomix](https://github.com/yamadashy/repomix)
- Licensed under the [MIT License](LICENSE)