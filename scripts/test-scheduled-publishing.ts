import assert from "node:assert/strict";
import { isPostPublished, postPublishInstant } from "../lib/post-publish";
import { latestPosts, publishedPost, publishedPosts } from "../lib/posts";
import { blogRoutes } from "../lib/public-routes";

const CASE = "capital-campaign-case-for-support";
const BUDGET = "capital-campaign-budget";
const TIMELINE = "capital-campaign-timeline";

const beforeBoth = new Date("2026-12-31T08:00:00.000Z");
const caseEve = new Date("2027-01-13T07:59:59.000Z");
const caseLive = new Date("2027-01-13T08:00:00.000Z");
const budgetEve = new Date("2027-02-10T07:59:59.000Z");
const budgetLive = new Date("2027-02-10T08:00:00.000Z");

assert.equal(postPublishInstant("2027-01-13").toISOString(), "2027-01-13T08:00:00.000Z");
assert.equal(postPublishInstant("2027-02-10").toISOString(), "2027-02-10T08:00:00.000Z");

assert.equal(isPostPublished("2027-01-13", beforeBoth), false, "future case guide is hidden");
assert.equal(isPostPublished("2026-12-30", beforeBoth), true, "past timeline post is shown");
assert.equal(isPostPublished("2027-01-13", caseEve), false, "case guide stays hidden until midnight Pacific");
assert.equal(isPostPublished("2027-01-13", caseLive), true, "case guide is shown at midnight Pacific");
assert.equal(isPostPublished("2027-02-10", caseLive), false, "budget guide stays hidden on the case publish day");
assert.equal(isPostPublished("2027-02-10", budgetEve), false);
assert.equal(isPostPublished("2027-02-10", budgetLive), true);

assert.equal(publishedPost(CASE, beforeBoth), undefined);
assert.equal(publishedPost(BUDGET, beforeBoth), undefined);
assert.ok(publishedPost(TIMELINE, beforeBoth));
assert.ok(publishedPost(CASE, caseLive));
assert.equal(publishedPost(BUDGET, caseLive), undefined);
assert.ok(publishedPost(BUDGET, budgetLive));

const hidden = latestPosts(undefined, beforeBoth).map((post) => post.slug);
assert.equal(hidden.includes(CASE), false);
assert.equal(hidden.includes(BUDGET), false);
assert.equal(hidden.includes(TIMELINE), true);

const afterCase = publishedPosts(caseLive).map((post) => post.slug);
assert.equal(afterCase.includes(CASE), true);
assert.equal(afterCase.includes(BUDGET), false);

const routesBefore = blogRoutes(beforeBoth);
assert.equal(routesBefore.includes(`/blog/${CASE}`), false);
assert.equal(routesBefore.includes(`/blog/${BUDGET}`), false);
assert.equal(routesBefore.includes(`/blog/${TIMELINE}`), true);
assert.equal(routesBefore.includes("/blog/catapult-vs-fundraising-consultants"), false);

const routesAfter = blogRoutes(budgetLive);
assert.equal(routesAfter.includes(`/blog/${CASE}`), true);
assert.equal(routesAfter.includes(`/blog/${BUDGET}`), true);

console.log("PASS: future posts stay hidden, and each guide appears at midnight Pacific on its date");
