# kuaimix

[English](README.md) | [简体中文](README.zh-CN.md)

在任意项目根目录敲两个字母 **`km`**，立刻生成并覆盖更新一份完整、无遗漏、适合 AI 通读的全项目快照文件 **`kuaimix.xml`**。

零运行时依赖、全扁平单文件架构，附带完整 TypeScript 类型声明（`kuaimix.d.ts`）与压缩版（`kuaimix.min.js`）。灵感源自 [Repomix](https://github.com/yamadashy/repomix)，砍掉冗余概念，回归最顺手的单文件工作流。

---

## 核心特性

- **敲 `km` 即刻覆盖更新**：每次运行直接在项目根目录生成或覆盖 `./kuaimix.xml`，在 IDE 左侧文件树里顺手一拖就能发给 AI 审查。
- **信息完整且 XML 边界安全**：输出包含项目统计摘要（`<summary>`）、完整目录树（`<directory_structure>`，保留二进制、非 UTF-8 与超大文件标注）以及使用 `CDATA` 包裹的源码正文（`<files>`），附带精确行号和 Token 统计，源码内含 XML 标签也不会击穿结构。
- **零运行时依赖**：纯 Node.js 18.18+ 标准库实现（`dependencies: {}`），安装快、瞬间启动。
- **精准遵守 `.gitignore` 且自带安全兜底**：在 Git 仓库中直接调用 `git ls-files`，即使尚未创建 `.gitignore` 也会默认兜底排除 `node_modules`、`dist`、`.venv` 等构建与依赖目录；自动跳过锁文件、压缩产物、二进制文件及 `.env` / `.env.*` / `*.pem` / `*.key` / `*.p12` / `*.pfx` / `id_rsa` / `id_ed25519` 等敏感凭据（同时放行 `.env.example` / `.env.sample` / `.env.template`），且始终排除 `kuaimix.xml` 自身防止套娃。
- **多编码兼容**：自动识别 UTF-8、带 BOM 的 UTF-16（LE/BE）以及 Windows 常见的 GB18030/GBK 中文文本，避免把非 UTF-8 源码误判为二进制跳过。
- **宽松的 5 MB 单文件上限**：避免长 HTML、长配置文件或单文件工具被静默截断，同时拦截巨型日志或二进制垃圾。
- **CLI + 代码调用双支持**：根目录扁平提供 `kuaimix.js`、`kuaimix.min.js` 和 `kuaimix.d.ts`，命令行和 Node.js / TypeScript 项目都能直接用。

---

## 安装

全局安装后即可在任意项目终端使用 `km` 或 `kuaimix`：

```bash
npm install -g kuaimix
```

或者免安装直接运行：

```bash
npx kuaimix
```

也可以作为工具库安装到 Node.js / TypeScript 项目中：

```bash
npm install kuaimix
```

---

## 命令行用法

```bash
# 打包当前目录 -> ./kuaimix.xml（再次运行自动覆盖更新）
km

# 打包指定目录 -> ./my-app/kuaimix.xml
km ./my-app

# 额外排除目录或匹配规则（前导 "/" 锚定项目根目录）
km -i "docs,assets,*.svg,/tmp"

# 自定义输出文件路径
km -o ./snapshot.xml

# 调整单文件体积上限（默认 5mb）
km --max-size 10mb

# 不附加源码行号
km --no-line-numbers
```

> **提示**：建议将 `kuaimix.xml` 加入全局或项目 `.gitignore`，避免提交代码时顺手把快照文件推上仓库。

### 参数一览

| 参数 | 说明 | 默认值 |
| :--- | :--- | :--- |
| `-i, --ignore <glob>` | 额外忽略的文件夹名或通配符（支持逗号分隔或多次传入） | 无 |
| `-o, --output <path>` | 自定义输出文件路径 | `<dir>/kuaimix.xml` |
| `--max-size <size>` | 跳过超过该体积的单个文件（如 `500kb`、`5mb`） | `5mb` |
| `--no-line-numbers` | 不在正文中附加行号 | 默认带行号 |
| `--no-default-ignore` | 取消默认排除（包含默认忽略目录、锁文件、压缩产物与敏感文件） | 默认开启排除 |
| `-v, --version` | 查看版本号 | — |
| `-h, --help` | 查看帮助信息 | — |

---

## 输出结构（`kuaimix.xml`）

生成的 `kuaimix.xml` 由三个清晰区块组成，方便大模型零遗漏理解整个仓库：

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

## 代码调用（ESM & TypeScript）

```ts
import { pack } from 'kuaimix';
// 也可直接引入压缩版：
// import { pack } from 'kuaimix/min';

const result = pack({
  dir: './my-project',
  ignore: ['docs', '*.svg'],
  maxSize: '5mb',
  lineNumbers: true,
  dryRun: false,
});

console.log('已写入:', result.outputPath);
console.log(`已打包 ${result.packedCount} 个文件（${result.totalLines} 行，约 ${result.totalTokens} tokens）`);
```

### 导出常量与 API

- `VERSION` — 当前版本号（`"1.0.1"`）。
- `DEFAULT_OUTPUT_NAME` — 默认输出文件名（`"kuaimix.xml"`）。
- `DEFAULT_MAX_FILE_BYTES` — 默认单文件上限（`5242880` 字节 / 5 MB）。
- `DEFAULT_IGNORE_DIRS` — 默认忽略目录集合（无论是否为 Git 仓库均生效，传入 `--no-default-ignore` 可关闭）。
- `DEFAULT_IGNORE_PATTERNS` — 默认忽略的锁文件、压缩产物、输出文件与敏感凭据规则。
- `pack(options?)` — 扫描、过滤并打包目录生成 `kuaimix.xml`（返回 `PackResult`）。
- `runCli(argv?)` — 以编程方式传入参数运行 CLI。
- `discoverFiles(rootDir)` — 优先通过 `git ls-files` 列出文件，非 Git 目录自动回退遍历。
- `estimateTokens(text)` — 估算中英混合文本的 Token 数量。
- `parseSize(raw)` — 将 `500kb`、`5mb` 等大小字符串解析为字节数。
- `globToRegExp(pattern)` — 将目录名或通配符转换为正则表达式。

---

## 致谢

- **[Repomix](https://github.com/yamadashy/repomix)** — 感谢开创了将完整代码仓库打包为 XML 供大模型通读的优雅范式，为本项目提供了核心灵感。
- **[Node.js](https://nodejs.org/)** — 感谢现代标准库（`node:util`、`TextDecoder`、`node:fs`、`node:child_process`），让零运行时依赖的命令行工具成为可能。
- **[esbuild](https://esbuild.github.io/)** — 感谢提供极速、干净的 ESM 打包与压缩构建支持。
- **开发者与用户** — 感谢每一位使用 `kuaimix` 并反馈边界场景与改进建议的同好。

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。