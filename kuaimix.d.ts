export declare const VERSION: string;
export declare const DEFAULT_OUTPUT_NAME: string;
export declare const DEFAULT_MAX_FILE_BYTES: number;
export declare const DEFAULT_IGNORE_DIRS: Set<string>;
export declare const DEFAULT_IGNORE_PATTERNS: string[];

export interface PackOptions {
    /** Target project directory (default: current working directory) */
    dir?: string;
    /** Custom output file path (default: <dir>/kuaimix.xml) */
    output?: string;
    /** Extra ignore globs or folder names (comma-separated string or array) */
    ignore?: string | string[];
    /** Skip single files larger than this size (default: 5MB) */
    maxSize?: string | number;
    /** Prefix each line with its line number (default: true) */
    lineNumbers?: boolean;
    /** Apply built-in lockfile/minified asset ignores (default: true) */
    defaultIgnore?: boolean;
    /** Return packed result without writing kuaimix.xml to disk (default: false) */
    dryRun?: boolean;
}

export interface PackedFileInfo {
    path: string;
    lines: number;
    chars: number;
    tokens: number;
}

export interface PackResult {
    projectName: string;
    rootDir: string;
    outputPath: string;
    viaGit: boolean;
    packedCount: number;
    skippedBinary: number;
    skippedLarge: number;
    totalLines: number;
    totalChars: number;
    totalTokens: number;
    files: PackedFileInfo[];
    topFiles: PackedFileInfo[];
    content: string;
}

export interface DiscoverResult {
    files: string[];
    viaGit: boolean;
}

export declare function parseSize(raw?: string | number | null): number;
export declare function globToRegExp(pattern: string): RegExp;
export declare function discoverFiles(rootDir: string): DiscoverResult;
export declare function estimateTokens(text: string): number;
export declare function pack(options?: PackOptions): PackResult;
export declare function runCli(argv?: string[]): void;