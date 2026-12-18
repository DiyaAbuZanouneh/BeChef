import test from "node:test";
import assert from "node:assert/strict";
import { quizAnsweredCount, quizAnswers } from "./quizWorkspaceState.js";

test("answer payload preserves original question and option IDs after randomization", () => {
  const answers = { 4: 0, 1: 3, 7: null };
  assert.equal(quizAnsweredCount(answers), 2);
  assert.deepEqual(quizAnswers(answers), [
    { question_id: 1, option_id: 3 },
    { question_id: 4, option_id: 0 },
  ]);
  assert.deepEqual(quizAnswers({}), []);
});

test("changing an answer does not add another answered question", () => {
  const answers = { 2: 0, 5: 1 };
  const revised = { ...answers, 2: 3 };
  assert.equal(quizAnsweredCount(revised), 2);
  assert.equal(quizAnswers(revised)[0].option_id, 3);
  assert.equal(quizAnswers(answers)[0].option_id, 0);
});
