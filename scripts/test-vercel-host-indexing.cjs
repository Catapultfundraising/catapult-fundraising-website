const assert = require("node:assert/strict");
const { unstable_getResponseFromNextConfig: route } = require("next/experimental/testing/server");
const nextConfig = require("../next.config.js");

async function response(host, path) {
  if (process.env.INDEXING_TEST_ORIGIN) {
    // Node fetch can replace Host with the connection origin. Use node:http
    // so this exercises Next's actual host routing without DNS changes.
    return new Promise((resolve, reject) => {
      const req = require("node:http").get(`${process.env.INDEXING_TEST_ORIGIN}${path}`, {
        headers: { host, "x-forwarded-proto": "https" },
      }, res => {
        const chunks = [];
        res.on("data", chunk => chunks.push(chunk));
        res.on("end", () => resolve({
          status: res.statusCode,
          headers: new Headers(res.headers),
          text: async () => Buffer.concat(chunks).toString("utf8"),
        }));
      });
      req.on("error", reject);
    });
  }
  return route({ url: `https://${host}${path}`, headers: { host }, nextConfig });
}

async function main() {
  const duplicate = "catapult-fundraising-website.vercel.app";
  for (const path of [
    "/",
    "/guides/capital-campaign-timeline?utm_source=google&tag=one",
    "/blog/a%20page?return=%2Fcontact%3Fx%3D1&empty=",
    "/robots.txt",
    "/sitemap.xml",
    "/blog/capital-campaign-timeline?utm_source=google",
    // Next's config-only testing helper joins repeated query values. Verify
    // those against the real HTTP server instead of asserting helper output.
    ...(process.env.INDEXING_TEST_ORIGIN ? ["/guides/capital-campaign-timeline?tag=one&tag=two"] : []),
  ]) {
    const res = await response(duplicate, path);
    assert.equal(res.status, 308, `${duplicate}${path} must permanently redirect`);
    const expected = new URL(`https://www.catapultfr.com${path}`);
    const actual = new URL(res.headers.get("location"));
    assert.equal(actual.origin, expected.origin);
    assert.equal(actual.pathname, expected.pathname);
    assert.deepEqual([...actual.searchParams], [...expected.searchParams], "keep all query values");
  }
  console.log("PASS duplicate production host: 308, canonical destination, path/query retained");

  const previews = [
    "catapult-fundraising-website-git-fix-indexing-wwwcatapultfrcom.vercel.app",
    "catapult-fundraising-website-abc123-wwwcatapultfrcom.vercel.app",
    "catapult-fundraising-website-git-main-wwwcatapultfrcom.vercel.app",
  ];
  for (const host of previews) {
    for (const path of ["/", "/guides/capital-campaign-timeline?preview=1", "/robots.txt", "/sitemap.xml", "/missing-page", "/blog/image.png", "/_next/static/test.js"]) {
      const res = await response(host, path);
      assert.ok(process.env.INDEXING_TEST_ORIGIN ? [200, 404].includes(res.status) : res.status === 200,
        `${host}${path} must not redirect away from preview`);
      assert.equal(res.headers.get("location"), null);
      assert.match(res.headers.get("x-robots-tag") || "", /\bnoindex\b/, `${host}${path} must not be indexed`);
    }
  }
  console.log("PASS branch/immutable/main aliases: routes preserved, noindex on pages and assets");

  for (const host of ["www.catapultfr.com", "catapultfr.com", "localhost", "notvercel.app", "catapult-fundraising-website.vercel.app.example.org"]) {
    const res = await response(host, "/guides/capital-campaign-timeline");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-robots-tag"), null, `${host} must not receive preview noindex`);
  }
  for (const host of ["www.catapultfr.com", ...previews]) {
    const res = await response(host, "/blog/capital-campaign-timeline?utm_source=google");
    assert.equal(res.status, 308);
    assert.equal(new URL(res.headers.get("location"), `https://${host}`).href, `https://${host}/guides/capital-campaign-timeline?utm_source=google`);
  }
  console.log("PASS canonical production unchanged; legacy redirects stay on the requested host");
  if (process.env.INDEXING_TEST_ORIGIN) {
    const canonical = await response("www.catapultfr.com", "/guides/capital-campaign-timeline");
    const html = await canonical.text();
    assert.match(html, /rel="canonical" href="https:\/\/www\.catapultfr\.com\/guides\/capital-campaign-timeline"/);
    assert.match(html, /name="robots" content="index, follow"/);
    const robots = await response("www.catapultfr.com", "/robots.txt");
    assert.match(await robots.text(), /Allow: \//);
    console.log("PASS real HTTP: canonical HTML remains index/follow with production canonical; robots unchanged");
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
