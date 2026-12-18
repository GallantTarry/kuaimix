#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const VERSION = '1.0.1';
export const DEFAULT_OUTPUT_NAME = 'kuaimix.xml';
export const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const DEFAULT_IGNORE_DIRS = new Set([
    '.git',
    'node_modules',
    '.venv',
    'venv',
    '__pycache__',
    '.pytest_cache',
    '.mypy_cache',
    'dist',
    'build',
    '.next',
    '.nuxt',
    'target',
    'out',
    'coverage',
    '.idea',
    '.vscode',
]);

export const DEFAULT_IGNORE_PATTERNS = [
    // Lockfiles
    'package-lock.json',
    'pnpm-lock.yaml',
    'yarn.lock',
    'bun.lock',
    'bun.lockb',
    'Cargo.lock',
    'poetry.lock',
    'uv.lock',
    'composer.lock',
    'Gemfile.lock',
    // Minified & generated artifacts
    '*.min.js',
    '*.min.css',
    '*.map',
    '**/*.egg-info/**',
    // OS & packer outputs
    '.DS_Store',
    'Thumbs.db',
    'kuaimix.xml',
    '*-mix.xml',
    'repomix-output.*',
    // Sensitive credentials & keys
    '.env',
    '.env.*',
    '*.pem',
    '*.key',
    '*.p12',
    '*.pfx',
    'id_rsa',
    'id_ed25519',
];

const SAFE_ENV_RE = /(?:^|\/)\.env\.(example|sample|template)$/i;

const HELP = `
kuaimix (km) v${VERSION} — Pack an entire codebase into a single kuaimix.xml

Usage:
  km [dir] [options]

Options:
  -i, --ignore <glob>     Extra ignore patterns or folder names (comma-separated or repeatable)
  -o, --output <path>     Custom output file path (default: <dir>/kuaimix.xml)
      --max-size <size>   Skip single files larger than size (default: 5mb)
      --no-line-numbers   Omit line numbers in file contents
      --no-default-ignore Include default-ignored dirs, lockfiles, minified & sensitive files
  -v, --version           Show version
  -h, --help              Show help

Examples:
  km                              Pack current dir -> ./kuaimix.xml (overwrites on re-run)
  km ./my-app                     Pack target dir  -> ./my-app/kuaimix.xml
  km -i "docs,assets,*.svg"       Ignore extra folders or file patterns
  km -o ./snapshot.xml            Write to a custom file path
`.trim();

export function parseSize(raw) {
    if (typeof raw === 'number') {
        if (!Number.isFinite(raw) || raw <= 0) {
            throw new Error(`Size must be a positive number: "${raw}"`);
        }
        return Math.floor(raw);
    }
    const trimmed = raw === undefined || raw === null ? '' : String(raw).trim().toLowerCase();
    if (!trimmed) {
        throw new Error('Size cannot be empty (use e.g. 500kb, 5mb)');
    }
    const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*(b|k|kb|m|mb)?$/);
    if (!match) {
        throw new Error(`Invalid size format: "${raw}" (use e.g. 500kb, 5mb)`);
    }
    const num = Number(match[1]);
    if (!Number.isFinite(num) || num <= 0) {
        throw new Error(`Size must be greater than 0: "${raw}"`);
    }
    const unit = match[2] || 'b';
    if (unit === 'm' || unit === 'mb') return Math.floor(num * 1024 * 1024);
    if (unit === 'k' || unit === 'kb') return Math.floor(num * 1024);
    return Math.floor(num);
}

function formatBytes(bytes) {
    if (bytes >= 1024 * 1024) {
        const mb = bytes / (1024 * 1024);
        return `${Number.isInteger(mb) ? mb : mb.toFixed(1)}MB`;
    }
    if (bytes >= 1024) {
        const kb = bytes / 1024;
        return `${Number.isInteger(kb) ? kb : kb.toFixed(1)}KB`;
    }
    return `${bytes}B`;
}

export function globToRegExp(pattern) {
    const raw = String(pattern ?? '').trim().replace(/\\/g, '/');
    const anchored = raw.startsWith('/');
    const norm = raw.replace(/^\/+/, '').replace(/^\.\//, '').replace(/\/+$/, '');
    if (!norm) {
        return /(?!)/;
    }
    const isPlainPath = !norm.includes('*') && !norm.includes('?');
    let regex = norm
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*\//g, '__GS_SLASH__')
        .replace(/\*\*/g, '__GS__')
        .replace(/\*/g, '[^/]*')
        .replace(/\?/g, '[^/]')
        .replace(/__GS_SLASH__/g, '(?:.*/)?')
        .replace(/__GS__/g, '.*');
    if (!anchored && !norm.includes('/')) {
        regex = `(?:.*/)?${regex}`;
    }
    if (isPlainPath) {
        regex = `${regex}(?:/.*)?`;
    }
    return new RegExp(`^${regex}$`);
}

export function discoverFiles(rootDir) {
    const resolvedRoot = path.resolve(rootDir);
    try {
        const buf = execFileSync(
            'git',
            ['-c', 'core.quotepath=false', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
            { cwd: resolvedRoot, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }
        );
        const list = buf
            .toString('utf8')
            .split('\0')
            .filter(Boolean)
            .map((p) => p.replace(/\\/g, '/'));
        return { files: list.sort((a, b) => a.localeCompare(b)), viaGit: true };
    } catch {
        const files = [];
        const walk = (dir, relBase) => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                if (entry.isDirectory()) {
                    if (DEFAULT_IGNORE_DIRS.has(entry.name)) continue;
                    walk(path.join(dir, entry.name), relBase ? `${relBase}/${entry.name}` : entry.name);
                } else if (entry.isFile()) {
                    files.push(relBase ? `${relBase}/${entry.name}` : entry.name);
                }
            }
        };
        walk(resolvedRoot, '');
        return { files: files.sort((a, b) => a.localeCompare(b)), viaGit: false };
    }
}

export function estimateTokens(text) {
    if (!text) return 0;
    const cjk = (text.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
    const rest = text.length - cjk;
    return Math.ceil(cjk * 1.3 + rest / 3.8);
}

function hasBinaryControlChars(text) {
    const limit = Math.min(text.length, 8192);
    for (let i = 0; i < limit; i++) {
        const code = text.charCodeAt(i);
        if (
            code === 0 ||
            (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d && code !== 0x0c)
        ) {
            return true;
        }
    }
    return false;
}

function decodeText(buffer) {
    if (buffer.length === 0) {
        return { text: '', encoding: 'utf-8' };
    }

    // 1. UTF-16 BOM (LE / BE)
    if (buffer.length >= 2) {
        const isUtf16Le = buffer[0] === 0xff && buffer[1] === 0xfe;
        const isUtf16Be = buffer[0] === 0xfe && buffer[1] === 0xff;
        if (isUtf16Le || isUtf16Be) {
            try {
                const enc = isUtf16Le ? 'utf-16le' : 'utf-16be';
                const text = new TextDecoder(enc, { fatal: true }).decode(buffer.subarray(2));
                if (!hasBinaryControlChars(text)) {
                    return { text, encoding: enc };
                }
            } catch {
                return { text: null, reason: 'binary' };
            }
        }
    }

    // 2. NUL byte check -> binary
    const sample = buffer.subarray(0, Math.min(buffer.length, 8192));
    if (sample.includes(0)) {
        return { text: null, reason: 'binary' };
    }

    // 3. Strict UTF-8
    try {
        return {
            text: new TextDecoder('utf-8', { fatal: true }).decode(buffer),
            encoding: 'utf-8',
        };
    } catch {
        // Fall through to GB18030
    }

    // 4. Fallback: GB18030 (Windows GBK / ANSI Chinese text files)
    try {
        const text = new TextDecoder('gb18030', { fatal: true }).decode(buffer);
        if (!hasBinaryControlChars(text)) {
            return { text, encoding: 'gb18030' };
        }
    } catch {
        // Ignore if runtime lacks GB18030 or byte sequence is invalid
    }

    return { text: null, reason: 'non-utf8' };
}

function escapeXmlAttr(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeXmlText(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function escapeCdata(str) {
    return str.replace(/\]\]>/g, ']]]]><![CDATA[>');
}

function formatContent(rawText, withLineNumbers) {
    const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (normalized.length === 0) {
        return { body: '', lines: 0 };
    }
    const rawLines = normalized.split('\n');
    if (!withLineNumbers) {
        return { body: normalized, lines: rawLines.length };
    }
    const pad = String(rawLines.length).length;
    const body = rawLines
        .map((line, idx) => `${String(idx + 1).padStart(pad, ' ')}: ${line}`)
        .join('\n');
    return { body, lines: rawLines.length };
}

function renderTree(entries) {
    const root = new Map();
    for (const { relPath, note } of entries) {
        const parts = relPath.split('/');
        let node = root;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            const isLast = i === parts.length - 1;
            if (!node.has(part)) {
                node.set(part, isLast ? { __file: true, note } : new Map());
            }
            if (!isLast) node = node.get(part);
        }
    }

    const lines = [];
    const walk = (map, depth) => {
        const indent = '  '.repeat(depth);
        const items = [...map.entries()].sort(([nameA, valA], [nameB, valB]) => {
            const isDirA = valA instanceof Map;
            const isDirB = valB instanceof Map;
            if (isDirA !== isDirB) return isDirA ? -1 : 1;
            return nameA.localeCompare(nameB);
        });
        for (const [name, val] of items) {
            if (val instanceof Map) {
                lines.push(`${indent}${name}/`);
                walk(val, depth + 1);
            } else {
                lines.push(`${indent}${name}${val.note ? ` [${val.note}]` : ''}`);
            }
        }
    };
    walk(root, 0);
    return lines.join('\n');
}

function isSamePath(a, b) {
    const pa = path.resolve(a);
    const pb = path.resolve(b);
    return process.platform === 'win32' ? pa.toLowerCase() === pb.toLowerCase() : pa === pb;
}

export function pack(options = {}) {
    const rootDir = path.resolve(options.dir || '.');
    if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
        throw new Error(`Target directory not found: ${rootDir}`);
    }

    const hasCustomMaxSize =
        options.maxSize !== undefined &&
        options.maxSize !== null &&
        options.maxSize !== '';
    const maxFileBytes = hasCustomMaxSize
        ? parseSize(options.maxSize)
        : DEFAULT_MAX_FILE_BYTES;
    const lineNumbers = options.lineNumbers !== false;
    const useDefaultIgnore = options.defaultIgnore !== false;
    const dryRun = options.dryRun === true;

    const projectName = (path.basename(rootDir) || 'project').replace(/[<>:"/\\|?*]+/g, '_');
    const outputPath = options.output
        ? path.resolve(options.output)
        : path.join(rootDir, DEFAULT_OUTPUT_NAME);

    const rawIgnore = Array.isArray(options.ignore)
        ? options.ignore
        : options.ignore
            ? [options.ignore]
            : [];
    const extraIgnores = rawIgnore
        .flatMap((item) => String(item).split(','))
        .map((s) => s.trim())
        .filter(Boolean);

    const defaultDirPatterns = [...DEFAULT_IGNORE_DIRS].map((dir) => `**/${dir}/**`);
    const defaultIgnoreMatchers = useDefaultIgnore
        ? [...defaultDirPatterns, ...DEFAULT_IGNORE_PATTERNS].map(globToRegExp)
        : [];
    const extraIgnoreMatchers = extraIgnores.map(globToRegExp);

    const { files: rawFiles, viaGit } = discoverFiles(rootDir);

    const treeEntries = [];
    const packedFiles = [];
    let skippedBinary = 0;
    let skippedLarge = 0;

    for (const relPath of rawFiles) {
        const absPath = path.join(rootDir, relPath);
        if (isSamePath(absPath, outputPath)) continue;
        if (extraIgnoreMatchers.some((rx) => rx.test(relPath))) continue;
        if (
            defaultIgnoreMatchers.length > 0 &&
            !SAFE_ENV_RE.test(relPath) &&
            defaultIgnoreMatchers.some((rx) => rx.test(relPath))
        ) {
            continue;
        }

        let stat;
        try {
            stat = fs.lstatSync(absPath);
        } catch {
            continue;
        }
        if (!stat.isFile()) continue;

        if (stat.size > maxFileBytes) {
            skippedLarge++;
            treeEntries.push({
                relPath,
                note: `skipped: ${formatBytes(stat.size)} > ${formatBytes(maxFileBytes)}`,
            });
            continue;
        }

        const buf = fs.readFileSync(absPath);
        const decoded = decodeText(buf);
        if (decoded.text === null) {
            skippedBinary++;
            treeEntries.push({ relPath, note: `${decoded.reason}, ${formatBytes(stat.size)}` });
            continue;
        }

        const { body, lines } = formatContent(decoded.text, lineNumbers);
        const tokens = estimateTokens(body);
        const chars = body.length;
        const encAttr = decoded.encoding !== 'utf-8' ? ` encoding="${decoded.encoding}"` : '';
        const safeBody = escapeCdata(body);
        const cdata = safeBody ? `<![CDATA[\n${safeBody}\n]]>` : '<![CDATA[]]>';

        treeEntries.push({
            relPath,
            note: decoded.encoding !== 'utf-8' ? decoded.encoding : '',
        });
        packedFiles.push({
            path: relPath,
            lines,
            chars,
            tokens,
            block: `<file path="${escapeXmlAttr(relPath)}" lines="${lines}" tokens="${tokens}"${encAttr}>\n${cdata}\n</file>`,
        });
    }

    if (packedFiles.length === 0) {
        throw new Error('No packable text files found.');
    }

    const totalLines = packedFiles.reduce((sum, f) => sum + f.lines, 0);
    const totalChars = packedFiles.reduce((sum, f) => sum + f.chars, 0);
    const filesTokens = packedFiles.reduce((sum, f) => sum + f.tokens, 0);
    const treeText = renderTree(treeEntries);
    const overheadTokens = estimateTokens(treeText) + packedFiles.length * 16 + 120;
    const totalTokens = filesTokens + overheadTokens;

    const summary = [
        `Project: ${projectName}`,
        `Packed Files: ${packedFiles.length}`,
        `Skipped Files: ${skippedBinary} binary/non-utf8, ${skippedLarge} oversized (limit: ${formatBytes(maxFileBytes)})`,
        `Total Lines: ${totalLines}`,
        `Total Characters: ${totalChars}`,
        `Estimated Tokens: ${totalTokens} (files: ${filesTokens}, structure/tags: ${overheadTokens})`,
        `File Discovery: ${viaGit ? 'git (.gitignore respected)' : 'filesystem (default ignore)'}`,
        `Line Numbers: ${lineNumbers ? 'enabled' : 'disabled'}`,
        `Notes:`,
        `- This file is a complete snapshot of the repository generated by kuaimix v${VERSION}.`,
        `- Each <file> block wraps full file contents in CDATA to preserve XML boundaries.`,
        `- Binary, non-UTF-8/GB18030, and oversized files are omitted from <files> but preserved in <directory_structure>.`,
    ].join('\n');

    const content = [
        `<kuaimix version="${VERSION}" project="${escapeXmlAttr(projectName)}">`,
        `<summary>`,
        escapeXmlText(summary),
        `</summary>`,
        ``,
        `<directory_structure>`,
        escapeXmlText(treeText),
        `</directory_structure>`,
        ``,
        `<files>`,
        packedFiles.map((f) => f.block).join('\n\n'),
        `</files>`,
        `</kuaimix>`,
        ``,
    ].join('\n');

    if (!dryRun) {
        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        fs.writeFileSync(outputPath, content, 'utf8');
    }

    const files = packedFiles.map(({ path: p, lines, chars, tokens }) => ({
        path: p,
        lines,
        chars,
        tokens,
    }));
    const topFiles = [...files].sort((a, b) => b.tokens - a.tokens).slice(0, 5);

    return {
        projectName,
        rootDir,
        outputPath,
        viaGit,
        packedCount: packedFiles.length,
        skippedBinary,
        skippedLarge,
        totalLines,
        totalChars,
        totalTokens,
        files,
        topFiles,
        content,
    };
}

export function runCli(argv = process.argv.slice(2)) {
    let parsed;
    try {
        parsed = parseArgs({
            args: argv,
            allowPositionals: true,
            options: {
                ignore: { type: 'string', short: 'i', multiple: true },
                output: { type: 'string', short: 'o' },
                'max-size': { type: 'string' },
                'no-line-numbers': { type: 'boolean', default: false },
                'no-default-ignore': { type: 'boolean', default: false },
                help: { type: 'boolean', short: 'h', default: false },
                version: { type: 'boolean', short: 'v', default: false },
            },
        });
    } catch (err) {
        console.error(`[kuaimix] ${err.message}\nRun "km --help" for usage.`);
        process.exit(1);
    }

    const { values, positionals } = parsed;
    if (values.help) {
        console.log(HELP);
        return;
    }
    if (values.version) {
        console.log(`kuaimix v${VERSION}`);
        return;
    }

    try {
        const res = pack({
            dir: positionals[0] || '.',
            ignore: values.ignore || [],
            output: values.output,
            maxSize: values['max-size'],
            lineNumbers: !values['no-line-numbers'],
            defaultIgnore: !values['no-default-ignore'],
        });

        console.log(`\n[kuaimix] Packed "${res.projectName}" (${res.viaGit ? 'git ignore active' : 'default ignore'})`);
        console.log(
            `  Files   : ${res.packedCount} packed (${res.skippedBinary} binary/non-utf8, ${res.skippedLarge} oversized skipped)`
        );
        console.log(
            `  Size    : ~${res.totalTokens.toLocaleString()} tokens · ${res.totalLines.toLocaleString()} lines · ${res.totalChars.toLocaleString()} chars`
        );
        console.log(`  Top 5   :`);
        for (const f of res.topFiles) {
            const pct = res.totalTokens ? ((f.tokens / res.totalTokens) * 100).toFixed(1) : '0.0';
            console.log(`    - ${f.path} (~${f.tokens.toLocaleString()} tokens, ${pct}%)`);
        }
        console.log(`  Output  : ${res.outputPath}\n`);
    } catch (err) {
        console.error(`[kuaimix] ${err.message}`);
        process.exit(1);
    }
}

function isDirectExecution() {
    if (!process.argv[1]) return false;
    try {
        const entry = fs.realpathSync(process.argv[1]);
        const self = fs.realpathSync(fileURLToPath(import.meta.url));
        return process.platform === 'win32'
            ? entry.toLowerCase() === self.toLowerCase()
            : entry === self;
    } catch {
        return false;
    }
}

if (isDirectExecution()) {
    runCli();
}
