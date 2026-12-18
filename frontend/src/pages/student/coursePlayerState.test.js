import test from "node:test";
import assert from "node:assert/strict";
import { youtubeEmbed, selectedLesson, lessonDuration } from "./coursePlayerState.js";

test("only supported secure YouTube video URLs become embeds", () => {
  for (const url of ["https://youtu.be/abcdefghijk", "https://www.youtube.com/watch?v=abcdefghijk", "https://m.youtube.com/shorts/abcdefghijk"]) {
    assert.equal(youtubeEmbed(url), "https://www.youtube-nocookie.com/embed/abcdefghijk");
  }
  for (const url of ["https://youtube.com.evil.test/watch?v=abcdefghijk", "http://youtu.be/abcdefghijk", "https://youtube.com/watch?v=bad", "javascript:alert(1)", null]) {
    assert.equal(youtubeEmbed(url), null);
  }
});

test("lesson selection defaults to first incomplete and allows revisiting any lesson", () => {
  const lessons = [{ id: 1, completed: true }, { id: 2, completed: false }, { id: 3, completed: false }];
  assert.equal(selectedLesson(lessons, null).id, 2);
  assert.equal(selectedLesson(lessons, "1").id, 1);
  assert.equal(selectedLesson(lessons, "3").id, 3);
  assert.equal(selectedLesson(lessons, "999").id, 2);
  assert.equal(selectedLesson([], null), undefined);
  assert.equal(selectedLesson([{ id: 1, completed: true }], null).id, 1);
  assert.equal(lessonDuration(125), "2:05");
});
