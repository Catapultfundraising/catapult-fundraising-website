import assert from "node:assert/strict";
import { ANSWERS, getAnswerBySlug } from "../lib/answers";
import { ANSWER_DEPTH } from "../lib/answer-depth";

function words(answer: NonNullable<ReturnType<typeof getAnswerBySlug>>) {
  const bits = [...answer.answer];
  if (answer.sections) {
    for (const section of answer.sections) {
      if (section.body) bits.push(...section.body);
      if (section.bullets) bits.push(...section.bullets);
    }
  }
  if (answer.faqs) {
    for (const faq of answer.faqs) bits.push(faq.question, faq.answer);
  }
  return bits.join(" ").split(/\s+/).filter(Boolean).length;
}

assert.equal(Object.keys(ANSWER_DEPTH).length, 22);
for (const slug of Object.keys(ANSWER_DEPTH)) {
  const answer = getAnswerBySlug(slug);
  assert.ok(answer, slug);
  const leadWords = answer!.answer[0].split(/\s+/).filter(Boolean).length;
  assert.ok(leadWords >= 40 && leadWords <= 60, `${slug} lead is ${leadWords} words`);
  assert.ok(words(answer!) >= 300, `${slug} is still thin at ${words(answer!)} words`);
  assert.ok((answer!.faqs ?? []).length >= 2, `${slug} needs FAQ`);
}
assert.equal(ANSWERS.length, 33);
console.log("PASS: 22 thin answers now open with a 40-60 word lead and exceed 300 words");
