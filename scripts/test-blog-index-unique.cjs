const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function loadTs(file) {
  const source = fs.readFileSync(file, 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const loaded = { exports: {} };
  const localRequire = (id) => {
    if (id === './post-publish') return loadTs('lib/post-publish.ts');
    return require(id);
  };
  new Function('exports', 'require', 'module', compiled)(loaded.exports, localRequire, loaded);
  return loaded.exports;
}
const mod = { exports: loadTs('lib/posts.ts') };
const { POSTS, latestPosts, postsForService, postsForPillar } = mod.exports;
function unique(rows, label) {
  const slugs = rows.map(p => p.slug);
  assert.equal(new Set(slugs).size, slugs.length, `${label} contains duplicate article slugs`);
}
unique(POSTS, 'Shared article index');
unique(latestPosts(), 'Blog');
unique(latestPosts(3), 'Homepage');
for (const service of new Set(POSTS.flatMap(p => p.services))) unique(postsForService(service, POSTS.length), service);
for (const pillar of new Set(POSTS.flatMap(p => p.pillars))) unique(postsForPillar(pillar, POSTS.length), pillar);
const sitemap = fs.readFileSync('app/sitemap.ts', 'utf8');
const routes = [...sitemap.matchAll(/"(\/blog\/[^"]+)":/g)].map(m => m[1]);
assert.ok(routes.length > 0);
assert.equal(new Set(routes).size, routes.length, 'Sitemap contains duplicate blog routes');
assert.ok(fs.readFileSync('lib/public-routes.ts', 'utf8').includes('blogRoutes'));
console.log(`PASS: ${POSTS.length} unique articles across blog, homepage and related reading; ${routes.length} unique sitemap blog routes`);
