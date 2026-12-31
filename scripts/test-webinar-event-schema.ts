import assert from "node:assert/strict";
import { WEBINARS_2027 } from "../lib/webinar-series-2027";
import { webinarEventJsonLd, webinarSeriesJsonLd } from "../lib/webinar-event-schema";

const future = new Date("2026-12-30T12:00:00Z");
const graph = webinarSeriesJsonLd(future);
assert.equal(graph["@graph"].length, 12);

for (const session of WEBINARS_2027) {
  const event = webinarEventJsonLd(session, future);
  assert.equal(event["@type"], "Event");
  assert.equal(event.name, session.title);
  assert.equal(event.startDate, session.start);
  assert.equal(event.endDate, session.end);
  assert.match(event.startDate, /T11:30:00-0[78]:00$/);
  assert.match(event.endDate, /T12:30:00-0[78]:00$/);
  assert.equal(event.eventAttendanceMode, "https://schema.org/OnlineEventAttendanceMode");
  assert.equal(event.eventStatus, "https://schema.org/EventScheduled");
  assert.equal(event.location["@type"], "VirtualLocation");
  assert.equal(event.organizer.name, "Catapult Fundraising");
  assert.equal(event.performer.name, session.presenter_name);
  assert.equal(event.offers.price, 0);
  assert.equal(event.offers.priceCurrency, "USD");
  assert.equal(event.offers.url, session.registration_url);
  assert.equal(event.isAccessibleForFree, true);
  assert.match(event.description, /CFRE credit approved, 1 point/);
  assert.ok(event.image.length > 0);
}

const afterJanuary = webinarEventJsonLd(WEBINARS_2027[0], new Date("2027-01-21T00:00:00Z"));
assert.equal(afterJanuary.eventStatus, "https://schema.org/EventCompleted");
console.log("PASS: 12 Event JSON-LD records with online mode, free offers, CFRE wording, and completed status after end");
