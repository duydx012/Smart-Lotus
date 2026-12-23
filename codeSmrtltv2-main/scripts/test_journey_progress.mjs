import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceCurriculumProgress,
  curriculum,
  curriculumLessonTitles,
  lessonForMapPad,
} from "../src/lib/learning-data.ts";

test("frog map pads use the exact curriculum lesson sequence", () => {
  assert.equal(curriculumLessonTitles.length, 100);
  for (let pad = 1; pad <= curriculumLessonTitles.length; pad += 1) {
    assert.equal(lessonForMapPad(pad).lessonTitle, curriculumLessonTitles[pad - 1]);
  }
});

test("passing the current lesson advances the cursor to the next lesson", () => {
  const placement = { level: 1, lessonIndex: 0, perLevelCorrect: Array(6).fill(0) };
  assert.deepEqual(advanceCurriculumProgress(placement, 1, 0), {
    ...placement,
    level: 1,
    lessonIndex: 1,
  });
});

test("progress moves to the next curriculum topic at its boundary", () => {
  const lastLessonIndex = curriculum[0].lessons.length - 1;
  const placement = { level: 1, lessonIndex: lastLessonIndex, perLevelCorrect: Array(6).fill(0) };
  const next = advanceCurriculumProgress(placement, 1, lastLessonIndex);
  assert.equal(next?.level, 2);
  assert.equal(next?.lessonIndex, 0);
});

test("replaying an earlier lesson does not advance the cursor", () => {
  const placement = { level: 1, lessonIndex: 1, perLevelCorrect: Array(6).fill(0) };
  assert.equal(advanceCurriculumProgress(placement, 1, 0), null);
});

test("the bonus skip advances one extra lesson after passing the current one", () => {
  const placement = { level: 2, lessonIndex: 0, perLevelCorrect: Array(6).fill(0) };
  const next = advanceCurriculumProgress(placement, 2, 0, 1);
  assert.equal(next?.level, 2);
  assert.equal(next?.lessonIndex, 1);
});
