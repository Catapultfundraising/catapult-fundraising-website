#!/usr/bin/env node
"use strict";
// Read-only checkout identity. No git state, timestamps, environment, or network.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const ts = require("typescript");

function catCodeFingerprint(root = path.resolve(__dirname, "..")) {
  root = fs.realpathSync(root);
  const files = new Set(), pending = [];
  const relative = file => path.relative(root, file).split(path.sep).join("/");
  function add(file) {
    file = path.resolve(root, file);
    if (relative(file).startsWith("../") || !relative(file)) throw Error("CAT dependency outside checkout");
    if (fs.realpathSync(file) !== file) throw Error(`CAT dependency symlink: ${relative(file)}`);
    if (!fs.statSync(file).isFile()) throw Error(`CAT dependency is not a file: ${relative(file)}`);
    if (!files.has(file)) { files.add(file); pending.push(file); }
  }
  function walk(dir, accept) {
    if (!fs.existsSync(path.join(root, dir))) return;
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const name = `${dir}/${entry.name}`;
      if (entry.isSymbolicLink()) throw Error(`CAT input symlink: ${name}`);
      if (entry.isDirectory()) walk(name, accept);
      else if (accept(name)) add(name);
    }
  }
  for (const dir of ["lib/dashboard-cat", "lib/shared-advice"]) {
    if (!fs.existsSync(path.join(root, dir))) throw Error(`Missing CAT root: ${dir}`);
    walk(dir, () => true);
  }
  // Discover all employee routes (including future clients), not a fixed six-name allowlist.
  walk("app", name => /(?:^|\/)[^/]*data-assistant[^/]*\/route\.[cm]?[jt]sx?$/.test(name));
  for (const entry of fs.readdirSync(path.join(root, "components"), { withFileTypes: true })) {
    if (!entry.name.startsWith("dashboard-cat")) continue;
    if (entry.isDirectory()) walk(`components/${entry.name}`, () => true);
    else add(`components/${entry.name}`);
  }
  // Launch lives on campaign-platform-slice, not website main. Include its actual
  // assistant graph whenever that route exists; never borrow files from another ref.
  const launch = "app/api/campaign-platform/assistant/route.ts";
  if (fs.existsSync(path.join(root, launch))) add(launch);
  for (const name of ["package.json", "package-lock.json", "tsconfig.json", "scripts/cat-code-fingerprint.cjs"]) add(name);
  for (const name of fs.readdirSync(root)) {
    if (/^next\.config\./.test(name) || /^middleware\.[jt]s$/.test(name) || name === "vercel.json") add(name);
  }
  const config = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
  if (config.error) throw Error("Cannot read CAT TypeScript configuration");
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  if (parsed.errors.length) throw Error("Cannot resolve CAT TypeScript configuration");
  const options = { ...parsed.options, allowJs: true };
  const resolutionCache = ts.createModuleResolutionCache(root, x => x, options);
  function dependency(specifier, importer) {
    const resolved = ts.resolveModuleName(specifier, importer, options, ts.sys, resolutionCache).resolvedModule;
    if (resolved && !resolved.isExternalLibraryImport && !resolved.resolvedFileName.includes("/node_modules/")) {
      add(resolved.resolvedFileName);
    } else if (specifier.startsWith(".") || specifier.startsWith("@/") || specifier.startsWith("/")) {
      throw Error(`Unresolved CAT import ${specifier} in ${relative(importer)}`);
    }
    // External packages (including their transitive dependencies) are bound by
    // package.json + package-lock.json, not by machine-specific node_modules.
  }
  while (pending.length) {
    const file = pending.pop();
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
    const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    if (source.parseDiagnostics.length) throw Error(`Cannot parse CAT input: ${relative(file)}`);
    function visit(node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
        dependency(node.moduleSpecifier.text, file);
      } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && node.moduleReference.expression) {
        dependency(node.moduleReference.expression.text, file);
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
        dependency(node.argument.literal.text, file);
      } else if (ts.isCallExpression(node) &&
          (node.expression.kind === ts.SyntaxKind.ImportKeyword || ts.isIdentifier(node.expression) && node.expression.text === "require")) {
        const arg = node.arguments[0];
        if (!arg || !(ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) {
          throw Error(`Nonliteral CAT module load in ${relative(file)}; add an explicit reviewed input rule`);
        }
        dependency(arg.text, file);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  const names = Array.from(files, relative).sort();
  const hash = createHash("sha256").update("cat-code-fingerprint-v1\0");
  for (const name of names) {
    const bytes = fs.readFileSync(path.join(root, name));
    hash.update(name).update("\0").update(String(bytes.length)).update("\0").update(bytes);
  }
  return { fingerprint: hash.digest("hex"), files: names };
}

module.exports = { catCodeFingerprint };
if (require.main === module) {
  try {
    const args = process.argv.slice(2), json = args.includes("--json");
    if (args.some(x => x.startsWith("--") && x !== "--json") || args.filter(x => x !== "--json").length > 1)
      throw Error("Usage: node scripts/cat-code-fingerprint.cjs [checkout] [--json]");
    const result = catCodeFingerprint(args.find(x => x !== "--json"));
    console.log(json ? JSON.stringify(result, null, 2) : result.fingerprint);
  } catch (error) {
    console.error(`CAT fingerprint failed: ${error.message}`);
    process.exitCode = 1;
  }
}
